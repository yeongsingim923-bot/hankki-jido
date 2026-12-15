import { ask } from "../component/Popups"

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
//   하위 폴더에 올렸으면 폴더 이름(/hankki-jido)은 빼요: 라우터 · 서버가 쓰는 주소는 폴더 이름 없이
export function currentPath() {
  return withoutBase(window.location.pathname) + window.location.search
}

// 사이트가 올라간 폴더 (맨 위면 "/", 하위 폴더면 "/hankki-jido/")
export const BASE = import.meta.env.BASE_URL

// "/hankki-jido/store/1" → "/store/1"
export function withoutBase(pathname: string) {
  const folder = BASE.replace(/\/$/, "")
  return folder && pathname.startsWith(folder) ? pathname.slice(folder.length) || "/" : pathname
}

// 화면 주소 → 브라우저 주소 ("/store/1" → "/hankki-jido/store/1"). 새로 불러오기 · 공유 링크용
export function withBase(path: string) {
  return BASE.replace(/\/$/, "") + path
}

// "로그인이 필요해요" 안내 → 로그인하기를 누르면 로그인 화면으로
export async function askLogin(navigate: (path: string) => void) {
  const ok = await ask({ title: "로그인이 필요해요", message: "로그인하고 찜 · 리뷰를 남겨 보세요", ok: "로그인하기" })
  if (ok) navigate(loginPath())
}

// 로그인 상태가 바뀌었다고 알리기 (헤더가 로그인 전 / 후 모양을 다시 그려요)
export const AUTH_EVENT = "hankki:auth"
export function authChanged() {
  window.dispatchEvent(new Event(AUTH_EVENT))
}

// 로그인해야 보는 화면 (로그아웃하면 홈으로)
export function needsLogin(pathname: string) {
  return pathname.startsWith("/mypage") || /^\/store\/[^/]+\/review/.test(pathname)
}
