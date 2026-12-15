import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { askLogin, withBase } from "../api/auth"
import "../css/pages/StoreDetail.css"
import { statusText, type Store } from "../data/Dummy"
import { getStars } from "../utils/getStars"
import { fetchStoreDetail, StoreNotFound, type StoreDetail as Detail } from "../api/storeDetail"
import StateView from "../component/StateView"
import { notify } from "../component/Popups"
import SharePopup from "../component/SharePopup"
import { fetchReviews, type StoreReview } from "../api/reviews"
import PhotoPopup, { type PopupPhoto } from "../component/PhotoPopup"
import { setFavorite } from "../api/favorites"
import { findKakaoPhone, kakaoMapLink } from "../utils/kakaoMap"
import { fetchGoogle, googleStatus, type GoogleInfo } from "../api/google"
import { PhotoCredit } from "../component/GoogleStore"

// 리뷰 정렬 버튼 (화면 글자 · 서버에 보내는 값)
const REVIEW_SORTS = [
    { label: "최신순", value: "latest" },
    { label: "높은 별점 순", value: "high" },
    { label: "낮은 별점 순", value: "low" },
]

function StoreDetail() {

    // 주소에서 가게 번호 꺼내기 (/store/3 → "3")
    const { storeId = "" } = useParams()
    const navigate = useNavigate()

    // 서버에서 받은 가게 · 상세 정보
    const [store, setStore] = useState<Store | null>(null)
    const [detail, setDetail] = useState<Detail | null>(null)
    const [failed, setFailed] = useState<"notFound" | "error" | null>(null)
    const [pos, setPos] = useState({ lat: 0, lng: 0 }) // 가게 좌표 (카카오맵 길찾기 링크용)

    // 전화번호: 관리자가 넣은 번호 → 없으면 카카오 장소 검색 (undefined = 찾는 중, "" = 없음) (12-14)
    const [phone, setPhone] = useState<string | undefined>(undefined)

    // 구글 사진 · 영업시간 (우리 사진 · 영업시간이 없을 때만, 저장하지 않고 열 때마다 받아요)
    //   undefined = 불러오는 중, null = 구글 정보 없음
    const [google, setGoogle] = useState<GoogleInfo | null | undefined>(undefined)
    const [own, setOwn] = useState({ photos: true, hours: true })

    // 리뷰 (정렬이 바뀌면 다시 불러오기)
    const [reviewSort, setReviewSort] = useState("latest")
    const [reviewList, setReviewList] = useState<StoreReview[]>([])

    // 사진 팝업 (null이면 닫힘): 어떤 사진들을 몇 번째부터
    const [viewer, setViewer] = useState<{ photos: PopupPhoto[]; start: number; heading?: string } | null>(null)
    const [sharing, setSharing] = useState(false)

    // 리뷰 전체 보기
    const [reviewOpen, setReviewOpen] = useState(false)

    function loadStore() {
        setFailed(null)
        fetchStoreDetail(storeId)
            .then((result) => {
                setStore(result.store)
                setDetail(result.detail)
                setPos({ lat: result.lat, lng: result.lng })
                if (result.detail.phone) setPhone(result.detail.phone)
                else findKakaoPhone(result.store.name, result.lat, result.lng).then(setPhone).catch(() => setPhone(""))
                setOwn({ photos: result.hasOwnPhotos, hours: result.hasOwnHours })
                if (result.hasOwnPhotos && result.hasOwnHours) setGoogle(null)
                else fetchGoogle(storeId, result.hasOwnPhotos ? 0 : 5, 800).then(setGoogle)
            })
            .catch((error) => setFailed(error instanceof StoreNotFound ? "notFound" : "error"))
    }

    useEffect(() => {
        // 다른 가게로 넘어가면 예전 가게가 잠깐 보이지 않게 비워요
        setStore(null)
        setDetail(null)
        setGoogle(undefined)
        setPhone(undefined)
        loadStore()
    }, [storeId])

    useEffect(() => {
        fetchReviews(storeId, reviewSort)
            .then(setReviewList)
            .catch(() => setReviewList([]))
    }, [storeId, reviewSort])

    // 찜 버튼: 저장한 뒤 가게 정보를 다시 불러와 찜 수까지 맞춰요
    async function toggleLike() {
        if (!store) return
        const result = await setFavorite(store.id, !store.liked)
        if (result === "ok") loadStore()
        else if (result === "login") askLogin(navigate)
        else notify("찜하지 못했어요")
    }

    // 전화 버튼: 휴대폰(터치 화면)은 바로 전화 걸기, PC는 번호를 복사해요 (12-14)
    const isPhone = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches
    async function callStore(e: React.MouseEvent) {
        if (phone && isPhone) return // a 태그의 tel: 링크가 전화 앱을 열어요
        e.preventDefault()
        if (phone === undefined) return notify("전화번호를 찾고 있어요")
        if (!phone) return notify("전화번호 정보가 없어요")
        const copied = await navigator.clipboard?.writeText(phone).then(() => true, () => false)
        notify(copied ? `전화번호를 복사했어요 (${phone})` : `전화번호: ${phone}`)
    }

    // 공유 버튼: 공유 팝업 (주소 복사 · 다른 앱으로 공유)
    function share() {
        setSharing(true)
    }

    if (failed === "notFound") {
        return <StateView type="empty" title="가게를 찾을 수 없어요" message="주소가 바뀌었거나 없어진 가게예요" action={{ label: "홈으로", to: "/" }} />
    }
    if (failed === "error") return <StateView type="error" title="가게 정보를 불러오지 못했어요" onRetry={loadStore} />
    if (!store || !detail) return <StateView type="loading" />

    // 리뷰는 처음에 2개만
    const reviews = reviewOpen ? reviewList : reviewList.slice(0, 2)

    // 사진: 우리 사진 → 구글 사진 → 카테고리 그림
    const googlePhotos = !own.photos && google ? google.photos : []
    const photos = googlePhotos.length ? googlePhotos.map((photo) => photo.url) : detail.photos
    const photoCount = googlePhotos.length || detail.photoCount || 1
    const credit = (index: number) => googlePhotos[index] && <PhotoCredit photo={googlePhotos[index]} link />
    // 팝업으로 볼 사진 (카테고리 그림뿐이면 팝업을 열지 않아요)
    const realPhotos: PopupPhoto[] = googlePhotos.length
        ? googlePhotos.map((photo) => ({ url: photo.url, google: photo }))
        : detail.photoCount ? detail.photos.map((url) => ({ url })) : []
    const openPhotos = (start: number) => realPhotos.length && setViewer({ photos: realPhotos, start: Math.min(start, realPhotos.length - 1) })

    // 영업시간 · 상태: 우리 영업시간 → 구글 영업시간 → "정보 없음"
    const googleHours = !own.hours && google ? google.hours : null
    const loadingHours = !own.hours && google === undefined
    const hours = googleHours?.today ?? (loadingHours ? "확인 중" : detail.hours)
    const breakTime = googleHours?.breakTime ?? (loadingHours ? "확인 중" : detail.breakTime)
    const holiday = googleHours?.holiday ?? (loadingHours ? "확인 중" : detail.holiday)
    const status = store.status !== "checking" ? store.status : google === undefined ? "checking" : googleStatus(google)
    return(
        <section className="detail">
            <div className="inner">

                {/* 사진 */}
                <div className="detail-photos">
                    <div className="detail-photo-main">
                        <button type="button" className="detail-photo-btn" onClick={() => openPhotos(0)} disabled={!realPhotos.length} aria-label="사진 크게 보기">
                            <img src={photos[0]} alt={`${store.name} 외관`} />
                        </button>
                        {credit(0)}
                        <span className="detail-photo-count">1 / {photoCount}</span>
                    </div>

                    <ul className="detail-photo-list">
                        {photos.slice(1, 4).map((src, i) => (
                            <li key={src}>
                                <button type="button" className="detail-photo-btn" onClick={() => openPhotos(i + 1)} aria-label={`사진 ${i + 2} 크게 보기`}>
                                    <img src={src} alt="" />
                                </button>
                                {credit(i + 1)}
                            </li>
                        ))}
                        <li>
                            <button type="button" className="detail-photo-more" onClick={() => openPhotos(4)} disabled={!realPhotos.length}>
                                <img src={photos[4]} alt="" />
                                {credit(4)}
                                <span>+ 사진 더 보기</span>
                            </button>
                        </li>
                    </ul>
                </div>

                {/* 가게 이름 */}
                <div className="detail-head">
                    <p className="detail-meta">{store.categoryName} · {store.food}{detail.ranking && ` · ${detail.ranking}`}</p>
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
                        <span className={`status status-${status}`}>{statusText[status]}</span>
                        <strong>오늘 {hours}</strong>
                    </div>
                    <p className="detail-card-break">브레이크 {breakTime} · {holiday}</p>

                    <div className="detail-card-way">
                        <strong>길 찾기</strong>
                        <p>{detail.address}</p>
                        <a href={kakaoMapLink(store.name, pos.lat, pos.lng)} className="detail-kakao-btn" target="_blank" rel="noopener noreferrer">
                            <img src="/icon/kakaoMap-pin.png" alt="" />
                            카카오맵
                        </a>
                    </div>

                    <ul className="detail-actions">
                        <li>
                            <button type="button" onClick={toggleLike}>
                                <img src={store.liked ? "/icon/likeOnIcon.png" : "/icon/likeOffIcon.png"} alt="" />
                                <span>찜 {detail.likeCount}</span>
                            </button>
                        </li>
                        <li>
                            <button type="button" onClick={share}>
                                <img src="/icon/shareIcon.png" alt="" />
                                <span>공유</span>
                            </button>
                        </li>
                        <li>
                            <a
                                href={phone ? `tel:${phone.replace(/[^0-9+]/g, "")}` : undefined}
                                role="button"
                                className={phone ? "" : "is-empty"}
                                aria-label={phone ? `전화 걸기 ${phone}` : "전화번호 정보 없음"}
                                onClick={callStore}
                            >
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
                        <button type="button" onClick={() => openPhotos(0)} disabled={!realPhotos.length}>사진</button>
                    </nav>

                    {/* 정보 */}
                    <dl id="detail-info" className="detail-info">
                        <div><dt>영업시간</dt><dd>{hours}</dd></div>
                        <div><dt>브레이크 타임</dt><dd>{breakTime}</dd></div>
                        <div><dt>휴무일</dt><dd>{holiday}</dd></div>
                        <div><dt>전화</dt><dd>{phone === undefined ? "확인 중" : phone ? <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`}>{phone}</a> : "정보 없음"}</dd></div>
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

                        {/* 메뉴 전체보기 버튼은 뺌 (12-14): 상권정보 API에 메뉴가 없어 대부분 빈칸. 관리자가 넣은 메뉴만 바로 보여요 */}
                        {detail.sideMenus.length > 0 && (
                            <ul className="detail-side-list">
                                {detail.sideMenus.map((menu) => (
                                    <li key={menu.name}>
                                        <span>{menu.name}</span>
                                        <span>{menu.price}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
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
                                            {/* 리뷰가 없으면 0 ÷ 0이 되어 막대가 꽉 차 보여서 0%로 */}
                                            <div style={{ width: `${store.reviewCount ? (item.count / store.reviewCount) * 100 : 0}%` }}></div>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* 정렬: 선택된 버튼에 active 클래스 */}
                        <ul className="detail-review-sort">
                            {REVIEW_SORTS.map((item) => (
                                <li key={item.value}>
                                    <button
                                        type="button"
                                        className={reviewSort === item.value ? "active" : ""}
                                        onClick={() => setReviewSort(item.value)}
                                    >
                                        {item.label}
                                    </button>
                                </li>
                            ))}
                        </ul>

                        {/* 리뷰 목록 */}
                        <ul className="detail-review-list">
                            {reviews.map((review) => (
                                <li key={review.id}>
                                    <div className="detail-review-user">
                                        <img src={review.profile} alt="" />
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

                                    {/* 리뷰 사진 (누르면 사진 팝업) */}
                                    {review.images.length > 0 && (
                                        <ul className="detail-review-photos">
                                            {review.images.map((src, i) => (
                                                <li key={src}>
                                                    <button
                                                        type="button"
                                                        aria-label={`${review.nickname}님 리뷰 사진 ${i + 1} 크게 보기`}
                                                        onClick={() => setViewer({ photos: review.images.map((url) => ({ url })), start: i, heading: "리뷰 사진" })}
                                                    >
                                                        <img src={src} alt="" />
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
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

                {/* 공유 팝업 */}
                {sharing && (
                    <SharePopup
                        name={store.name}
                        image={photos[0]}
                        rating={store.rating}
                        info={[store.categoryName, store.food, detail.address].filter(Boolean).join(" · ")}
                        url={window.location.origin + withBase(`/store/${store.id}`)}
                        onClose={() => setSharing(false)}
                    />
                )}

                {/* 사진 팝업 */}
                {viewer && <PhotoPopup photos={viewer.photos} start={viewer.start} title={store.name} heading={viewer.heading} onClose={() => setViewer(null)} />}

                {/* 모바일 아래 버튼 */}
                <div className="detail-bottom">
                    <button type="button" className="detail-bottom-like" aria-label={`${store.name} 찜하기`} onClick={toggleLike}>
                        <img src={store.liked ? "/icon/likeOnIcon.png" : "/icon/likeOffIcon.png"} alt="" />
                    </button>
                    <a href={kakaoMapLink(store.name, pos.lat, pos.lng)} target="_blank" rel="noreferrer" className="detail-kakao-btn">
                        <img src="/icon/kakaoMap-pin.png" alt="" />
                        카카오맵으로 길 찾기
                    </a>
                </div>
            </div>
        </section>
    )
}

export default StoreDetail