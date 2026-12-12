import { Link } from "react-router-dom"
import { useEffect, useState } from "react"
import { categories, type Store } from "../data/Dummy"
import { fetchStores, shortArea } from "../api/stores"
import "../css/pages/Main.css"
import { StoreImage } from "../component/GoogleStore"
import LocationPopup from "../component/LocationPopup"
import StateView from "../component/StateView"
import { ask, notify } from "../component/Popups"
import { changeArea, locateArea, markLocationAsked, shouldAskLocation } from "../api/regions"

function Main() {

    // 이번 주 TOP 8 (지역 랭킹순) · 지역은 서버가 정해요 (로그인 회원의 기본 지역, 없으면 성내1동)
    const [stores, setStores] = useState<Store[]>([])
    const [areaName, setAreaName] = useState("")
    const [areaFull, setAreaFull] = useState("") // "대구 중구 성내1동" (팝업에 보여줘요)
    const [popup, setPopup] = useState(false)
    const [areaVersion, setAreaVersion] = useState(0) // 지역을 바꾸면 1씩 올려서 다시 불러와요
    const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading")
    const [retry, setRetry] = useState(0)

    useEffect(() => {
        setPhase("loading")
        fetchStores({ sort: "rank" })
            .then((result) => {
                setStores(result.stores)
                setAreaName(shortArea(result.region.name))
                setAreaFull(result.region.name ?? "")
                setPhase("ready")
            })
            .catch(() => setPhase("error"))
    }, [areaVersion, retry])

    // 처음 들어온 사람에게 위치 권한 묻기 (한 번만) → 허용하면 내 동네 TOP 8
    useEffect(() => {
        let alive = true
        shouldAskLocation().then(async (should) => {
            if (!should || !alive) return
            markLocationAsked()
            const ok = await ask({
                title: "내 주변 맛집을 볼까요?",
                message: "위치를 허용하면 지금 있는 동네의\n맛집 랭킹을 보여 드려요",
                ok: "위치 허용하기",
                cancel: "나중에",
            })
            if (!ok) return
            const area = await locateArea()
            if (area === "denied") return notify("위치 권한이 꺼져 있어요. 위치 변경에서 동네를 골라 주세요")
            if (!area) return notify("현재 위치를 찾지 못했어요")
            await changeArea(area)
            notify(`위치를 ${shortArea(area.name)}에 맞췄어요`)
            setAreaVersion((v) => v + 1)
        })
        return () => { alive = false }
    }, [])
    return(
        <>
           <section className="main-category">
                <div className="inner">
                    <div className="main-category-top">
                        <h2>카테고리</h2>

                        <button type="button" className="location-btn" onClick={() => setPopup(true)}>
                            <img src="/icon/map-pinIcon.png" alt="" />
                            <span className="location-name">{areaName}</span>
                            <span className="location-text">위치 변경하기</span>
                        </button>
                    </div>

                    <ul className="category-list">
                        {categories.map((category) => (
                            <li key={category.id}>
                                <Link to={`/list/${category.id}`}>
                                    <img src={category.image} alt="" />
                                    <span>{category.name}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/*top 8*/}
            <section className="main-top"> 
                <div className="inner">
                    <div className="main-top-title">
                        <Link to="/list/all"><h2>이번 주 {areaName} TOP 8</h2></Link>                        
                    </div>
 
                    {phase === "loading" && <StateView type="loading" />}
                    {phase === "error" && <StateView type="error" title="랭킹을 불러오지 못했어요" onRetry={() => setRetry((n) => n + 1)} />}
                    {phase === "ready" && stores.length === 0 && (
                        <StateView
                            type="empty"
                            title={`${areaName || "이 지역"}에는 아직 랭킹이 없어요`}
                            message="다른 지역을 골라 보세요"
                            action={{ label: "위치 변경하기", onClick: () => setPopup(true) }}
                        />
                    )}

                    {phase === "ready" && (
                    <ul className="store-list">
                        {stores.slice(0, 8).map((store, index) => (
                            <li key={store.id}>
                                <Link to={`/store/${store.id}`}>
                                    <div className="store-img">
                                        <StoreImage store={store} />
                                        <span className={`rank rank-${index + 1}`}>{index + 1}</span>
                                    </div>

                                    <strong className="store-name">{store.name}</strong>

                                    <p className="store-info">
                                        <img src="/icon/starIcon.png" alt="별점" />
                                        <b>{store.rating}</b>
                                        <span>리뷰 {store.reviewCount} · {store.categoryName}</span>
                                    </p>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    )}
                </div>
            </section>

            {/* 위치 변경 팝업 */}
            {popup && (
                <LocationPopup
                    current={areaFull}
                    onClose={() => setPopup(false)}
                    onChange={() => setAreaVersion((v) => v + 1)}
                />
            )}
        </>
    )
}

export default Main