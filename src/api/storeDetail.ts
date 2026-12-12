// 전환 장치: 가게 상세(/api/stores/번호) → A의 화면 모양 (Dummy.tsx의 stores 한 줄 + storeDetail)
import { categories, storeDetail, type Store, type StoreStatus } from "../data/Dummy"
import { photoUrl } from "./stores"

export type StoreDetail = typeof storeDetail // A의 임의 데이터와 같은 모양

type Hours = { open: string; close: string; breakStart: string | null; breakEnd: string | null; closedDays: string[] }

// 숫자 → "1.2천", "3.4만"
function shortCount(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만`
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}천`
  return String(n)
}

// DB의 JSON 칸은 글자로 올 때도 있어서 둘 다 받아요
function readJson<T>(value: unknown): T | null {
  if (!value) return null
  return (typeof value === "string" ? JSON.parse(value) : value) as T
}

// 없는 가게(404)일 때 던지는 오류 (서버 오류와 나눠서 보여 줘요)
export class StoreNotFound extends Error {}

export async function fetchStoreDetail(id: string) {
  const res = await fetch(`/api/stores/${id}`)
  if (res.status === 404) throw new StoreNotFound()
  if (!res.ok) throw new Error("가게를 불러오지 못했어요")
  const row = await res.json()

  const hours = readJson<Hours>(row.hours)
  const dist = readJson<Record<string, number>>(row.rating_dist) ?? {}
  const category = categories.find((item) => item.name === row.category)
  const photoIds: number[] = row.photoIds
  const menus: { name: string; price: number; description: string | null; photo_id: number | null; is_main: number }[] = row.menus

  const store: Store = {
    id: String(row.id),
    name: row.name,
    categoryId: category?.id ?? "",
    categoryName: row.category,
    rating: Number(row.avg_rating ?? 0),
    reviewCount: row.review_count,
    image: photoUrl(photoIds[0] ?? null),
    status: (row.businessStatus as StoreStatus | null) ?? "checking", // 우리 영업시간이 없으면 구글 영업시간으로
    area: row.area ?? "",
    food: row.sub_category ?? "",
    review: "",
    tags: [],
    liked: Boolean(row.is_favorite),
  }

  const detail: StoreDetail = {
    ranking: row.rank_in_category && row.area ? `${row.area} ${row.category} 랭킹 ${row.rank_in_category}위` : "",
    likeCount: shortCount(row.favorite_count),
    photoCount: photoIds.length,
    photos: photoIds.length ? photoIds.map((photoId) => photoUrl(photoId)) : [category?.image ?? photoUrl(null)], // 사진이 없으면 카테고리 그림
    hours: hours ? `${hours.open} - ${hours.close}` : "정보 없음",
    breakTime: !hours ? "정보 없음" : hours.breakStart ? `${hours.breakStart} - ${hours.breakEnd}` : "없음",
    holiday: !hours ? "정보 없음" : hours.closedDays.length ? `매주 ${hours.closedDays.join(" · ")}요일` : "연중무휴",
    phone: row.phone ?? "",
    parking: row.parking_info ?? "정보 없음",
    waiting: row.waiting_info ?? "정보 없음",
    address: row.address,
    // 대표 메뉴(관리자에서 "대표" 체크)는 사진과 함께 위에, 나머지는 아래 목록에 (임시 기준)
    menus: menus
      .filter((menu) => menu.is_main)
      .map((menu) => ({
        name: menu.name,
        desc: menu.description ?? "",
        price: `${menu.price.toLocaleString()}원`,
        image: photoUrl(menu.photo_id),
      })),
    sideMenus: menus
      .filter((menu) => !menu.is_main)
      .map((menu) => ({ name: menu.name, price: `${menu.price.toLocaleString()}원` })),
    ratingCount: [5, 4, 3, 2, 1].map((score) => ({ score, count: dist[score] ?? 0 })),
    reviews: [], // 리뷰는 따로 불러와요 (api/reviews.ts)
  }

  // hasOwnPhotos · hasOwnHours: 우리 사진 · 영업시간이 있는지 (없으면 화면에서 구글 것을 불러와요)
  return { store, detail, lat: Number(row.lat), lng: Number(row.lng), hasOwnPhotos: photoIds.length > 0, hasOwnHours: !!hours }
}