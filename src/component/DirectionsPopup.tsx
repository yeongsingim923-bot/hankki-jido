import { useEffect, useRef } from "react"
import "../css/component/DirectionsPopup.css"
import { kakaoMapLink, loadKakao } from "../utils/kakaoMap"

// 길찾기 팝업: 카카오 지도 + 가게 위치 핀 + "카카오맵으로 길 찾기" 버튼
//   (찜 목록 · 최근 본 가게의 "길 찾기" 버튼에서 열어요)
type Props = {
    name: string
    lat: number
    lng: number
    onClose: () => void
}

function DirectionsPopup({ name, lat, lng, onClose }: Props) {

    const mapRef = useRef<HTMLDivElement>(null)

    // 지도 그리기
    useEffect(() => {
        loadKakao()
            .then(() => {
                if (!mapRef.current) return
                const { maps } = window.kakao
                const position = new maps.LatLng(lat, lng)
                const map = new maps.Map(mapRef.current, { center: position, level: 3 })
                new maps.Marker({ map, position }) // 가게 위치 핀
            })
            .catch(() => {
                if (mapRef.current) mapRef.current.textContent = "지도를 불러오지 못했어요" // 임시 문구
            })
    }, [lat, lng])

    return (
        <div className="directions-dim" onClick={onClose}>
            {/* 팝업 안을 눌렀을 때는 닫히지 않게 */}
            <div className="directions-popup" onClick={(e) => e.stopPropagation()}>
                {/* 위쪽: PC는 제목 + X, 모바일은 "<" + 제목 (CSS로 바꿔 보여 줘요) */}
                <div className="directions-top">
                    <button type="button" className="directions-back" onClick={onClose} aria-label="뒤로">&lt;</button>
                    <h2>길찾기</h2>
                    <button type="button" className="directions-close" onClick={onClose} aria-label="닫기">X</button>
                </div>

                <div ref={mapRef} className="directions-map" />

                <a href={kakaoMapLink(name, lat, lng)} target="_blank" rel="noreferrer" className="directions-kakao">
                    <img src="/icon/kakaoMap-pin.png" alt="" />
                    카카오맵으로 길 찾기
                </a>
            </div>
        </div>
    )
}

export default DirectionsPopup