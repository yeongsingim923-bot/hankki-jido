import { Link, useNavigate, useOutletContext } from "react-router-dom"
import { useEffect, useState } from "react"
import "../../css/pages/mypages/MyReview.css"
import { fetchMyReviews, removeReview, type MyPageContext } from "../../api/mypage"
import { getStars } from "../../utils/getStars"
import StateView from "../../component/StateView"
import { ask, notify } from "../../component/Popups"

// 정렬 버튼 (화면 글자 · 서버에 보내는 값)
const ORDERS = [
    { label: "최신순", value: "latest" },
    { label: "오래된 순", value: "oldest" },
]

type Item = Awaited<ReturnType<typeof fetchMyReviews>>[number]

function MyReview() {

    const { reloadSummary } = useOutletContext<MyPageContext>()
    const navigate = useNavigate()

    // 내 리뷰 (서버에서, 리뷰 + 가게 정보)
    const [order, setOrder] = useState("latest")
    const [items, setItems] = useState<Item[]>([])
    const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading")
    const [retry, setRetry] = useState(0)

    useEffect(() => {
        setPhase("loading")
        fetchMyReviews(order)
            .then((list) => {
                setItems(list)
                setPhase("ready")
            })
            .catch(() => setPhase("error"))
    }, [order, retry])

    // 삭제 버튼
    async function remove(reviewId: string) {
        const ok = await ask({ title: "리뷰를 삭제할까요?", message: "삭제한 리뷰는 되돌릴 수 없어요", ok: "삭제", danger: true })
        if (!ok) return
        if (!(await removeReview(reviewId))) {
            notify("삭제하지 못했어요")
            return
        }
        notify("리뷰를 삭제했어요")
        setItems((prev) => prev.filter((item) => item.review.id !== reviewId))
        reloadSummary()
    }
    return(
        <div className="my-review">
            {/* 제목 + 정렬 */}
            <div className="my-review-top">
                <h2>내 리뷰</h2>

                {/* 정렬: 선택된 버튼에 active 클래스 */}
                <ul className="my-review-sort">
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

            {phase === "loading" && <StateView type="loading" />}
            {phase === "error" && <StateView type="error" onRetry={() => setRetry((n) => n + 1)} />}
            {phase === "ready" && items.length === 0 && (
                <StateView type="empty" title="아직 쓴 리뷰가 없어요" message="다녀온 가게에 리뷰를 남겨 보세요" action={{ label: "가게 둘러보기", to: "/list/all" }} />
            )}

            {/* 리뷰 목록 */}
            {phase === "ready" && (
            <ul className="my-review-list">
                {items.map(({ review, store }) => {

                    return(
                        <li key={review.id}>
                            {/* 가게 */}
                            <Link to={`/store/${store.id}`} className="my-review-store">
                                <img src={store.image} alt="" />
                                <strong>{store.name}</strong>
                                <span>{store.categoryName} · {store.food}</span>
                            </Link>

                            {/* 별점 + 날짜 */}
                            <div className="my-review-rating">
                                <div className="my-review-stars" aria-label={`별점 ${review.rating}점`}>
                                    {getStars(review.rating).map((src, i) => (
                                        <img key={i} src={src} alt="" />
                                    ))}
                                </div>
                                <span>{review.date} 방문</span>
                            </div>

                            {/* 내용 (3줄 넘으면 더보기) */}
                            <p className="my-review-content">{review.content}</p>
                            {review.content.length > 80 && (
                                <button type="button" className="my-review-more">더보기</button>
                            )}

                            {/* 사진 + 버튼 */}
                            <div className="my-review-bottom">
                                <ul className="my-review-images">
                                    {review.images.map((src) => (
                                        <li key={src}><img src={src} alt="" /></li>
                                    ))}
                                </ul>

                                <div className="my-review-btns">
                                    <button type="button" onClick={() => navigate(`/store/${store.id}/review?edit=${review.id}`)}>수정</button>
                                    <button type="button" onClick={() => remove(review.id)}>삭제</button>
                                </div>
                            </div>
                        </li>
                    )
                })}
            </ul>
            )}
        </div>
    )
}

export default MyReview