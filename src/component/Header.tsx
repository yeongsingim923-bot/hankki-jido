import { Link, matchPath, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { useEffect, useState } from "react"
import "../css/component/Header.css"
import { AUTH_EVENT, authChanged, fetchMe, loginPath, needsLogin, type Me } from "../api/auth"
import { logout } from "../api/mypage"
import { ask, notify } from "./Popups"

/* 검색창이 안보이게 하는 함수 */
const hideSearchPaths = [
    "/store/:storeId/review",
]

function Header() {

    const { pathname } = useLocation()
    const hideSearch = hideSearchPaths.some((path) => matchPath(path, pathname))

    // 검색창: 엔터를 치면 /search?q=검색어 로 이동
    const navigate = useNavigate()
    const [params] = useSearchParams()
    const [keyword, setKeyword] = useState("")

    // 로그인 전 / 후: 처음 열 때와 로그인 상태가 바뀔 때(로그아웃 · 탈퇴) 다시 확인
    //   undefined = 확인 중 (버튼을 잠깐 숨겨요)
    const [me, setMe] = useState<Me | null | undefined>(undefined)
    useEffect(() => {
        const check = () => fetchMe().then(setMe).catch(() => setMe(null))
        check()
        window.addEventListener(AUTH_EVENT, check)
        return () => window.removeEventListener(AUTH_EVENT, check)
    }, [])

    // 로그아웃: 확인 팝업 → 보던 화면 그대로 (로그인해야 보는 화면이면 홈으로)
    async function onLogout() {
        if (!(await ask({ title: "로그아웃 할까요?", ok: "로그아웃" }))) return
        if (!(await logout())) {
            notify("로그아웃하지 못했어요")
            return
        }
        authChanged()
        notify("로그아웃했어요")
        if (needsLogin(pathname)) navigate("/")
    }

    // 검색 결과 화면에서는 주소의 검색어를 검색창에 보여 주고, 다른 화면에서는 비워요
    useEffect(() => {
        setKeyword(pathname === "/search" ? params.get("q") ?? "" : "")
    }, [pathname, params])

    function search(e: React.FormEvent) {
        e.preventDefault() // 폼 제출 시 페이지가 새로 고쳐지지 않게
        const q = keyword.trim()
        if (!q) return // 빈 검색어는 무시
        navigate(`/search?q=${encodeURIComponent(q)}`)
    }

    return(
        <header>
            <div className="inner">
                <div className="header-top">
                    <h1 className="header-logo">
                        <Link to="/">
                            한끼지도
                        </Link>
                    </h1>                

                    <nav className="header-menu">
                        {/* <Link to="/mypage/likes" aria-label="찜 목록">
                            <img src="/icon/heartIcon.png" alt="" />
                        </Link> */}

                        {/* 로그인 전: 로그인 · 로그인 후: 로그아웃 (B 임시 모양 → A 디자인) */}
                        {me === null && pathname !== "/login" && (
                            <Link to={loginPath(pathname + window.location.search)} className="header-auth">로그인</Link>
                        )}
                        {me && (
                            <button type="button" className="header-auth" onClick={onLogout}>로그아웃</button>
                        )}

                        <Link to="/mypage" aria-label="마이페이지">
                            <img src="/icon/userIcon.png" alt="" />
                        </Link>
                    </nav>
                </div>

                {!hideSearch && (
                    <form className="header-search" role="search" onSubmit={search}>
                        <img src="/icon/searchIcon.png" alt=""/>
                        <input
                            type="search"
                            placeholder="가게 이름, 메뉴, 지역으로 검색"
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                        />
                    </form>
                )}            
            </div>
        </header>
    )
}

export default Header