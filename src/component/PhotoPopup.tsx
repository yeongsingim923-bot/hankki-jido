import { useEffect, useRef, useState } from "react"
import type { GooglePhoto } from "../api/google"
import { PhotoCredit } from "./GoogleStore"
import "../css/component/PhotoPopup.css"

// 사진 팝업 (디자인_2차의 "3 / 29, 이전 · 다음, 닫기" 구성 · B 임시 모양 → A의 피그마와 맞추기)
//   넘기기: 이전 · 다음 버튼, 키보드 ← →, 휴대폰 옆으로 밀기(50px 이상). 끝에서 다음은 처음으로
//   닫기: X · Esc · 바깥 누르기. 열려 있는 동안 뒤 화면 스크롤 막기
//   구글 사진은 사진마다 "사진 올린 사람 · Google Maps" (구글 약관)
export type PopupPhoto = { url: string; google?: GooglePhoto }

type Props = {
    photos: PopupPhoto[]
    start?: number
    title?: string
    onClose: () => void
}

function PhotoPopup({ photos, start = 0, title, onClose }: Props) {
    const [index, setIndex] = useState(start)
    const touchX = useRef<number | null>(null)
    const count = photos.length

    const move = (step: number) => setIndex((i) => (i + step + count) % count)

    // 키보드 · 뒤 화면 스크롤 막기
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === "Escape") onClose()
            else if (e.key === "ArrowLeft") move(-1)
            else if (e.key === "ArrowRight") move(1)
        }
        window.addEventListener("keydown", onKey)
        const overflow = document.body.style.overflow
        document.body.style.overflow = "hidden"
        return () => {
            window.removeEventListener("keydown", onKey)
            document.body.style.overflow = overflow
        }
    }, [onClose, count])

    // 다음 사진 미리 받기
    useEffect(() => {
        if (count > 1) new Image().src = photos[(index + 1) % count].url
    }, [index, photos, count])

    const photo = photos[index]
    if (!photo) return null

    return (
        <div className="photo-dim" onClick={onClose}>
            <div
                className="photo-popup"
                role="dialog"
                aria-modal="true"
                aria-label={title ? `${title} 사진` : "사진"}
                onClick={(e) => e.stopPropagation()}
                onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
                onTouchEnd={(e) => {
                    if (touchX.current === null) return
                    const dx = e.changedTouches[0].clientX - touchX.current
                    touchX.current = null
                    if (Math.abs(dx) >= 50) move(dx < 0 ? 1 : -1) // 왼쪽으로 밀면 다음
                }}
            >
                <div className="photo-popup-top">
                    <span className="photo-popup-count">{index + 1} / {count}</span>
                    <button type="button" className="photo-popup-close" aria-label="닫기" onClick={onClose}>✕</button>
                </div>

                <div className="photo-popup-stage">
                    <img src={photo.url} alt={title ? `${title} 사진 ${index + 1}` : ""} />
                    {photo.google && <PhotoCredit photo={photo.google} link />}
                </div>

                {count > 1 && (
                    <>
                        <button type="button" className="photo-popup-nav is-prev" aria-label="이전 사진" onClick={() => move(-1)}>‹</button>
                        <button type="button" className="photo-popup-nav is-next" aria-label="다음 사진" onClick={() => move(1)}>›</button>
                    </>
                )}
            </div>
        </div>
    )
}

export default PhotoPopup
