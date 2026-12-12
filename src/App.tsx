import { Navigate, Route, Routes } from "react-router-dom"
import Layout from "./layout/Layout"
import Main from "./pages/Main"
import MyPageLayout from "./layout/MyPageLayout"
import StoreList from "./pages/StoreList"
import Search from "./pages/Search"
import StoreDetail from "./pages/StoreDetail"
import ReviewWrite from "./pages/ReviewWrite"
import MyLikes from "./pages/mypages/MyLikes"
import MyReview from "./pages/mypages/MyReview"
import MyRecent from "./pages/mypages/MyRecent"
import Login from "./pages/Login"
import MyEdit from "./pages/mypages/MyEdit"
import NotFound from "./pages/NotFound"
import { PopupHost } from "./component/Popups"
import WelcomePopup from "./component/WelcomePopup"

{/*관리자용 */}
import AdminStoreList from "./pages/admin/AdminStoreList"
import AdminStoreForm from "./pages/admin/AdminStoreForm"
import AdminLogin from "./pages/admin/AdminLogin"
import RequireAdmin from "./pages/admin/RequireAdmin"

function App() {  

    return (
        <>
            <Routes>
                <Route element={<Layout />}>
                    <Route path="/" element={<Main />} />
                    <Route path="/list/:category" element={<StoreList />} />
                    <Route path="/search" element={<Search />} />
                    <Route path="/store/:storeId" element={<StoreDetail />} />
                    <Route path="/store/:storeId/review" element={<ReviewWrite />} />
                    <Route path="/login" element={<Login />} />

                    <Route path="/mypage" element={<MyPageLayout />}>
                        <Route index element={<Navigate to="likes" replace/>} />
                        <Route path="likes" element={<MyLikes />} />
                        <Route path="reviews" element={<MyReview />} />
                        <Route path="recent" element={<MyRecent />} />
                        <Route path="edit" element={<MyEdit />} />
                    </Route>

                    {/* 없는 주소 */}
                    <Route path="*" element={<NotFound />} />
                </Route>
            
                {/*관리자용 */}
                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/admin" element={<RequireAdmin><AdminStoreList /></RequireAdmin>} />
                <Route path="/admin/stores/new" element={<RequireAdmin><AdminStoreForm /></RequireAdmin>} />
                <Route path="/admin/stores/:storeId" element={<RequireAdmin><AdminStoreForm /></RequireAdmin>} />
            </Routes>

            {/* 공통 확인 팝업 · 토스트 */}
            <PopupHost />
            <WelcomePopup />
        </>
    )
}

export default App
