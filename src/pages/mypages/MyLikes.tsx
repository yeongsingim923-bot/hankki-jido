import { Link } from "react-router-dom"
import "../../css/pages/mypages/MyLikes.css"
import { statusText, stores } from "../../data/Dummy"

function MyLikes() {

    /* 찜한 가게만 */ 
    const likedStores = stores.filter((store) => store.liked)

    return(
        <div className="my-likes">
            <div className="my-likes-top">
                <h2>찜 목록</h2>

                <ul className="my-likes-filter">
                    <li><button type="button" className="active">전체</button></li>
                    <li><button type="button">영업 중</button></li>
                    <li><button type="button">영업 전</button></li>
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

                            <button type="button" className="my-likes-like" aria-label={`${store.name} 찜 해제`}>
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