// 전환 장치: 마이페이지 API → A의 화면 모양 (Dummy.tsx의 user · Store)
import { categories, type MyReview, type Store } from "../data/Dummy"
import { photoUrl, toStore, type StoreRow } from "./stores"
import { toDate } from "./reviews"

const PROVIDERS: Record<string, string> = { kakao: "카카오", naver: "네이버", google: "구글" }

// 로그인 안 했을 때 던지는 오류 (화면에서 "로그인이 필요해요"로 보여 줘요)
export class LoginRequired extends Error {}

async function getJson(url: string) {
  const res = await fetch(url)
  if (res.status === 401) throw new LoginRequired()
  if (!res.ok) throw new Error("불러오지 못했어요")
  return res.json()
}

// 마이페이지 요약 (프로필 · 개수)
export async function fetchSummary() {
  const row = await getJson("/api/mypage")
  return {
    user: {
      nickname: row.nickname as string,
      profile: row.profile_photo_id ? photoUrl(row.profile_photo_id) : "/icon/profileIcon.png",
      reviewCount: row.review_count as number,
      recentCount: row.recent_view_count as number,
      provider: PROVIDERS[row.social_type] ?? row.social_type,
      email: (row.email ?? "") as string,
    },
    likeCount: row.favorite_count as number,
  }
}

// 찜 · 최근 본 가게는 길찾기 팝업에 쓸 좌표도 같이 가져가요
export type StoreWithPos = Store & { lat: number; lng: number }
const withPos = (row: StoreRow) => ({ ...toStore(row), lat: Number(row.lat), lng: Number(row.lng) })

// 찜 목록  status: all(전체) · open(영업 중) · closed(영업 중이 아닌 가게)
export async function fetchFavorites(status: string): Promise<StoreWithPos[]> {
  const data: { items: StoreRow[] } = await getJson(`/api/favorites?status=${status}`)
  return data.items.map((row) => ({ ...withPos(row), liked: true }))
}

// 최근 본 가게  order: latest(최신순) · oldest(오래된 순)
export async function fetchRecent(order: string): Promise<StoreWithPos[]> {
  const data: { items: StoreRow[] } = await getJson(`/api/recent-views?order=${order}`)
  return data.items.map(withPos)
}

// 최근 본 가게 하나 지우기 (X 버튼)
export async function removeRecent(storeId: string) {
  const res = await fetch(`/api/recent-views/${storeId}`, { method: "DELETE" })
  return res.ok
}

// 마이페이지 안쪽 화면이 쓰는 값: 회원 정보(정보 수정 화면) · 개수 다시 불러오기
export type MyPageContext = {
  user: Awaited<ReturnType<typeof fetchSummary>>["user"]
  reloadSummary: () => void
}

// 내 리뷰  order: latest(최신순) · oldest(오래된 순)
//   A의 화면은 리뷰(MyReview)와 가게(사진 · 이름 · 카테고리)를 같이 써서 둘 다 만들어요
export async function fetchMyReviews(order: string) {
  const data: {
    items: {
      id: number
      rating: number
      content: string
      created_at: string
      store_id: number
      store_name: string
      category: string
      sub_category: string | null
      store_photo_id: number | null
      photoIds: number[]
    }[]
  } = await getJson(`/api/reviews/mine?order=${order}`)

  return data.items.map((row) => ({
    review: {
      id: String(row.id),
      storeId: String(row.store_id),
      rating: Number(row.rating),
      date: toDate(row.created_at),
      content: row.content,
      images: row.photoIds.map((photoId) => photoUrl(photoId)),
    } satisfies MyReview,
    store: {
      id: String(row.store_id),
      name: row.store_name,
      // 우리 가게 사진이 없으면 카테고리 그림 (로고 대신)
      image: row.store_photo_id
        ? photoUrl(row.store_photo_id)
        : categories.find((item) => item.name === row.category)?.image ?? photoUrl(null),
      categoryName: row.category,
      food: row.sub_category ?? "",
    },
  }))
}

// 내 리뷰 지우기
export async function removeReview(reviewId: string) {
  const res = await fetch(`/api/reviews/${reviewId}`, { method: "DELETE" })
  return res.ok
}


// 닉네임 바꾸기 (실패하면 서버가 보낸 안내 문구를 돌려줘요, 성공하면 null)
export async function changeNickname(nickname: string) {
  const res = await fetch("/api/mypage/nickname", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nickname }),
  })
  if (res.ok) return null
  const data = await res.json().catch(() => ({}))
  return (data.message as string) ?? "저장하지 못했어요"
}

// 프로필 사진 바꾸기 (성공하면 null, 실패하면 안내 문구)
export async function changeProfilePhoto(file: File) {
  const body = new FormData()
  body.append("photo", file)
  const res = await fetch("/api/mypage/photo", { method: "PUT", body })
  if (res.ok) return null
  const data = await res.json().catch(() => ({}))
  return (data.message as string) ?? "사진을 바꾸지 못했어요"
}

// 로그아웃
export async function logout() {
  const res = await fetch("/api/auth/logout", { method: "POST" })
  return res.ok
}

// 회원 탈퇴
export async function withdraw() {
  const res = await fetch("/api/mypage", { method: "DELETE" })
  return res.ok
}