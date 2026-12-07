import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import "../css/pages/StoreDetail.css"
import { statusText, storeDetail, stores } from "../data/Dummy"
import { getStars } from "../utils/getStars"

function StoreDetail() {

    // 주소에서 가게 id 꺼내기 (/store/halmae → "halmae")
    const { storeId } = useParams()

    // 가게 찾기 (못 찾으면 첫 번째 가게)
    const store = stores.find((item) => item.id === storeId) ?? stores[0]

    // 상세 정보 (지금은 할매국밥 하나)
    const detail = storeDetail

    // 메뉴 펼치기, 리뷰 전체 보기
    const [menuOpen, setMenuOpen] = useState(false)
    const [reviewOpen, setReviewOpen] = useState(false)

    // 리뷰는 처음에 2개만
    const reviews = reviewOpen ? detail.reviews : detail.reviews.slice(0, 2)

    return(
        <section className="detail">
            <div className="inner">

                {/* 사진 */}
                <div className="detail-photos">
                    <div className="detail-photo-main">
                        <img src={detail.photos[0]} alt={`${store.name} 외관`} />
                        <span className="detail-photo-count">1 / {detail.photoCount}</span>
                    </div>

                    <ul className="detail-photo-list">
                        {detail.photos.slice(1, 4).map((src) => (
                            <li key={src}><img src={src} alt="" /></li>
                        ))}
                        <li>
                            <button type="button" className="detail-photo-more">
                                <img src={detail.photos[4]} alt="" />
                                <span>+ 사진 더 보기</span>
                            </button>
                        </li>
                    </ul>
                </div>

                {/* 가게 이름 */}
                <div className="detail-head">
                    <p className="detail-meta">{store.categoryName} · {store.food} · {detail.ranking}</p>
                    <h2>{store.name}</h2>
                    <p className="detail-rating">
                        <img src="/icon/starIcon.png" alt="별점" />
                        <b>{store.rating}</b>
                        <span>· 리뷰 {store.reviewCount}</span>
                    </p>
                </div>

                {/* 오른쪽 카드 (모바일: 이름 아래) */}
                <aside className="detail-card">
                    <div className="detail-card-today">
                        <span className={`status status-${store.status}`}>{statusText[store.status]}</span>
                        <strong>오늘 {detail.hours}</strong>
                    </div>
                    <p className="detail-card-break">브레이크 {detail.breakTime} · 월요일 휴무</p>

                    <div className="detail-card-way">
                        <strong>길 찾기</strong>
                        <p>{detail.address}</p>
                        <a href="#" className="detail-kakao-btn">
                            <img src="/icon/kakaoMap-pin.png" alt="" />
                            카카오맵
                        </a>
                    </div>

                    <ul className="detail-actions">
                        <li>
                            <button type="button">
                                <img src="/icon/likeOffIcon.png" alt="" />
                                <span>찜 {detail.likeCount}</span>
                            </button>
                        </li>
                        <li>
                            <button type="button">
                                <img src="/icon/shareIcon.png" alt="" />
                                <span>공유</span>
                            </button>
                        </li>
                        <li>
                            <a href={`tel:${detail.phone}`}>
                                <img src="/icon/phoneIcon.png" alt="" />
                                <span>전화</span>
                            </a>
                        </li>
                    </ul>
                </aside>

                {/* 본문 */}
                <div className="detail-content">
                    {/* 탭 */}
                    <nav className="detail-tabs">
                        <a href="#detail-info" className="active">정보</a>
                        <a href="#detail-menu">메뉴</a>
                        <a href="#detail-review">리뷰 {store.reviewCount}개</a>
                        <button type="button">사진</button>
                    </nav>

                    {/* 정보 */}
                    <dl id="detail-info" className="detail-info">
                        <div><dt>영업시간</dt><dd>{detail.hours}</dd></div>
                        <div><dt>브레이크 타임</dt><dd>{detail.breakTime}</dd></div>
                        <div><dt>휴무일</dt><dd>{detail.holiday}</dd></div>
                        <div><dt>전화</dt><dd>{detail.phone}</dd></div>
                        <div><dt>주차</dt><dd>{detail.parking}</dd></div>
                        <div><dt>웨이팅</dt><dd>{detail.waiting}</dd></div>
                    </dl>

                    {/* 메뉴 */}
                    <div id="detail-menu" className="detail-menu">
                        <h3>메뉴</h3>

                        <ul className="detail-menu-list">
                            {detail.menus.map((menu) => (
                                <li key={menu.name}>
                                    <img src={menu.image} alt="" />
                                    <div className="detail-menu-name">
                                        <strong>{menu.name}</strong>
                                        <span>{menu.desc}</span>
                                    </div>
                                    <b>{menu.price}</b>
                                </li>
                            ))}
                        </ul>

                        {menuOpen && (
                            <ul className="detail-side-list">
                                {detail.sideMenus.map((menu) => (
                                    <li key={menu.name}>
                                        <span>{menu.name}</span>
                                        <span>{menu.price}</span>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <button type="button" className="detail-more-btn" onClick={() => setMenuOpen(!menuOpen)}>
                            {menuOpen
                                ? "접기 ▴"
                                : <>메뉴 전체보기 <span>({detail.menus.length + detail.sideMenus.length})</span> ▾</>}
                        </button>
                    </div>

                    {/* 리뷰 */}
                    <div id="detail-review" className="detail-review">
                        <div className="detail-review-top">
                            <h3>리뷰</h3>
                            <Link to={`/store/${store.id}/review`} className="detail-write-btn">리뷰 쓰기</Link>
                        </div>

                        {/* 별점 분포 */}
                        <div className="detail-score">
                            <div className="detail-score-avg">
                                <img src="/icon/starIcon.png" alt="" />
                                <strong>{store.rating}점</strong>
                            </div>

                            <ul className="detail-score-bars">
                                {detail.ratingCount.map((item) => (
                                    <li key={item.score}>
                                        <span>{item.score}점</span>
                                        <div className="detail-score-bar">
                                            <div style={{ width: `${(item.count / store.reviewCount) * 100}%` }}></div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* 정렬: 선택된 버튼에 active 클래스 */}
                        <ul className="detail-review-sort">
                            <li><button type="button" className="active">최신순</button></li>
                            <li><button type="button">높은 별점 순</button></li>
                            <li><button type="button">낮은 별점 순</button></li>
                        </ul>

                        {/* 리뷰 목록 */}
                        <ul className="detail-review-list">
                            {reviews.map((review) => (
                                <li key={review.id}>
                                    <div className="detail-review-user">
                                        <img src="/icon/profileIcon.png" alt="" />
                                        <strong>{review.nickname}</strong>
                                    </div>

                                    <div className="detail-review-rating">
                                        <div className="detail-review-stars" aria-label={`별점 ${review.rating}점`}>
                                            {getStars(review.rating).map((src, i) => (
                                                <img key={i} src={src} alt="" />
                                            ))}
                                        </div>
                                        <span>{review.date} 방문</span>
                                    </div>

                                    <p>{review.content}</p>
                                </li>
                            ))}
                        </ul>

                        {!reviewOpen && (
                            <button type="button" className="detail-more-btn" onClick={() => setReviewOpen(true)}>
                                리뷰 {store.reviewCount}개 전체 보기
                            </button>
                        )}
                    </div>
                </div>

                {/* 모바일 아래 버튼 */}
                <div className="detail-bottom">
                    <button type="button" className="detail-bottom-like" aria-label={`${store.name} 찜하기`}>
                        <img src="/icon/likeOffIcon.png" alt="" />
                    </button>
                    <a href="#" className="detail-kakao-btn">
                        <img src="/icon/kakaoMap-pin.png" alt="" />
                        카카오맵으로 길 찾기
                    </a>
                </div>
            </div>
        </section>
    )
}

export default StoreDetail