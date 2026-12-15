import { Link, useOutletContext } from "react-router-dom"
import { useEffect, useState } from "react"
import "../../css/pages/mypages/MyLikes.css"
import "../../css/pages/mypages/MyRecent.css"
import { StoreImage, StoreStatusBadge } from "../../component/GoogleStore"
import { fetchRecent, removeRecent, type MyPageContext, type StoreWithPos } from "../../api/mypage"
import DirectionsPopup from "../../component/DirectionsPopup"
import { setFavorite } from "../../api/favorites"
import StateView from "../../component/StateView"
import { notify } from "../../component/Popups"

// 정렬 버튼 (화면 글자 · 서버에 보내는 값)
const ORDERS = [
    { label: "최신순", value: "latest" },
    { label: "오래된 순", value: "oldest" },
]

function MyRecent() {

    const { reloadSummary } = useOutletContext<MyPageContext>()

    // 최근 본 가게 (서버에서)
    const [order, setOrder] = useState("latest")
    const [recentStores, setRecentStores] = useState<StoreWithPos[]>([])
    const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading")
    const [retry, setRetry] = useState(0)

    // 길찾기 팝업에 보여 줄 가게 (null이면 닫힘)
    const [directions, setDirections] = useState<StoreWithPos | null>(null)

    useEffect(() => {
        setPhase("loading")
        fetchRecent(order)
            .then((stores) => {
                setRecentStores(stores)
                setPhase("ready")
            })
            .catch(() => setPhase("error"))
    }, [order, retry])

    // X 버튼: 목록에서 빼기
    async function remove(id: string) {
        if (!(await removeRecent(id))) {
            notify("지우지 못했어요")
            return
        }
        setRecentStores((prev) => prev.filter((store) => store.id !== id))
        reloadSummary()
    }

    // 하트: 찜하기 · 찜 해제
    async function toggleLike(store: StoreWithPos) {
        const result = await setFavorite(store.id, !store.liked)
        if (result !== "ok") {
            notify("찜하지 못했어요")
            return
        }
        setRecentStores((prev) => prev.map((item) => (item.id === store.id ? { ...item, liked: !store.liked } : item)))
        reloadSummary()
    }
    return(
        <div className="my-likes">
            <div className="my-likes-top">
                <h2>최근 본 가게</h2>                               

                {/* 정렬: 선택된 버튼에 active 클래스 */}
                <ul className="my-likes-filter">
                    {ORDERS.map((item) => (
                        <li key={item.value}>
                            <button
                                type="button"
                                className={order === item.value ? "active" : ""}
                                onClick={() => setOrder(item.value)}
                            >
                                {item.label}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

            {/* 12-15: 서버가 회원마다 최근 20곳만 남겨요 (server/src/routes/recentViews.ts RECENT_LIMIT) */}
            <p className="my-recent-note">가장 최근에 본 가게 20곳만 저장돼요</p>

            {phase === "loading" && <StateView type="loading" />}
            {phase === "error" && <StateView type="error" onRetry={() => setRetry((n) => n + 1)} />}
            {phase === "ready" && recentStores.length === 0 && (
                <StateView type="empty" title="최근 본 가게가 없어요" message="가게를 둘러보면 여기에 모여요" action={{ label: "가게 둘러보기", to: "/list/all" }} />
            )}

            {phase === "ready" && (
            <ul className="my-likes-list">
                {recentStores.map((store) => (
                    <li key={store.id} className="my-recent-item">
                        {/* 사진 + X 버튼 */}
                        <div className="my-recent-img">
                            <Link to={`/store/${store.id}`}>
                                <StoreImage store={store} className="my-likes-img" />
                            </Link>

                            <button type="button" className="my-recent-remove" aria-label={`${store.name} 최근 본 목록에서 삭제`} onClick={() => remove(store.id)}>
                                X
                            </button>
                        </div>

                        <Link to={`/store/${store.id}`}>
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

                        <div className="my-likes-btns">
                            <button type="button" className="my-likes-direction" onClick={() => setDirections(store)}>
                                <img src="/icon/directionIcon.png" alt="" />
                                길 찾기
                            </button>

                            {/* 찜한 가게만 빨간 하트 */}
                            <button type="button" className="my-likes-like" aria-label={`${store.name} 찜하기`} onClick={() => toggleLike(store)}>
                                <img src={store.liked ? "/icon/likeOnIcon.png" : "/icon/likeOffIcon.png"} alt="" />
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

export default MyRecent