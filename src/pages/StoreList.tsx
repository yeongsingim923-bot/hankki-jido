import { Link, NavLink, useParams } from "react-router-dom"
import "../css/pages/StoreList.css"
import { categories, statusText, stores } from "../data/Dummy"
import { useState } from "react"


function StoreList() {
    const { category = "all" } = useParams()

    const current = categories.find((item) => item.id === category)
    const title = current ? current.name : "전체"

    const list = category === "all"
        ? stores
        : stores.filter((store) => store.categoryId === category)

    // 찜한 가게 id 목록
    const [likedIds, setLikedIds] = useState(
        stores.filter((store) => store.liked).map((store) => store.id)
    )

    // 누르면 있으면 빼고, 없으면 넣기
    const toggleLike = (id: string) => {
        setLikedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        )
    }

    return(
        <section className="list-page">
            <div className="inner">

                {/* 제목 */}
                <div className="list-title">
                    <div className="list-title-text">
                        <h2>동성로 · {title} 랭킹</h2>
                        <p>인증 리뷰 평점 × 리뷰 수 × 최근 3개월 방문 기준 · 매주 월요일 업데이트</p>
                    </div>

                    {/* 위치 변경 */}
                    <button type="button" className="location-btn">
                        <img src="/icon/map-pinIcon.png" alt="" />
                        <span className="location-name">동성로</span>
                        <span className="location-text">위치 변경하기</span>
                    </button>
                </div>                

                {/* 카테고리 탭 */}
                <nav className="list-category">
                    <NavLink to="/list/all" className="list-category-all">전체</NavLink>

                    <div className="list-category-food">
                        {categories.map((item) => (
                            <NavLink key={item.id} to={`/list/${item.id}`}>
                                {item.name}
                            </NavLink>
                        ))}
                    </div>
                </nav>
                
                {/* 개수 */}
                <div className="list-bar">
                    <p className="list-count">총 <b>{list.length}</b>개</p>

                    {/* 정렬: 선택된 버튼에 active 클래스 */}
                    <ul className="list-sort">
                        <li><button type="button" className="active">랭킹순</button></li>
                        <li><button type="button">거리순</button></li>
                        <li><button type="button">평점순</button></li>
                    </ul>
                </div>

                {/* 가게 목록 */}
                <ol className="list-store">
                    {list.map((store, index) => (
                        <li key={store.id}>
                            {/* 랭킹순이 아닐 땐 rank-숫자 클래스 빼기 (번호 색 검정) */}
                            <span className={`list-rank rank-${index +1}`}>{index +1}</span>

                            {/* 가게 */}
                            <Link to={`/store/${store.id}`} className="list-store-link">
                                <img src={store.image} alt="" className="list-store-img" />

                                <div className="list-store-info">
                                    <div className="list-store-name">
                                        <strong>{store.name}</strong>
                                        <span className={`status status-${store.status}`}>
                                            {statusText[store.status]}
                                        </span>
                                    </div>

                                    <p className="list-store-rating">
                                        <img src="/icon/starIcon.png" alt="별점" />
                                        <b>{store.rating}</b>
                                        <span>리뷰 {store.reviewCount} · {store.food}</span>
                                    </p>

                                    <p className="list-store-review">“{store.review}”</p>

                                    <ul className="list-store-tags">
                                        {store.tags.map((tag) => (
                                            <li key={tag}>{tag}</li>
                                        ))}
                                    </ul>
                                </div>
                            </Link>

                            {/* 찜 버튼 */}
                            <button
                                type="button"
                                className="list-like"
                                aria-label={`${store.name} 찜하기`}
                                aria-pressed={likedIds.includes(store.id)}
                                onClick={() => toggleLike(store.id)}
                            >
                                <img src={likedIds.includes(store.id) ? "/icon/likeOnIcon.png" : "/icon/likeOffIcon.png"} alt="" />
                            </button>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    )
}

export default StoreList