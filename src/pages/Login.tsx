import "../css/pages/Login.css"
import { useEffect, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { fetchMe, kakaoLoginHref } from "../api/auth"

// 로그인 화면 (임시 디자인: A님 디자인 붙이기 전까지)
//   /login?next=/store/... : 로그인한 뒤 돌아갈 화면
//   /login?error=kakao     : 카카오 로그인 실패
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

    if (checking) return null

    return(
        <section className="login">
            <div className="inner">
                <h2 className="login-title">로그인</h2>
                <p className="login-desc">로그인하고 찜 · 리뷰를 남겨 보세요</p>

                {failed && <p className="login-error">로그인하지 못했어요. 다시 시도해 주세요</p>}

                <a className="login-kakao" href={kakaoLoginHref(next)}>
                    <img src="/icon/kakaoIcon.png" alt="" />
                    카카오로 시작하기
                </a>
                <p className="login-note">처음이면 카카오 계정으로 바로 가입돼요</p>
            </div>
        </section>
    )
}

export default Login
