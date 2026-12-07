
import { Link } from "react-router-dom"
import "../../css/pages/mypages/MyReview.css"
import { myReviews, stores } from "../../data/Dummy"

// 별점 숫자 → 별 이미지 5개
function getStars(rating: number) {
    return [1, 2, 3, 4, 5].map((n) => {
        if (rating >= n) return "/icon/starIcon.png"
        if (rating >= n - 0.5) return "/icon/starHalfIcon.png"
        return "/icon/starEmptyIcon.png"
    })
}

function MyReview() {

    return(
        <div className="my-review">
            {/* 제목 + 정렬 */}
            <div className="my-review-top">
                <h2>내 리뷰</h2>

                {/* 정렬: 선택된 버튼에 active 클래스 */}
                <ul className="my-review-sort">
                    <li><button type="button" className="active">최신순</button></li>
                    <li><button type="button">오래된 순</button></li>
                </ul>
            </div>

            {/* 리뷰 목록 */}
            <ul className="my-review-list">
                {myReviews.map((review) => {
                    // 이 리뷰의 가게 찾기
                    const store = stores.find((item) => item.id === review.storeId)
                    if (!store) return null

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
                                    <button type="button">수정</button>
                                    <button type="button">삭제</button>
                                </div>
                            </div>
                        </li>
                    )
                })}
            </ul>
        </div>
    )
}

export default MyReview