import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { stores, user } from "../data/Dummy"
import "../css/layout/MyPageLayout.css"

function MyPageLayout() {

    // 찜한 가게 개수
    const likeCount = stores.filter((store) => store.liked).length

    // 회원 정보 수정 화면인지
    const { pathname } = useLocation()
    const isEdit = pathname === "/mypage/edit"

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
                    <Outlet />
                </div>
            </div>
        </section>        
    )
}

export default MyPageLayout