// 전환 장치: 가게 리뷰 목록(/api/stores/번호/reviews) → A의 화면 모양 (storeDetail.reviews)
import type { StoreDetail } from "./storeDetail"

// "2026-11-18T03:12:00.000Z" → "2026.11.18"
export function toDate(value: string) {
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}

// sort: latest(최신순) · high(높은 별점 순) · low(낮은 별점 순)
export async function fetchReviews(storeId: string, sort: string): Promise<StoreDetail["reviews"]> {
  const res = await fetch(`/api/stores/${storeId}/reviews?sort=${sort}`)
  if (!res.ok) throw new Error("리뷰를 불러오지 못했어요")
  const data: { items: { id: number; nickname: string; rating: number; content: string; created_at: string }[] } =
    await res.json()
  return data.items.map((review) => ({
    id: String(review.id),
    nickname: review.nickname,
    rating: Number(review.rating),
    date: toDate(review.created_at),
    content: review.content,
  }))
}