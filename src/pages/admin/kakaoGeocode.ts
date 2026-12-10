// 카카오 주소 검색: 주소를 넣으면 위도·경도를 찾아 줘요 (관리자 가게 등록용)
// SDK 불러오기는 src/utils/kakaoMap.ts 에 같이 써요
import { loadKakao } from "../../utils/kakaoMap"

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