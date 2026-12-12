import { useEffect, useRef, useState } from "react"
import "../css/component/Popups.css"

// 공통 팝업 · 안내 (브라우저 기본 confirm · alert 대신)
//   ask({ title, message, ok, cancel, danger }) → 확인 팝업, 누른 버튼을 true / false로 돌려줘요
//   notify("저장했어요") → 화면 아래 가운데 토스트 (2초)
//   <PopupHost />를 App에 한 번만 두면 어느 화면에서든 쓸 수 있어요
//   (B 임시 모양 → A의 피그마와 맞추기)

export type AskOptions = {
    title: string
    message?: string
    ok?: string       // 확인 버튼 글자 (기본 "확인")
    cancel?: string   // 취소 버튼 글자 (기본 "취소")
    danger?: boolean  // 위험한 동작(탈퇴 · 삭제)은 빨간 버튼
}

type Ask = AskOptions & { resolve: (ok: boolean) => void }

let showAsk: ((ask: Ask) => void) | null = null
let showToast: ((text: string) => void) | null = null

export function ask(options: AskOptions): Promise<boolean> {
    return new Promise((resolve) => {
        if (showAsk) showAsk({ ...options, resolve })
        else resolve(window.confirm([options.title, options.message].filter(Boolean).join("\n")))
    })
}

export function notify(text: string) {
    if (showToast) showToast(text)
    else window.alert(text)
}

export function PopupHost() {
    const [current, setCurrent] = useState<Ask | null>(null)
    const [toast, setToast] = useState<{ text: string; id: number } | null>(null)
    const okRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        showAsk = (next) => setCurrent((prev) => {
            prev?.resolve(false) // 이미 떠 있던 팝업은 취소로
            return next
        })
        showToast = (text) => setToast({ text, id: Date.now() })
        return () => {
            showAsk = null
            showToast = null
        }
    }, [])

    // 토스트는 2초 뒤에 사라져요
    useEffect(() => {
        if (!toast) return
        const timer = setTimeout(() => setToast(null), 2000)
        return () => clearTimeout(timer)
    }, [toast])

    // 확인 팝업: Esc = 취소, 열리면 확인 버튼에 포커스
    useEffect(() => {
        if (!current) return
        okRef.current?.focus()
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(false)
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [current])

    function close(ok: boolean) {
        current?.resolve(ok)
        setCurrent(null)
    }

    return (
        <>
            {current && (
                <div className="confirm-dim" onClick={() => close(false)}>
                    <div
                        className={current.message ? "confirm-popup" : "confirm-popup is-one-line"}
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="confirm-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <strong id="confirm-title" className="confirm-title">{current.title}</strong>
                        {current.message && <p className="confirm-message">{current.message}</p>}

                        <div className="confirm-btns">
                            <button type="button" className="confirm-cancel" onClick={() => close(false)}>
                                {current.cancel ?? "취소"}
                            </button>
                            <button
                                type="button"
                                ref={okRef}
                                className={current.danger ? "confirm-ok is-danger" : "confirm-ok"}
                                onClick={() => close(true)}
                            >
                                {current.ok ?? "확인"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {toast && (
                <div key={toast.id} className="toast" role="status" aria-live="polite">
                    {toast.text}
                </div>
            )}
        </>
    )
}
