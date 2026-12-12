import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router-dom"
import { loginPath } from "../api/auth"
import { useEffect, useState } from "react"
import { fetchSummary, LoginRequired, type MyPageContext } from "../api/mypage"
import "../css/layout/MyPageLayout.css"
import StateView from "../component/StateView"

type Summary = Awaited<ReturnType<typeof fetchSummary>>

function MyPageLayout() {

    // 프로필 · 개수 (서버에서)
    const [summary, setSummary] = useState<Summary | null>(null)
    const [needLogin, setNeedLogin] = useState(false)
    const [failed, setFailed] = useState(false)

    // 회원 정보 수정 화면인지
    const { pathname } = useLocation()
    const isEdit = pathname === "/mypage/edit"

    function loadSummary() {
        setFailed(false)
        fetchSummary()
            .then(setSummary)
            .catch((error) => {
                if (error instanceof LoginRequired) setNeedLogin(true)
                else setFailed(true)
            })
    }

    useEffect(() => {
        loadSummary()
    }, [])

    if (needLogin) return <Navigate to={loginPath()} replace /> // 로그인 화면으로 (로그인하면 이 화면으로 돌아와요)
    if (!summary && failed) return <StateView type="error" title="마이페이지를 불러오지 못했어요" onRetry={loadSummary} />
    if (!summary) return <StateView type="loading" />

    const { user, likeCount } = summary
    const context: MyPageContext = { user, reloadSummary: loadSummary }
    return(
    
        <section className={isEdit ? "mypage is-edit" : "mypage"}>
            <div className="inner">

                {/* 왼쪽: 프로필 + 메뉴 */}
                <aside className="mypage-side">
                    {/* 프로필 */}
                    <div className="mypage-profile">
                        <img src={user.profile} alt="" className="mypage-profile-img" />

                        <div className="mypage-profile-text">
                            <strong>{user.nickname}</strong>
                            <p>리뷰 {user.reviewCount} · 찜 {likeCount}</p>
                        </div>

                        <Link to="/mypage/edit" className="mypage-edit-btn">회원 정보 수정</Link>
                    </div>

                    {/* 메뉴 */}
                    <nav className="mypage-menu">
                        <NavLink to="/mypage/likes">
                            <span>찜 목록</span>
                            <span className="mypage-menu-count">{likeCount}개</span>
                        </NavLink>

                        <NavLink to="/mypage/reviews">
                            <span>내 리뷰</span>
                            <span className="mypage-menu-count">{user.reviewCount}개</span>
                        </NavLink>

                        <NavLink to="/mypage/recent">
                            <span>최근 본 가게</span>
                            <span className="mypage-menu-count">{user.recentCount}개</span>
                        </NavLink>
                    </nav>
                </aside>

                {/* 오른쪽: 각 페이지 내용 */}
                <div className="mypage-content">
                    <Outlet context={context} />
                </div>
            </div>
        </section>        
    )
}

export default MyPageLayout