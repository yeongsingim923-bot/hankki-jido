// 카카오 주소 검색: 주소를 넣으면 위도·경도를 찾아 줘요 (관리자 가게 등록용)
// 키는 맨 바깥 폴더 .env.local 의 VITE_KAKAO_JS_KEY 에서 읽어요

declare global {
  interface Window {
    kakao: any // 카카오 SDK는 타입 파일이 없어서 any로 둬요
  }
}

const KEY = import.meta.env.VITE_KAKAO_JS_KEY

let loading: Promise<void> | null = null

// 카카오 지도 SDK를 한 번만 불러오기 (이미 불러왔으면 바로 끝)
function loadKakao(): Promise<void> {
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

// 주소 → 좌표. 못 찾으면 null
export async function findCoords(address: string): Promise<{ lat: string; lng: string; found: string } | null> {
  await loadKakao()
  return new Promise((resolve) => {
    const geocoder = new window.kakao.maps.services.Geocoder()
    geocoder.addressSearch(address, (result: any[], status: string) => {
      if (status !== window.kakao.maps.services.Status.OK || result.length === 0) {
        resolve(null)
        return
      }
      const first = result[0]
      // y = 위도(lat), x = 경도(lng)
      resolve({ lat: first.y, lng: first.x, found: first.address_name })
    })
  })
}