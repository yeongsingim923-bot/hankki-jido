import { Link, NavLink, useParams } from "react-router-dom"
import "../css/pages/StoreList.css"
import { categories, statusText, type Store } from "../data/Dummy"
import { useEffect, useState } from "react"
import { fetchStores } from "../api/stores"
import { setFavorite } from "../api/favorites"

const AREA = "동성로" // 임시: 위치 기능을 붙이기 전까지 고정
const HERE = { lat: "35.8693", lng: "128.5958" } // 임시: 거리순 기준 위치 (동성로 근처)

// 정렬 버튼 (화면 글자 · 서버에 보내는 값)
const SORTS = [
    { label: "랭킹순", value: "rank" },
    { label: "거리순", value: "distance" },
    { label: "평점순", value: "rating" },
]

function StoreList() {
    const { category = "all" } = useParams()

    const current = categories.find((item) => item.id === category)
    const title = current ? current.name : "전체"

    const [sort, setSort] = useState("rank")
    const [list, setList] = useState<Store[]>([])
    const [total, setTotal] = useState(0)

    // 카테고리나 정렬이 바뀌면 다시 불러오기
    useEffect(() => {
        const params: Record<string, string> = { area: AREA, sort, ...HERE }
        if (current) params.category = current.name // 서버에는 "한식"처럼 한글로 보내요
        fetchStores(params)
            .then((result) => {
                setList(result.stores)
                setTotal(result.total)
            })
            .catch(() => {
                setList([])
                setTotal(0)
            })
    }, [category, sort])

    // 찜 버튼: 화면을 먼저 바꾸고 서버에 저장, 실패하면 되돌리기
    const toggleLike = async (id: string) => {
        const target = list.find((store) => store.id === id)
        if (!target) return
        const next = !target.liked
        const change = (liked: boolean) =>
            setList((prev) => prev.map((store) => (store.id === id ? { ...store, liked } : store)))

        change(next)
        const result = await setFavorite(id, next)
        if (result !== "ok") {
            change(!next)
            alert(result === "login" ? "로그인이 필요해요" : "찜하지 못했어요") // 임시: 로그인 안내 팝업 붙이기 전까지
        }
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
                    <p className="list-count">총 <b>{total}</b>개</p>

                    {/* 정렬: 선택된 버튼에 active 클래스 */}
                    <ul className="list-sort">
                        {SORTS.map((item) => (
                            <li key={item.value}>
                                <button
                                    type="button"
                                    className={sort === item.value ? "active" : ""}
                                    onClick={() => setSort(item.value)}
                                >
                                    {item.label}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* 가게 목록 */}
                <ol className="list-store">
                    {list.map((store, index) => (
                        <li key={store.id}>
                            {/* 랭킹순이 아닐 땐 rank-숫자 클래스 빼기 (번호 색 검정) */}
                            <span className={sort === "rank" ? `list-rank rank-${index + 1}` : "list-rank"}>{index + 1}</span>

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
                                aria-pressed={store.liked}
                                onClick={() => toggleLike(store.id)}
                            >
                                <img src={store.liked ? "/icon/likeOnIcon.png" : "/icon/likeOffIcon.png"} alt="" />
                            </button>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    )
}

export default StoreList