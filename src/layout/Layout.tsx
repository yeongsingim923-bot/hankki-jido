import { Suspense } from "react"
import { Outlet } from "react-router-dom"
import Header from "../component/Header"
import Footer from "../component/Footer"

function Layout() {

    return(
        <>
            <Header />
            <main>
                <Suspense fallback={null}><Outlet /></Suspense> {/* 따로 받는 화면을 받는 동안 헤더 · 푸터는 그대로 */}
            </main>
            <Footer />
        </>
    )
}

export default Layout