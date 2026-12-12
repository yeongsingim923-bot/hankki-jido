import { Link, matchPath, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { useEffect, useRef, useState } from "react"
import "../css/component/Header.css"
import { AUTH_EVENT, authChanged, fetchMe, loginPath, needsLogin, type Me } from "../api/auth"
import { logout } from "../api/mypage"
import { ask, notify } from "./Popups"
import SearchPanel from "./SearchPanel"

/* 검색창이 안보이게 하는 함수 */
const hideSearchPaths = [
    "/store/:storeId/review",
    "/login",
]

function Header() {

    const { pathname } = useLocation()
    const hideSearch = hideSearchPaths.some((path) => matchPath(path, pathname))

    // 검색창: 엔터를 치면 /search?q=검색어 로 이동
    const navigate = useNavigate()
    const [params] = useSearchParams()
    const [keyword, setKeyword] = useState("")

    // 검색어 창(최근 · 인기 검색어): 검색창을 누르면 그 바로 아래에 열려요
    const searchRef = useRef<HTMLFormElement>(null)
    const [panel, setPanel] = useState<{ top: number; left: number; width: number } | null>(null)
    function openPanel() {
        const rect = searchRef.current?.getBoundingClientRect()
        if (rect) setPanel({ top: rect.bottom + 6, left: rect.left, width: rect.width })
    }
    useEffect(() => setPanel(null), [pathname, params]) // 다른 화면으로 가면 닫기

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
        if (!(await ask({ title: "로그아웃 할까요?", message: "다시 로그인하면 찜과 리뷰를\n그대로 볼 수 있어요", ok: "로그아웃" }))) return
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
        go(q)
    }

    function go(word: string) {
        setPanel(null)
        ;(document.activeElement as HTMLElement | null)?.blur() // 모바일 키보드 내리기
        navigate(`/search?q=${encodeURIComponent(word)}`)
    }

    const onSearchPage = pathname === "/search"

    return(
        <header className={onSearchPage ? "is-search" : pathname === "/login" || hideSearch ? "is-login" : ""}>
            <div className="inner">
                <div className="header-top">
                    <h1 className="header-logo">
                        <Link to="/">
                            한끼지도
                        </Link>
                    </h1>                

                    <nav className="header-menu">
                        {/* 하트: 로그인 전엔 안 보여요 · 로그인 후 = 빨간 하트, 누르면 로그아웃 (예전 노션 기록대로) */}
                        {me && (
                            <button type="button" className="header-auth" aria-label="로그아웃" title="로그아웃" onClick={onLogout}>
                                <img src="/icon/likeOnIcon.png" alt="" />
                            </button>
                        )}

                        {/* 사람: 로그인 후 = 마이페이지 · 로그인 전 = 로그인 화면 (로그인하면 보던 화면으로 돌아와요) */}
                        <Link
                            to={me !== null ? "/mypage" : pathname === "/login" ? pathname + window.location.search : loginPath(pathname + window.location.search)}
                            aria-label={me === null ? "로그인" : "마이페이지"}
                        >
                            <img src="/icon/userIcon.png" alt="" />
                        </Link>
                    </nav>
                </div>

                {!hideSearch && (
                    <div className="header-search-row">
                        {/* 모바일 검색 결과 화면: 로고 줄 대신 뒤로 가기 (B 임시 모양) */}
                        {onSearchPage && (
                            <button type="button" className="header-back" aria-label="뒤로 가기" onClick={() => navigate(-1)}>‹</button>
                        )}
                        <form className="header-search" role="search" onSubmit={search} ref={searchRef}>
                            <img src="/icon/searchIcon.png" alt=""/>
                            <input
                                type="search"
                                placeholder="가게 이름, 메뉴, 지역으로 검색"
                                aria-label="가게 · 메뉴 검색"
                                value={keyword}
                                onChange={(e) => setKeyword(e.target.value)}
                                onFocus={openPanel}
                                onClick={() => !panel && openPanel()}
                                aria-expanded={panel !== null}
                            />
                        </form>
                    </div>
                )}
                {panel && <SearchPanel anchor={panel} onPick={go} onClose={() => setPanel(null)} />}            
            </div>
        </header>
    )
}

export default Header