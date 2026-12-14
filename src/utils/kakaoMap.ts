// 카카오 지도 공통: SDK 불러오기 · 길찾기 링크
// 키는 맨 바깥 폴더 .env.local 의 VITE_KAKAO_JS_KEY 에서 읽어요

declare global {
  interface Window {
    kakao: any // 카카오 SDK는 타입 파일이 없어서 any로 둬요
  }
}

const KEY = import.meta.env.VITE_KAKAO_JS_KEY

let loading: Promise<void> | null = null

// 카카오 지도 SDK를 한 번만 불러오기 (이미 불러왔으면 바로 끝)
export function loadKakao(): Promise<void> {
  if (window.kakao?.maps?.services) return Promise.resolve()
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script")
      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${KEY}&libraries=services&autoload=false`
      script.onload = () => window.kakao.maps.load(() => resolve())
      script.onerror = () => {
        loading = null // 실패하면 다음에 다시 시도할 수 있게
        reject(new Error("카카오 SDK를 불러오지 못했어요"))
      }
      document.head.appendChild(script)
    })
  }
  return loading
}

// 가게 전화번호 찾기: 카카오 장소 검색(가게 이름, 가게 좌표 300m 안) (12-14)
//   상권정보 API에는 전화번호가 없어서 열 때마다 화면에서 찾아요. 저장하지 않아요 (기능 정의서 3-10)
//   같은 가게: 이름이 서로 포함되고(띄어쓰기 무시) 150m 안. 못 찾으면 ""
export async function findKakaoPhone(name: string, lat: number, lng: number): Promise<string> {
  await loadKakao()
  const { kakao } = window
  const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase()
  const want = norm(name)
  return new Promise((resolve) => {
    new kakao.maps.services.Places().keywordSearch(
      name,
      (data: { place_name: string; phone: string; distance: string }[], status: string) => {
        if (status !== kakao.maps.services.Status.OK) return resolve("")
        const hit = data.find((p) => {
          const got = norm(p.place_name)
          return p.phone && (got.includes(want) || want.includes(got)) && Number(p.distance) <= 150
        })
        resolve(hit?.phone ?? "")
      },
      { location: new kakao.maps.LatLng(lat, lng), radius: 300, sort: kakao.maps.services.SortBy.DISTANCE }
    )
  })
}

// 카카오맵 길찾기 링크 (도착지 = 가게). 휴대폰에 카카오맵 앱이 있으면 앱으로 열려요
export function kakaoMapLink(name: string, lat: number, lng: number) {
  return `https://map.kakao.com/link/to/${encodeURIComponent(name)},${lat},${lng}`
}