import "../css/pages/Search.css"
import { useEffect, useRef, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { distanceText, fetchRelated, searchStores, type SearchItem, type SearchSort } from "../api/search"
import { shortArea } from "../api/stores"
import { StoreImage, StoreStatusBadge } from "../component/GoogleStore"
import StateView from "../component/StateView"
import LocationPopup from "../component/LocationPopup"
import { getMyPosition } from "../api/regions"
import { notify } from "../component/Popups"

// 거리 순: 내 위치(위치 권한)를 받아 결과마다 "350m"처럼 거리 (12-14). 권한이 없으면 지역 가운데 기준
const positionFor = (sort: SearchSort) => (sort === "distance" ? getMyPosition() : Promise.resolve(null))

// 검색 결과 (B가 만든 임시 화면 → A의 피그마와 맞추기)
//   /search?q=국밥
//   지금 고른 지역 안에서 가게 이름 · 세부 업종 · 메뉴 · 주소로 찾아요 (가게 정보를 지역별로 받아와서)
//   연관 검색어(누르면 그 말로 검색) · 정렬 · "검색 결과 더 보기"로 20개씩
const SORTS: { label: string; value: SearchSort }[] = [
    { label: "정확도 순", value: "accuracy" },
    { label: "거리 순", value: "distance" },
    { label: "평점 순", value: "rating" },
]

function Search() {
    const [params] = useSearchParams()
    const q = (params.get("q") ?? "").trim()
    const navigate = useNavigate()

    const [sort, setSort] = useState<SearchSort>("accuracy")
    const [items, setItems] = useState<SearchItem[]>([])
    const [total, setTotal] = useState(0)
    const [page, setPage] = useState(1)
    const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading")
    const [more, setMore] = useState<"idle" | "loading" | "error">("idle")
    const [related, setRelated] = useState<string[]>([])
    const [areaName, setAreaName] = useState("")
    const [areaFull, setAreaFull] = useState("")
    const [popup, setPopup] = useState(false)
    const [areaVersion, setAreaVersion] = useState(0)
    const requestId = useRef(0)
    const lastQ = useRef("") // 같은 검색어로 정렬만 바꾼 건지 (검색 기록을 한 번만 남기려고)
    const noPositionTold = useRef(false) // "위치 권한" 안내는 한 번만

    // 1페이지 다시 (검색어 · 정렬 · 지역이 바뀌면)
    function loadFirst() {
        if (!q) return
        const id = ++requestId.current
        const log = lastQ.current !== q
        lastQ.current = q
        setPhase("loading")
        setMore("idle")
        positionFor(sort)
            .then((pos) => {
                if (sort === "distance" && !pos && !noPositionTold.current) {
                    noPositionTold.current = true
                    notify("위치 권한을 허용하면 내 위치에서 얼마나 먼지 보여요 (지금은 지역 가운데 기준)")
                }
                return searchStores(q, sort, 1, log, pos)
            })
            .then((result) => {
                if (id !== requestId.current) return
                setItems(result.items)
                setTotal(result.total)
                setPage(1)
                setAreaName(shortArea(result.region.name))
                setAreaFull(result.region.name ?? "")
                setPhase("ready")
            })
            .catch(() => id === requestId.current && setPhase("error"))
    }

    useEffect(loadFirst, [q, sort, areaVersion])

    // 연관 검색어는 검색어 · 지역이 바뀔 때만
    useEffect(() => {
        setRelated([])
        if (q) fetchRelated(q).then(setRelated)
    }, [q, areaVersion])

    function loadMore() {
        const id = requestId.current
        setMore("loading")
        positionFor(sort)
            .then((pos) => searchStores(q, sort, page + 1, false, pos))
            .then((result) => {
                if (id !== requestId.current) return
                setItems((prev) => [...prev, ...result.items])
                setTotal(result.total)
                setPage(page + 1)
                setMore("idle")
            })
            .catch(() => id === requestId.current && setMore("error"))
    }

    const go = (word: string) => navigate(`/search?q=${encodeURIComponent(word)}`)

    if (!q) {
        return (
            <section className="search-page">
                <div className="inner">
                    <StateView type="empty" title="검색어를 입력해 주세요" message="가게 이름, 메뉴, 지역으로 찾을 수 있어요" />
                </div>
            </section>
        )
    }

    return (
        <section className="search-page">
            <div className="inner">
                {/* 제목 · 지역 */}
                <div className="search-title">
                    <h2>
                        <em>‘{q}’</em> 검색 결과 {phase === "ready" && <b>{total}개</b>}
                    </h2>
                    <button type="button" className="search-area" onClick={() => setPopup(true)}>
                        <img src="/icon/map-pinIcon.png" alt="" />
                        <span>{areaName || "지역"}</span>
                        <small>에서 찾았어요 · 바꾸기</small>
                    </button>
                </div>

                {/* 연관 검색어 */}
                {related.length > 0 && (
                    <div className="search-related">
                        <span>연관 검색어</span>
                        <ul>
                            {related.map((word) => (
                                <li key={word}>
                                    <button type="button" onClick={() => go(word)}>{word}</button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {/* 개수 · 정렬 */}
                <div className="search-bar">
                    <p>전체 <b>{phase === "ready" ? total : "-"}</b>개</p>
                    <ul className="search-sort">
                        {SORTS.map((item) => (
                            <li key={item.value}>
                                <button
                                    type="button"
                                    className={sort === item.value ? "active" : ""}
                                    aria-pressed={sort === item.value}
                                    onClick={() => setSort(item.value)}
                                >
                                    {item.label}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>

                {phase === "loading" && <StateView type="loading" message="찾는 중이에요" />}
                {phase === "error" && <StateView type="error" title="검색하지 못했어요" onRetry={loadFirst} />}
                {phase === "ready" && items.length === 0 && (
                    <StateView
                        type="empty"
                        title={`${areaName || "이 지역"}에서 ‘${q}’ 가게를 찾지 못했어요`}
                        message="검색어를 바꾸거나 다른 지역을 골라 보세요"
                        action={{ label: "위치 변경하기", onClick: () => setPopup(true) }}
                    />
                )}

                {/* 결과 */}
                {phase === "ready" && items.length > 0 && (
                    <ul className="search-list">
                        {items.map(({ store, address, distance }) => (
                            <li key={store.id}>
                                <Link to={`/store/${store.id}`}>
                                    <StoreImage store={store} className="search-img" />
                                    <div className="search-info">
                                        <div className="search-name">
                                            <strong>{store.name}</strong>
                                            <StoreStatusBadge store={store} />
                                        </div>
                                        <p className="search-rating">
                                            <img src="/icon/starIcon.png" alt="별점" />
                                            <b>{store.rating}</b>
                                            <span>리뷰 {store.reviewCount} · {store.food}</span>
                                            {distance != null && <span className="search-distance">{distanceText(distance)}</span>}
                                        </p>
                                        {store.review && <p className="search-review">“{store.review}”</p>}
                                        <p className="search-address">{address}</p>
                                    </div>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}

                {/* 더 보기 */}
                {phase === "ready" && items.length < total && (
                    more === "error" ? (
                        <StateView type="error" title="더 불러오지 못했어요" onRetry={loadMore} small />
                    ) : (
                        <button type="button" className="search-more" disabled={more === "loading"} onClick={loadMore}>
                            {more === "loading" ? "불러오는 중…" : "검색 결과 더 보기"}
                        </button>
                    )
                )}

                {popup && (
                    <LocationPopup current={areaFull} onClose={() => setPopup(false)} onChange={() => setAreaVersion((v) => v + 1)} />
                )}
            </div>
        </section>
    )
}

// 검색어가 바뀌면 화면을 새로 (정렬 · 더 보기가 처음 상태로)
function SearchPage() {
    const [params] = useSearchParams()
    return <Search key={params.get("q") ?? ""} />
}

export default SearchPage
