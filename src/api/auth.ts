// 로그인 (카카오)
//   로그인 버튼은 서버 주소(/api/auth/kakao)로 이동하는 링크예요 → 카카오 로그인 화면 → 끝나면 next 화면으로 돌아와요

export type Me = {
  id: number
  nickname: string
  email: string | null
  social_type: "kakao" | "naver" | "google"
  profile_photo_id: number | null
}

// 지금 로그인한 회원 (안 했으면 null)
export async function fetchMe(): Promise<Me | null> {
  const res = await fetch("/api/auth/me")
  if (!res.ok) return null
  const data = await res.json()
  return data.member ?? null
}

// 카카오 로그인 버튼 주소
export function kakaoLoginHref(next: string) {
  return `/api/auth/kakao?next=${encodeURIComponent(next)}`
}

// 로그인 화면 주소 (로그인 뒤 돌아올 화면을 같이 넘겨요)
export function loginPath(next = currentPath()) {
  return `/login?next=${encodeURIComponent(next)}`
}

// 지금 보고 있는 화면 주소 (예: /store/MA01...?tab=review)
export function currentPath() {
  return window.location.pathname + window.location.search
}

// "로그인이 필요해요" 안내 → 확인을 누르면 로그인 화면으로
//   (임시: 로그인 안내 팝업 디자인 붙이기 전까지 confirm 창)
export function askLogin(navigate: (path: string) => void) {
  if (confirm("로그인이 필요해요. 로그인할까요?")) navigate(loginPath())
}
