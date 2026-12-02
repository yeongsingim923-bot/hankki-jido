import { Outlet } from "react-router-dom"
import Header from "../component/Header"
import Footer from "../component/Footer"

function Layout() {

    return(
        <>
            <Header />
            <main>
                <Outlet />
            </main>
            <Footer />
        </>
    )
}

export default Layout