import { NavLink, Outlet } from "react-router-dom"

function MyPageLayout() {

    return(
        <div>
            <aside>
                <NavLink to="/mypage/likes">찜 목록</NavLink>
                <NavLink to="/mypage/reviews">내 리뷰</NavLink>
                <NavLink to="/mypage/recent">최근 본 가게</NavLink>
            </aside>

            <section>
                <Outlet />
            </section>
        </div>
    )
}

export default MyPageLayout