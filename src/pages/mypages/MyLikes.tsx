import { Link, useOutletContext } from "react-router-dom"
import { useEffect, useState } from "react"
import "../../css/pages/mypages/MyLikes.css"
import { StoreImage, StoreStatusBadge } from "../../component/GoogleStore"
import { fetchFavorites, type MyPageContext, type StoreWithPos } from "../../api/mypage"
import DirectionsPopup from "../../component/DirectionsPopup"
import { setFavorite } from "../../api/favorites"
import StateView from "../../component/StateView"
import { notify } from "../../component/Popups"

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
    const [likedStores, setLikedStores] = useState<StoreWithPos[]>([])
    const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading")
    const [retry, setRetry] = useState(0)

    // 길찾기 팝업에 보여 줄 가게 (null이면 닫힘)
    const [directions, setDirections] = useState<StoreWithPos | null>(null)

    useEffect(() => {
        setPhase("loading")
        fetchFavorites(filter)
            .then((stores) => {
                setLikedStores(stores)
                setPhase("ready")
            })
            .catch(() => setPhase("error"))
    }, [filter, retry])

    // 하트를 누르면 찜 해제 → 목록에서 빼고 왼쪽 개수도 다시
    async function unlike(id: string) {
        const result = await setFavorite(id, false)
        if (result !== "ok") {
            notify("찜을 해제하지 못했어요")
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

            {phase === "loading" && <StateView type="loading" />}
            {phase === "error" && <StateView type="error" onRetry={() => setRetry((n) => n + 1)} />}
            {phase === "ready" && likedStores.length === 0 && (
                <StateView
                    type="empty"
                    title={filter === "all" ? "아직 찜한 가게가 없어요" : filter === "open" ? "지금 영업 중인 찜한 가게가 없어요" : "영업 전인 찜한 가게가 없어요"}
                    message={filter === "all" ? "마음에 드는 가게의 하트를 눌러 보세요" : undefined}
                    action={filter === "all" ? { label: "가게 둘러보기", to: "/list/all" } : undefined}
                />
            )}

            {phase === "ready" && (
            <ul className="my-likes-list">
                {likedStores.map((store) => (
                    <li key={store.id}>
                        <Link to={`/store/${store.id}`}>
                            <StoreImage store={store} className="my-likes-img" />

                            <div className="my-likes-name">
                                <strong>{store.name}</strong>
                                <StoreStatusBadge store={store} />
                            </div>

                            <p className="my-likes-rating">
                                <img src="/icon/starIcon.png" alt="별점" />
                                <b>{store.rating}</b>
                                <span>리뷰 {store.reviewCount} · {store.categoryName}</span>
                            </p>
                        </Link>

                        {/* 버튼 */}
                        <div className="my-likes-btns">
                            <button type="button" className="my-likes-direction" onClick={() => setDirections(store)}>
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
            )}
            {/* 길찾기 팝업 */}
            {directions && (
                <DirectionsPopup
                    name={directions.name}
                    lat={directions.lat}
                    lng={directions.lng}
                    onClose={() => setDirections(null)}
                />
            )}
        </div>
    )
}

export default MyLikes