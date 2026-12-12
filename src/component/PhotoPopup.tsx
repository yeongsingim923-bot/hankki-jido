import { useEffect, useRef, useState } from "react"
import type { GooglePhoto } from "../api/google"
import { PhotoCredit } from "./GoogleStore"
import "../css/component/PhotoPopup.css"

// 사진 팝업 (피그마 11.23 가게 상세 - 가게 사진 · 11.30 반응형 가게 사진)
//   흰 상자: 위 "가게 사진" + X, 가운데 큰 사진 · 양옆에 앞뒤 사진이 흐리게, 동그란 < > 버튼, "3 / 29", 아래 작은 사진 줄
//   넘기기: 이전 · 다음 버튼, 키보드 ← →, 휴대폰 옆으로 밀기(50px 이상). 끝에서 다음은 처음으로
//   닫기: X · Esc · 바깥 누르기. 열려 있는 동안 뒤 화면 스크롤 막기
//   구글 사진은 사진마다 "사진 올린 사람 · Google Maps" (구글 약관)
export type PopupPhoto = { url: string; google?: GooglePhoto }

type Props = {
    photos: PopupPhoto[]
    start?: number
    title?: string   // 가게 이름 (사진 설명에 씀)
    heading?: string // 상자 제목 (기본 "가게 사진")
    onClose: () => void
}

function PhotoPopup({ photos, start = 0, title, heading = "가게 사진", onClose }: Props) {
    const [index, setIndex] = useState(start)
    const touchX = useRef<number | null>(null)
    const thumbsRef = useRef<HTMLUListElement>(null)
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

    // 작은 사진 줄: 지금 사진이 보이게 옆으로 맞추기
    useEffect(() => {
        const active = thumbsRef.current?.children[index] as HTMLElement | undefined
        active?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" })
    }, [index])

    const photo = photos[index]
    const prev = photos[(index - 1 + count) % count]
    const next = photos[(index + 1) % count]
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
                    <h2>{heading}</h2>
                    <button type="button" className="photo-popup-close" aria-label="닫기" onClick={onClose}>X</button>
                </div>

                <div className="photo-popup-stage">
                    {/* 양옆: 앞 · 뒤 사진을 흐리게 (누르면 그 사진으로) */}
                    {count > 1 && (
                        <button type="button" className="photo-popup-peek is-prev" tabIndex={-1} aria-hidden="true" onClick={() => move(-1)}>
                            <img src={prev.url} alt="" />
                        </button>
                    )}

                    <div className="photo-popup-main">
                        <img src={photo.url} alt={title ? `${title} 사진 ${index + 1}` : ""} />
                        {photo.google && <PhotoCredit photo={photo.google} link />}
                    </div>

                    {count > 1 && (
                        <button type="button" className="photo-popup-peek is-next" tabIndex={-1} aria-hidden="true" onClick={() => move(1)}>
                            <img src={next.url} alt="" />
                        </button>
                    )}

                    {count > 1 && (
                        <>
                            <button type="button" className="photo-popup-nav is-prev" aria-label="이전 사진" onClick={() => move(-1)}>&lt;</button>
                            <button type="button" className="photo-popup-nav is-next" aria-label="다음 사진" onClick={() => move(1)}>&gt;</button>
                        </>
                    )}
                </div>

                <p className="photo-popup-count" aria-live="polite">{index + 1} / {count}</p>

                {/* 작은 사진 줄 (누르면 그 사진으로) */}
                {count > 1 && (
                    <ul className="photo-popup-thumbs" ref={thumbsRef}>
                        {photos.map((item, i) => (
                            <li key={item.url + i}>
                                <button
                                    type="button"
                                    className={i === index ? "is-active" : ""}
                                    aria-label={`사진 ${i + 1}`}
                                    aria-current={i === index}
                                    onClick={() => setIndex(i)}
                                >
                                    <img src={item.url} alt="" loading="lazy" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    )
}

export default PhotoPopup
