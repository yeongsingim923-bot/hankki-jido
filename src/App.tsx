import { lazy, Suspense } from "react"
import { Navigate, Route, Routes } from "react-router-dom"
import Layout from "./layout/Layout"
import Main from "./pages/Main"
import StoreList from "./pages/StoreList"
import Search from "./pages/Search"
import StoreDetail from "./pages/StoreDetail"
import NotFound from "./pages/NotFound"
import { PopupHost } from "./component/Popups"
import WelcomePopup from "./component/WelcomePopup"

{/*관리자용 */}

// 처음 화면(메인 · 목록 · 검색 · 상세)에 필요 없는 화면은 들어갈 때 따로 받아요 (첫 화면 JS 줄이기 · Lighthouse 성능)
const ReviewWrite = lazy(() => import("./pages/ReviewWrite"))
const Login = lazy(() => import("./pages/Login"))
const MyPageLayout = lazy(() => import("./layout/MyPageLayout"))
const MyLikes = lazy(() => import("./pages/mypages/MyLikes"))
const MyReview = lazy(() => import("./pages/mypages/MyReview"))
const MyRecent = lazy(() => import("./pages/mypages/MyRecent"))
const MyEdit = lazy(() => import("./pages/mypages/MyEdit"))
const AdminStoreList = lazy(() => import("./pages/admin/AdminStoreList"))
const AdminStoreForm = lazy(() => import("./pages/admin/AdminStoreForm"))
const AdminLogin = lazy(() => import("./pages/admin/AdminLogin"))
const RequireAdmin = lazy(() => import("./pages/admin/RequireAdmin"))

function App() {  

    return (
        <>
            <Suspense fallback={null}>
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
            </Suspense>

            {/* 공통 확인 팝업 · 토스트 */}
            <PopupHost />
            <WelcomePopup />
        </>
    )
}

export default App
