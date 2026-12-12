import "../css/component/WelcomePopup.css"
import { useEffect, useState } from "react"
import { useLocation } from "react-router-dom"
import { fetchMe, type Me } from "../api/auth"
import { photoUrl } from "../api/stores"

// 가입 완료 팝업 (피그마 11.23 회원가입 완료 페이지 · 11.30 반응형 회원가입)
//   카카오로 처음 로그인(= 가입)하면 서버가 돌아갈 주소 끝에 #welcome을 붙여 보내요
//   → 이 팝업을 띄우고 주소에서 #welcome은 지워요 (새로 고침해도 다시 안 뜨게)
const SOCIAL_NAME: Record<Me["social_type"], string> = { kakao: "카카오", naver: "네이버", google: "구글" }

function WelcomePopup() {
    const { hash } = useLocation()
    const [me, setMe] = useState<Me | null>(null)

    useEffect(() => {
        if (hash !== "#welcome") return
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
        fetchMe().then(setMe).catch(() => setMe(null))
    }, [hash])

    useEffect(() => {
        if (!me) return
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMe(null)
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [me])

    if (!me) return null

    return (
        <div className="welcome-dim">
            <div className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
                <img src="/logo/LogoPin.png" alt="" className="welcome-logo" />
                <strong id="welcome-title">가입이 완료됐어요</strong>

                <div className="welcome-profile">
                    <img src={me.profile_photo_id ? photoUrl(me.profile_photo_id) : "/icon/profileIcon.png"} alt="" />
                    <div>
                        <b>{me.nickname}</b>
                        <span>{SOCIAL_NAME[me.social_type]} 계정으로 가입</span>
                    </div>
                </div>

                <button type="button" className="welcome-start" onClick={() => setMe(null)} autoFocus>시작하기</button>
            </div>
        </div>
    )
}

export default WelcomePopup
