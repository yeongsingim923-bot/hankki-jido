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

// 카카오맵 길찾기 링크 (도착지 = 가게). 휴대폰에 카카오맵 앱이 있으면 앱으로 열려요
export function kakaoMapLink(name: string, lat: number, lng: number) {
  return `https://map.kakao.com/link/to/${encodeURIComponent(name)},${lat},${lng}`
}