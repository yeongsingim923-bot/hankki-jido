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
                </Route>
            </Routes>
        </>
    )
}

export default App
