// 전환 장치: 서버가 보낸 가게 정보 → A의 화면이 쓰는 모양(Dummy.tsx의 Store)
import { categories, type Store, type StoreStatus } from "../data/Dummy"

// 서버 목록(/api/stores)이 보내는 가게 한 줄 (찜 · 최근 본 가게 목록은 ?가 붙은 칸이 없어요)
export type StoreRow = {
  id: number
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
    status: row.businessStatus ?? "closed", // 영업시간이 없는 가게는 임시로 "영업 종료"
    area: row.area ?? "",
    food: row.sub_category ?? "",
    review: row.main_review ?? "",
    tags: row.tags ?? [],
    liked: Boolean(row.is_favorite),
  }
}

// 가게 목록 불러오기 (예: { area: "동성로", sort: "rank" })
export async function fetchStores(params: Record<string, string>) {
  const res = await fetch(`/api/stores?${new URLSearchParams(params)}`)
  if (!res.ok) throw new Error("가게 목록을 불러오지 못했어요")
  const data: { page: number; total: number; items: StoreRow[] } = await res.json()
  return { total: data.total, stores: data.items.map(toStore) }
}