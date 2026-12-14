import { Link } from "react-router-dom"
import "../css/component/Footer.css"


function Footer() {

    return(
        <footer>
            <div className="inner">
                <h1 className="footer-logo">
                    <Link to="/">
                        한끼지도
                    </Link>
                </h1>

                {/* 이용약관 · 개인정보처리방침: 문서가 준비될 때까지 숨김 (12-14). 다시 보이려면 주석만 풀면 돼요
                <ul className="footer-menu">
                    <li><a href="#">이용약관</a></li>
                    <li><a href="#">개인정보처리방침</a></li>
                </ul>
                */}

                <p className="footer-copy">© 2026 한끼지도 · 맛집 가상 서비스</p>
            </div>
        </footer>
    )
}

export default Footer