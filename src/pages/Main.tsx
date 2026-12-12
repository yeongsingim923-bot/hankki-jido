import { Link } from "react-router-dom"
import { useEffect, useState } from "react"
import { categories, type Store } from "../data/Dummy"
import { fetchStores, shortArea } from "../api/stores"
import "../css/pages/Main.css"
import { StoreImage } from "../component/GoogleStore"

function Main() {

    // 이번 주 TOP 8 (지역 랭킹순) · 지역은 서버가 정해요 (로그인 회원의 기본 지역, 없으면 성내1동)
    const [stores, setStores] = useState<Store[]>([])
    const [areaName, setAreaName] = useState("")

    useEffect(() => {
        fetchStores({ sort: "rank" })
            .then((result) => {
                setStores(result.stores)
                setAreaName(shortArea(result.region.name))
            })
            .catch(() => setStores([]))
    }, [])
    return(
        <>
           <section className="main-category">
                <div className="inner">
                    <div className="main-category-top">
                        <h2>카테고리</h2>

                        <button type="button" className="location-btn">
                            <img src="/icon/map-pinIcon.png" alt="" />
                            <span className="location-name">{areaName}</span>
                            <span className="location-text">위치 변경하기</span>
                        </button>
                    </div>

                    <ul className="category-list">
                        {categories.map((category) => (
                            <li key={category.id}>
                                <Link to={`/list/${category.id}`}>
                                    <img src={category.image} alt="" />
                                    <span>{category.name}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/*top 8*/}
            <section className="main-top"> 
                <div className="inner">
                    <div className="main-top-title">
                        <Link to="/list/all"><h2>이번 주 {areaName} TOP 8</h2></Link>                        

                        <button type="button" className="top-filter">
                            전체 <span>▾</span>
                        </button>
                    </div>
 
                    <ul className="store-list">
                        {stores.slice(0, 8).map((store, index) => (
                            <li key={store.id}>
                                <Link to={`/store/${store.id}`}>
                                    <div className="store-img">
                                        <StoreImage store={store} />
                                        <span className={`rank rank-${index + 1}`}>{index + 1}</span>
                                    </div>

                                    <strong className="store-name">{store.name}</strong>

                                    <p className="store-info">
                                        <img src="/icon/starIcon.png" alt="별점" />
                                        <b>{store.rating}</b>
                                        <span>리뷰 {store.reviewCount} · {store.categoryName}</span>
                                    </p>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
        </>
    )
}

export default Main