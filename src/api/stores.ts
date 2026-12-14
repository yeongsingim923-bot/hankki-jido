// 전환 장치: 서버가 보낸 가게 정보 → A의 화면이 쓰는 모양(Dummy.tsx의 Store)
import { categories, type Store, type StoreStatus } from "../data/Dummy"
import { getArea, rememberArea, type Position } from "./regions"

// 서버 목록(/api/stores)이 보내는 가게 한 줄 (찜 · 최근 본 가게 목록은 ?가 붙은 칸이 없어요)
export type StoreRow = {
  id: string // 상권정보 API의 상가업소번호 (예: MA0101...)
  name: string
  category: string
  sub_category: string | null
  area?: string | null
  avg_rating: string | number | null // DB 소수라서 글자("4.5")로 와요
  review_count: number
  main_photo_id: number | null
  businessStatus: StoreStatus | null
  main_review?: string | null
  tags?: string[]
  is_favorite?: number
  lat?: number // 찜 · 최근 본 가게 목록에만 있어요 (길찾기용)
  lng?: number
  distance?: number | null // 내 위치를 보냈을 때만 (m)
}

// 사진 번호 → 사진 주소 (사진이 없으면 임시로 로고)
export function photoUrl(photoId: number | null) {
  return photoId ? `/api/photos/${photoId}` : "/logo/Logo.png"
}

// 가게 한 줄 바꾸기
export function toStore(row: StoreRow): Store {
  const category = categories.find((item) => item.name === row.category) // "한식" → hansik
  return {
    id: String(row.id),
    name: row.name,
    categoryId: category?.id ?? "",
    categoryName: row.category,
    rating: Number(row.avg_rating ?? 0),
    reviewCount: row.review_count,
    image: photoUrl(row.main_photo_id),
    status: row.businessStatus ?? "checking", // 우리 영업시간이 없으면 구글 영업시간으로 (component/GoogleStore.tsx)
    area: row.area ?? "",
    food: row.sub_category ?? "",
    review: row.main_review ?? "",
    tags: row.tags ?? [],
    liked: Boolean(row.is_favorite),
  }
}

// 지역 이름 줄이기: "대구 중구 성내1동" → "성내1동" (화면 표시용)
export function shortArea(name: string | null | undefined) {
  return name ? name.split(" ").at(-1) ?? name : ""
}

// 가게 목록 불러오기 (예: { sort: "rank" })
//   지역: 위치 변경 팝업에서 고른 지역(브라우저 저장)을 보내요.
//         없으면 서버가 로그인 회원의 기본 지역, 그것도 없으면 성내1동으로 골라요
//   거리순 기준: "현재 위치"로 고른 지역이면 그 좌표, 아니면 서버가 지역 가운데로
//   region: 서버가 고른 지역 { code: 행정동 코드, name: "대구 중구 성내1동" }
//   pos: 내 위치 (거리순에서 api/regions.ts getMyPosition으로 받은 것). 주면 가게마다 거리(distances)가 와요
export async function fetchStores(params: Record<string, string>, pos?: Position | null) {
  const area = getArea()
  const query: Record<string, string> = { ...params }
  if (area) {
    query.area = area.code
    if (area.lat != null && area.lng != null) {
      query.lat = String(area.lat)
      query.lng = String(area.lng)
    }
  }
  if (pos) {
    query.lat = String(pos.lat)
    query.lng = String(pos.lng)
  }
  const res = await fetch(`/api/stores?${new URLSearchParams(query)}`)
  if (!res.ok) throw new Error("가게 목록을 불러오지 못했어요")
  const data: { page: number; total: number; region: { code: string; name: string | null }; items: StoreRow[] } =
    await res.json()
  if (data.region.name) rememberArea({ code: data.region.code, name: data.region.name })
  const distances: Record<string, number> = {}
  for (const row of data.items) if (row.distance != null) distances[String(row.id)] = row.distance
  return { total: data.total, region: data.region, stores: data.items.map(toStore), distances }
}