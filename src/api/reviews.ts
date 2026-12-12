// 전환 장치: 가게 리뷰 목록(/api/stores/번호/reviews) → A의 화면 모양 (storeDetail.reviews)
import type { StoreDetail } from "./storeDetail"
import { photoUrl } from "./stores"

// 가게 상세의 리뷰 한 개 (A의 모양 + 리뷰 사진 · 프로필 사진)
export type StoreReview = StoreDetail["reviews"][number] & { images: string[]; profile: string }

// "2026-11-18T03:12:00.000Z" → "2026.11.18"
export function toDate(value: string) {
  const d = new Date(value)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}

// sort: latest(최신순) · high(높은 별점 순) · low(낮은 별점 순)
export async function fetchReviews(storeId: string, sort: string): Promise<StoreReview[]> {
  const res = await fetch(`/api/stores/${storeId}/reviews?sort=${sort}`)
  if (!res.ok) throw new Error("리뷰를 불러오지 못했어요")
  const data: {
    items: {
      id: number
      nickname: string
      rating: number
      content: string
      created_at: string
      profile_photo_id: number | null
      photoIds: number[]
    }[]
  } = await res.json()
  return data.items.map((review) => ({
    id: String(review.id),
    nickname: review.nickname,
    rating: Number(review.rating),
    date: toDate(review.created_at),
    content: review.content,
    images: (review.photoIds ?? []).map((photoId) => photoUrl(photoId)),
    profile: review.profile_photo_id ? photoUrl(review.profile_photo_id) : "/icon/profileIcon.png",
  }))
}