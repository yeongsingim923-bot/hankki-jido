// 구글 사진 · 영업시간 (서버: GET /api/stores/번호/google)
//   구글 약관상 저장하지 않고 열 때마다 받아요. 한 화면 안에서 같은 가게는 한 번만 불러요
import type { StoreStatus } from "../data/Dummy"

export type GooglePhoto = { url: string; author: string; authorUrl: string | null }
export type GoogleInfo = {
  found: boolean // 구글에서 가게를 찾았는지
  status: "open" | "break" | "soon" | "closed" | "permanent" | "temporary" | null // permanent = 폐업
  hours: { today: string; breakTime: string; holiday: string } | null
  photos: GooglePhoto[]
  mapsUrl: string | null
}

const cache = new Map<string, Promise<GoogleInfo | null>>()

// photos: 사진 몇 장 (0이면 영업시간만) · 실패하면 null
export function fetchGoogle(storeId: string, photos: number, width = 400): Promise<GoogleInfo | null> {
  const key = `${storeId}|${photos}|${width}`
  let job = cache.get(key)
  if (!job) {
    job = fetch(`/api/stores/${storeId}/google?photos=${photos}&width=${width}&hours=1`)
      .then((res) => (res.ok ? (res.json() as Promise<GoogleInfo>) : null))
      .catch(() => null)
    cache.set(key, job)
  }
  return job
}

// 구글 정보 → 영업 상태 배지 (영업시간을 모르면 "정보 없음")
export function googleStatus(info: GoogleInfo | null): StoreStatus {
  return info?.status ?? "unknown"
}
