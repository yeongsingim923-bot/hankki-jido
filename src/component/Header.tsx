import { Link, matchPath, useLocation } from "react-router-dom"
import "../css/component/Header.css"

/* 검색창이 안보이게 하는 함수 */
const hideSearchPaths = [
    "/store/:storeId/review",
]

function Header() {

    const { pathname } = useLocation()
    const hideSearch = hideSearchPaths.some((path) => matchPath(path, pathname))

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
                    <form className="header-search" role="search">
                        <img src="/icon/searchIcon.png" alt=""/>
                        <input type="search" placeholder="가게 이름, 메뉴, 지역으로 검색" />
                    </form>
                )}            
            </div>
        </header>
    )
}

export default Header