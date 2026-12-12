import { useEffect, useState } from "react"
import "../css/component/Popups.css"

// 공유 팝업: 가게 + 주소 복사 (복사하면 버튼이 "복사됨")
//   PC 가운데 1012×456, 모바일은 아래에서 올라오는 창 · 휴대폰처럼 공유 창이 있으면 "다른 앱으로 공유"도
type Props = {
    name: string
    image: string
    info: string   // 예: "카페·디저트 · 대구 중구 동성로 23-2"
    url: string
    onClose: () => void
}

function SharePopup({ name, image, info, url, onClose }: Props) {
    const [copied, setCopied] = useState<"idle" | "done" | "fail">("idle")

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [onClose])

    async function copy() {
        try {
            await navigator.clipboard.writeText(url)
            setCopied("done")
        } catch {
            setCopied("fail")
        }
    }

    async function shareOther() {
        try {
            await navigator.share({ title: name, url })
        } catch {
            // 공유 창을 닫은 경우 → 아무것도 안 해요
        }
    }

    return (
        <div className="share-dim" onClick={onClose}>
            <div className="share-popup" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}>
                <div className="share-top">
                    <h2 id="share-title">공유하기</h2>
                    <button type="button" className="share-close" aria-label="닫기" onClick={onClose}>✕</button>
                </div>

                <div className="share-store">
                    <img src={image} alt="" style={{ objectFit: "cover" }} />
                    <div>
                        <strong>{name}</strong>
                        <p>{info}</p>
                    </div>
                </div>

                <div className="share-link">
                    <input type="text" value={url} readOnly aria-label="가게 주소" onFocus={(e) => e.target.select()} />
                    <button type="button" className={copied === "done" ? "is-done" : ""} onClick={copy}>
                        {copied === "done" ? "복사됨" : copied === "fail" ? "다시 복사" : "주소 복사"}
                    </button>
                </div>
                {copied === "fail" && <p className="share-fail" role="alert">복사하지 못했어요. 주소를 길게 눌러 복사해 주세요</p>}

                {typeof navigator.share === "function" && (
                    <button type="button" className="share-more" onClick={shareOther}>다른 앱으로 공유</button>
                )}
            </div>
        </div>
    )
}

export default SharePopup
