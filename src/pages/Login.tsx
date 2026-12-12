import "../css/pages/Login.css"
import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { fetchMe, kakaoLoginHref, needsLogin } from "../api/auth"
import { notify } from "../component/Popups"

// 로그인 · 회원가입 (피그마 11.23 로그인 / 회원가입 · 11.30 반응형 로그인)
//   PC: 회색 배경 가운데 흰 상자 · 모바일: 전체 화면(위에 로고)
//   /login?next=/store/... : 로그인한 뒤 돌아갈 화면
//   /login?error=kakao     : 카카오 로그인 실패
//   처음 로그인하면 바로 가입돼요 → 돌아간 화면에서 "가입이 완료됐어요" 팝업 (component/WelcomePopup.tsx)
//   네이버 · 구글은 피그마에 있지만 아직 연결 안 함 → "준비 중" 안내
function Login() {

    const navigate = useNavigate()
    const [params] = useSearchParams()
    const next = params.get("next") ?? "/"
    const failed = params.get("error") === "kakao"
    const [checking, setChecking] = useState(true)

    // 이미 로그인했으면 바로 돌아가요
    useEffect(() => {
        fetchMe().then((me) => {
            if (me) navigate(next, { replace: true })
            else setChecking(false)
        })
    }, [navigate, next])

    // X · 로그인 없이 둘러볼게요: 보던 화면으로 (로그인해야 보는 화면이었으면 홈으로)
    const browse = () => navigate(needsLogin(next) ? "/" : next, { replace: true })

    if (checking) return null

    return(
        <section className="login">
            <div className="login-box">
                <button type="button" className="login-close" aria-label="닫기" onClick={browse}>X</button>
                <img src="/logo/LogoPin.png" alt="" className="login-logo" />

                <h2 className="login-title">찜하고 리뷰를 남기려면<br />로그인이 필요해요</h2>

                {failed && <p className="login-error" role="alert">로그인하지 못했어요. 다시 시도해 주세요</p>}

                <div className="login-btns">
                    <a className="login-btn is-kakao" href={kakaoLoginHref(next)}>
                        <img src="/icon/kakaoIcon.png" alt="" />
                        카카오로 시작하기
                    </a>
                    <button type="button" className="login-btn is-naver" onClick={() => notify("네이버 로그인은 준비 중이에요")}>
                        <img src="/icon/naverIcon.png" alt="" />
                        네이버로 시작하기
                    </button>
                    <button type="button" className="login-btn is-google" onClick={() => notify("구글 로그인은 준비 중이에요")}>
                        <img src="/icon/googleIcon.png" alt="" />
                        구글로 시작하기
                    </button>
                </div>

                <button type="button" className="login-skip" onClick={browse}>로그인 없이 둘러볼게요</button>
            </div>
        </section>
    )
}

export default Login
