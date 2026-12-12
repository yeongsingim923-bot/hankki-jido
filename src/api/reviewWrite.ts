// 리뷰 쓰기: POST /api/stores/가게번호/reviews
//   사진이 없으면 JSON, 있으면 form-data (rating, content, photos 최대 5장)
//   결과: { ok: true, id, photoCount } · 로그인 안 했으면 { ok: false, login: true } · 그 밖엔 { ok: false, message }

export const MAX_REVIEW_PHOTOS = 5
export const MAX_REVIEW_LENGTH = 500

type Result =
  | { ok: true; id: number; photoCount: number }
  | { ok: false; login?: boolean; message: string }

export async function postReview(storeId: string, rating: number, content: string, photos: File[]): Promise<Result> {
  let res: Response
  try {
    if (photos.length) {
      const body = new FormData()
      body.append("rating", String(rating))
      body.append("content", content)
      photos.forEach((photo) => body.append("photos", photo))
      res = await fetch(`/api/stores/${storeId}/reviews`, { method: "POST", body })
    } else {
      res = await fetch(`/api/stores/${storeId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, content }),
      })
    }
  } catch {
    return { ok: false, message: "리뷰를 등록하지 못했어요. 인터넷 연결을 확인해 주세요" }
  }

  const data = await res.json().catch(() => ({}))
  if (res.ok) return { ok: true, id: data.id, photoCount: data.photoCount ?? photos.length }
  if (res.status === 401) return { ok: false, login: true, message: "로그인이 필요해요" }
  return { ok: false, message: data.message ?? "리뷰를 등록하지 못했어요" }
}

// 내 리뷰 하나 (수정 화면에 채울 값): GET /api/reviews/3
export type MyReviewForEdit = { id: number; storeId: string; rating: number; content: string; photoIds: number[] }

export async function fetchMyReview(reviewId: string): Promise<MyReviewForEdit | null> {
  const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}`)
  if (res.status === 404 || res.status === 401) return null
  if (!res.ok) throw new Error("리뷰를 불러오지 못했어요")
  const data = await res.json()
  return { id: data.id, storeId: String(data.store_id), rating: Number(data.rating), content: data.content, photoIds: data.photoIds ?? [] }
}

// 리뷰 수정: PUT /api/reviews/3 (form-data: rating, content, keepPhotoIds "1,2", photos 새 사진)
export async function putReview(reviewId: number, rating: number, content: string, keepPhotoIds: number[], photos: File[]): Promise<Result> {
  const body = new FormData()
  body.append("rating", String(rating))
  body.append("content", content)
  body.append("keepPhotoIds", keepPhotoIds.join(","))
  photos.forEach((photo) => body.append("photos", photo))
  let res: Response
  try {
    res = await fetch(`/api/reviews/${reviewId}`, { method: "PUT", body })
  } catch {
    return { ok: false, message: "리뷰를 수정하지 못했어요. 인터넷 연결을 확인해 주세요" }
  }
  const data = await res.json().catch(() => ({}))
  if (res.ok) return { ok: true, id: reviewId, photoCount: data.photoCount ?? keepPhotoIds.length + photos.length }
  if (res.status === 401) return { ok: false, login: true, message: "로그인이 필요해요" }
  return { ok: false, message: data.message ?? "리뷰를 수정하지 못했어요" }
}
