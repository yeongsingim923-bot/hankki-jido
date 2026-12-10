import { Link, useOutletContext } from "react-router-dom"
import { useEffect, useState } from "react"
import "../../css/pages/mypages/MyLikes.css"
import { statusText, type Store } from "../../data/Dummy"
import { fetchFavorites, type MyPageContext } from "../../api/mypage"
import { setFavorite } from "../../api/favorites"

// 필터 버튼 (화면 글자 · 서버에 보내는 값)
const FILTERS = [
    { label: "전체", value: "all" },
    { label: "영업 중", value: "open" },
    { label: "영업 전", value: "closed" },
]

function MyLikes() {

    const { reloadSummary } = useOutletContext<MyPageContext>()

    /* 찜한 가게 (서버에서) */
    const [filter, setFilter] = useState("all")
    const [likedStores, setLikedStores] = useState<Store[]>([])

    useEffect(() => {
        fetchFavorites(filter)
            .then(setLikedStores)
            .catch(() => setLikedStores([]))
    }, [filter])

    // 하트를 누르면 찜 해제 → 목록에서 빼고 왼쪽 개수도 다시
    async function unlike(id: string) {
        const result = await setFavorite(id, false)
        if (result !== "ok") {
            alert("찜을 해제하지 못했어요")
            return
        }
        setLikedStores((prev) => prev.filter((store) => store.id !== id))
        reloadSummary()
    }

    return(
        <div className="my-likes">
            <div className="my-likes-top">
                <h2>찜 목록</h2>

                <ul className="my-likes-filter">
                    {FILTERS.map((item) => (
                        <li key={item.value}>
                            <button
                                type="button"
                                className={filter === item.value ? "active" : ""}
                                onClick={() => setFilter(item.value)}
                            >
                                {item.label}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

            <ul className="my-likes-list">
                {likedStores.map((store) => (
                    <li key={store.id}>
                        <Link to={`/store/${store.id}`}>
                            <img src={store.image} alt="" className="my-likes-img" />

                            <div className="my-likes-name">
                                <strong>{store.name}</strong>
                                <span className={`status status-${store.status}`}>
                                    {statusText[store.status]}
                                </span>
                            </div>

                            <p className="my-likes-rating">
                                <img src="/icon/starIcon.png" alt="별점" />
                                <b>{store.rating}</b>
                                <span>리뷰 {store.reviewCount} · {store.categoryName}</span>
                            </p>
                        </Link>

                        {/* 버튼 */}
                        <div className="my-likes-btns">
                            <button type="button" className="my-likes-direction">
                                <img src="/icon/directionIcon.png" alt="" />
                                길 찾기
                            </button>

                            <button type="button" className="my-likes-like" aria-label={`${store.name} 찜 해제`} onClick={() => unlike(store.id)}>
                                <img src="/icon/likeOnIcon.png" alt="" />
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    )
}

export default MyLikes