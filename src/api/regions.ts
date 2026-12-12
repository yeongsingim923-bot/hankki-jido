// 지금 보고 있는 지역(행정동) · 위치 변경 팝업용 API
//   지금 지역은 브라우저에 저장해요 (로그인 회원은 서버의 기본 지역도 같이 바꿔요 → 매주 월요일 랭킹 계산)
//   최근 설정한 위치: 로그인 회원은 서버, 비로그인은 브라우저에 저장

export type Area = {
  code: string // 행정동 코드 (예: 27110565)
  name: string // 대구 중구 성내1동
  lat?: number // "현재 위치"로 골랐을 때만 (거리순 기준)
  lng?: number
}
export type RecentArea = Area & { id: number | string }

const AREA_KEY = "hankki.area"
const RECENT_KEY = "hankki.recentAreas"
const KEEP = 10

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

// 지금 지역 (없으면 null → 서버가 기본 지역으로 골라요)
export function getArea(): Area | null {
  return readLocal<Area | null>(AREA_KEY, null)
}

// 서버가 골라 준 지역을 기억 (처음 들어왔을 때)
export function rememberArea(area: Area) {
  if (!getArea()) localStorage.setItem(AREA_KEY, JSON.stringify(area))
}

// 지역 바꾸기: 브라우저에 저장 + 로그인 회원이면 서버에도 (기본 지역 · 최근 위치)
export async function changeArea(area: Area) {
  localStorage.setItem(AREA_KEY, JSON.stringify(area))
  const res = await fetch("/api/mypage/area", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ adongCd: area.code }),
  }).catch(() => null)

  if (res?.ok) {
    await fetch("/api/recent-locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adongCd: area.code, lat: area.lat, lng: area.lng }),
    }).catch(() => null)
    return
  }
  // 비로그인: 브라우저에 최근 위치
  const list = readLocal<RecentArea[]>(RECENT_KEY, []).filter((item) => item.code !== area.code)
  localStorage.setItem(RECENT_KEY, JSON.stringify([{ ...area, id: area.code }, ...list].slice(0, KEEP)))
}

// 최근 설정한 위치 (로그인 회원은 서버, 아니면 브라우저)
export async function fetchRecentAreas(): Promise<{ items: RecentArea[]; local: boolean }> {
  const res = await fetch("/api/recent-locations").catch(() => null)
  if (res?.ok) {
    const data: { items: { id: number; code: string; name: string; lat: number | null; lng: number | null }[] } =
      await res.json()
    return {
      local: false,
      items: data.items.map((item) => ({
        id: item.id,
        code: item.code,
        name: item.name,
        ...(item.lat != null && item.lng != null ? { lat: Number(item.lat), lng: Number(item.lng) } : {}),
      })),
    }
  }
  return { local: true, items: readLocal<RecentArea[]>(RECENT_KEY, []) }
}

export async function removeRecentArea(item: RecentArea, local: boolean) {
  if (local) {
    const list = readLocal<RecentArea[]>(RECENT_KEY, []).filter((area) => area.code !== item.code)
    localStorage.setItem(RECENT_KEY, JSON.stringify(list))
  } else {
    await fetch(`/api/recent-locations/${item.id}`, { method: "DELETE" })
  }
}

export async function clearRecentAreas(local: boolean) {
  if (local) localStorage.removeItem(RECENT_KEY)
  else await fetch("/api/recent-locations", { method: "DELETE" })
}

// 동 이름으로 찾기
export async function searchAreas(q: string): Promise<Area[]> {
  const res = await fetch(`/api/regions?q=${encodeURIComponent(q)}`)
  if (!res.ok) throw new Error("지역을 찾지 못했어요")
  const data: { items: Area[] } = await res.json()
  return data.items.map(({ code, name }) => ({ code, name }))
}

// 좌표 → 지역 (현재 위치)
export async function areaNear(lat: number, lng: number): Promise<Area> {
  const res = await fetch(`/api/regions/near?lat=${lat}&lng=${lng}`)
  if (!res.ok) throw new Error("이 위치의 지역을 찾지 못했어요")
  const data: Area = await res.json()
  return { code: data.code, name: data.name, lat, lng }
}

// 처음 들어온 사람에게 한 번만: "내 주변 맛집을 볼까요?" → 허용하면 브라우저 위치 권한 창 → 그 동네로 설정
//   이미 지역을 골랐거나, 한 번 물어봤거나, 브라우저에서 위치를 막아 둔 경우는 묻지 않아요
const ASKED_KEY = "hankki.locationAsked"

export async function shouldAskLocation() {
  if (getArea() || localStorage.getItem(ASKED_KEY) || !navigator.geolocation) return false
  const state = await navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state).catch(() => null)
  return state !== "denied"
}

export function markLocationAsked() {
  localStorage.setItem(ASKED_KEY, "1")
}

// 브라우저 위치 → 그 자리의 동 (권한 거절이면 "denied")
export function locateArea(): Promise<Area | "denied" | null> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => areaNear(position.coords.latitude, position.coords.longitude).then(resolve, () => resolve(null)),
      (error) => resolve(error.code === error.PERMISSION_DENIED ? "denied" : null),
      { timeout: 10000 }
    )
  })
}
