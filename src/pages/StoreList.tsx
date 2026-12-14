import { Link, NavLink, useNavigate, useParams } from "react-router-dom"
import { askLogin } from "../api/auth"
import "../css/pages/StoreList.css"
import { categories, type Store } from "../data/Dummy"
import { StoreImage, StoreStatusBadge } from "../component/GoogleStore"
import { useEffect, useRef, useState } from "react"
import { fetchStores, shortArea } from "../api/stores"
import { getMyPosition } from "../api/regions"
import { distanceText } from "../api/search"
import { setFavorite } from "../api/favorites"
import LocationPopup from "../component/LocationPopup"
import StateView from "../component/StateView"
import { notify } from "../component/Popups"


// 지역: 위치 변경 팝업에서 고른 지역 (처음엔 로그인 회원의 기본 지역, 없으면 성내1동)
// 거리순 기준: 내 위치(위치 권한, 12-14) → 카드에 "350m"처럼 거리. 권한이 없으면 지역 가운데 기준, 거리 표시 없음

// 정렬 버튼 (화면 글자 · 서버에 보내는 값)
const SORTS = [
    { label: "랭킹순", value: "rank" },
    { label: "거리순", value: "distance" },
    { label: "평점순", value: "rating" },
]

function StoreList() {
    const { category = "all" } = useParams()
    const navigate = useNavigate()

    const current = categories.find((item) => item.id === category)
    const title = current ? current.name : "전체"

    const [sort, setSort] = useState("rank")
    const [list, setList] = useState<Store[]>([])
    const [distances, setDistances] = useState<Record<string, number>>({}) // 가게 번호 → 내 위치에서 거리(m)
    const noPositionTold = useRef(false) // "위치 권한" 안내는 한 번만
    const [total, setTotal] = useState(0)
    const [areaName, setAreaName] = useState("")
    const [areaFull, setAreaFull] = useState("") // "대구 중구 성내1동" (팝업에 보여줘요)
    const [popup, setPopup] = useState(false)
    const [areaVersion, setAreaVersion] = useState(0) // 지역을 바꾸면 1씩 올려서 다시 불러와요

    
    // 무한 스크롤: 지금까지 불러온 페이지(20개씩), 불러오는 중인지, 목록 맨 아래 표시
    const [page, setPage] = useState(1)
    const [loading, setLoading] = useState(false)
    const [failed, setFailed] = useState(false) // 마지막 요청이 실패했는지 (1페이지면 오류 화면, 아니면 맨 아래 "다시 시도")
    const [firstLoaded, setFirstLoaded] = useState(false) // 1페이지를 받았는지
    const bottomRef = useRef<HTMLDivElement>(null)
    const requestId = useRef(0) // 카테고리 · 정렬이 바뀌면 예전 요청 결과는 버리기 위한 번호

    // page번째 20개 불러오기 (1페이지면 새로, 2페이지부터는 아래에 이어 붙이기)
    function load(nextPage: number) {
        const id = ++requestId.current
        const params: Record<string, string> = { sort, page: String(nextPage) }
        if (current) params.category = current.name // 서버에는 "한식"처럼 한글로 보내요
        setLoading(true)
        setFailed(false)
        if (nextPage === 1) setFirstLoaded(false)
        // 거리순이면 내 위치를 먼저 받아요 (처음 한 번은 브라우저가 위치 권한을 물어요)
        const position = sort === "distance" ? getMyPosition() : Promise.resolve(null)
        position
            .then((pos) => {
                if (sort === "distance" && !pos && !noPositionTold.current) {
                    noPositionTold.current = true
                    notify("위치 권한을 허용하면 내 위치에서 얼마나 먼지 보여요 (지금은 지역 가운데 기준)")
                }
                return fetchStores(params, pos)
            })
            .then((result) => {
                if (id !== requestId.current) return
                setList((prev) => (nextPage === 1 ? result.stores : [...prev, ...result.stores]))
                setDistances((prev) => (nextPage === 1 ? result.distances : { ...prev, ...result.distances }))
                setTotal(result.total)
                setAreaName(shortArea(result.region.name))
                setAreaFull(result.region.name ?? "")
                setPage(nextPage)
                setFirstLoaded(true)
            })
            .catch(() => {
                if (id !== requestId.current) return
                if (nextPage === 1) {
                    setList([])
                    setTotal(0)
                }
                setFailed(true)
            })
            .finally(() => {
                if (id === requestId.current) setLoading(false)
            })
    }

    // 카테고리나 정렬이 바뀌면 1페이지부터 다시
    useEffect(() => {
        load(1)
    }, [category, sort, areaVersion])

    // 목록 맨 아래가 화면에 보이면 다음 20개
    const hasMore = list.length < total
    useEffect(() => {
        const target = bottomRef.current
        if (!target || !hasMore || loading || failed) return
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) load(page + 1)
        })
        observer.observe(target)
        return () => observer.disconnect()
    }, [hasMore, loading, page])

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
            if (result === "login") askLogin(navigate)
            else notify("찜하지 못했어요")
        }
    }
    return(
        <section className="list-page">
            <div className="inner">

                {/* 제목 */}
                <div className="list-title">
                    <div className="list-title-text">
                        <h2>{areaName} · {title} 랭킹</h2>
                        <p>인증 리뷰 평점 × 리뷰 수 × 최근 3개월 방문 기준 · 매주 월요일 업데이트</p>
                    </div>

                    {/* 위치 변경 */}
                    <button type="button" className="location-btn" onClick={() => setPopup(true)}>
                        <img src="/icon/map-pinIcon.png" alt="" />
                        <span className="location-name">{areaName}</span>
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

                {/* 불러오는 중 · 오류 · 결과 없음 */}
                {!firstLoaded && loading && <StateView type="loading" />}
                {!firstLoaded && failed && <StateView type="error" title="가게를 불러오지 못했어요" onRetry={() => load(1)} />}
                {firstLoaded && list.length === 0 && (
                    <StateView
                        type="empty"
                        title={`${areaName || "이 지역"}에 ${current ? `${title} ` : ""}가게가 없어요`}
                        message="다른 지역이나 카테고리를 골라 보세요"
                        action={{ label: "위치 변경하기", onClick: () => setPopup(true) }}
                    />
                )}

                {/* 가게 목록 */}
                <ol className="list-store">
                    {list.map((store, index) => (
                        <li key={store.id}>
                            {/* 랭킹순이 아닐 땐 rank-숫자 클래스 빼기 (번호 색 검정) */}
                            <span className={sort === "rank" ? `list-rank rank-${index + 1}` : "list-rank"}>{index + 1}</span>

                            {/* 가게 */}
                            <Link to={`/store/${store.id}`} className="list-store-link">
                                <StoreImage store={store} className="list-store-img" />

                                <div className="list-store-info">
                                    <div className="list-store-name">
                                        <strong>{store.name}</strong>
                                        <StoreStatusBadge store={store} />
                                    </div>

                                    <p className="list-store-rating">
                                        <img src="/icon/starIcon.png" alt="별점" />
                                        <b>{store.rating}</b>
                                        <span>리뷰 {store.reviewCount} · {store.food}</span>
                                        {distances[store.id] != null && (
                                            <span className="list-store-distance">{distanceText(distances[store.id])}</span>
                                        )}
                                    </p>

                                    {/* 대표 리뷰: 리뷰가 없으면 빈 따옴표가 보이지 않게 빼요 (12-14) */}
                                    {store.review && <p className="list-store-review">“{store.review}”</p>}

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
                {/* 무한 스크롤: 이 칸이 화면에 보이면 다음 20개를 불러와요 */}
                <div ref={bottomRef} />
                {firstLoaded && loading && <StateView type="loading" message="더 불러오는 중이에요" small />}
                {firstLoaded && failed && <StateView type="error" title="더 불러오지 못했어요" onRetry={() => load(page + 1)} small />}

                {/* 위치 변경 팝업 */}
                {popup && (
                    <LocationPopup
                        current={areaFull}
                        onClose={() => setPopup(false)}
                        onChange={() => setAreaVersion((v) => v + 1)}
                    />
                )}
            </div>
        </section>
    )
}

export default StoreList

