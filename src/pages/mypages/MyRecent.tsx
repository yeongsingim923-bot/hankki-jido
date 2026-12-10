import { Link } from "react-router-dom"
import "../../css/pages/mypages/MyLikes.css"                       
import "../../css/pages/mypages/MyRecent.css"                      
import { recentIds, statusText, stores, type Store } from "../../data/Dummy"

function MyRecent() {

    // 최근 본 순서대로 가게 찾기
    const recentStores = recentIds
        .map((id) => stores.find((store) => store.id === id))
        .filter((store): store is Store => store !== undefined)

    return(
        <div className="my-likes">
            <div className="my-likes-top">
                <h2>최근 본 가게</h2>                               

                {/* 정렬: 선택된 버튼에 active 클래스 */}
                <ul className="my-likes-filter">
                    <li><button type="button" className="active">최신순</button></li>
                    <li><button type="button">오래된 순</button></li>
                </ul>
            </div>

            <ul className="my-likes-list">
                {recentStores.map((store) => (
                    <li key={store.id} className="my-recent-item">
                        {/* 사진 + X 버튼 */}
                        <div className="my-recent-img">
                            <Link to={`/store/${store.id}`}>
                                <img src={store.image} alt="" className="my-likes-img" />
                            </Link>

                            <button type="button" className="my-recent-remove" aria-label={`${store.name} 최근 본 목록에서 삭제`}>
                                X
                            </button>
                        </div>

                        <Link to={`/store/${store.id}`}>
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

                        <div className="my-likes-btns">
                            <button type="button" className="my-likes-direction">
                                <img src="/icon/directionIcon.png" alt="" />
                                길 찾기
                            </button>

                            {/* 찜한 가게만 빨간 하트 */}
                            <button type="button" className="my-likes-like" aria-label={`${store.name} 찜하기`}>
                                <img src={store.liked ? "/icon/likeOnIcon.png" : "/icon/likeOffIcon.png"} alt="" />
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    )
}

export default MyRecent