import { Link, matchPath, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { useEffect, useState } from "react"
import "../css/component/Header.css"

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