import { useEffect, useState } from "react"
import "../css/component/LocationPopup.css"
import {
    areaNear,
    changeArea,
    clearRecentAreas,
    fetchRecentAreas,
    removeRecentArea,
    searchAreas,
    type Area,
    type RecentArea,
} from "../api/regions"

// 위치 변경 팝업 (피그마 11.23 위치변경 · 11.30 반응형 위치 변경)
//   PC: 가운데 흰 상자 686 · 모바일: 아래에서 올라오는 창
//   동 이름 검색 · 현재 위치로 설정 · 최근 설정한 위치 → 목록에서 고르고 "이 위치로 설정하기"
//   지역 단위는 행정동 (예: 대구 중구 성내1동). 바꾸면 메인 TOP 8 · 목록 랭킹이 그 지역으로 바뀌어요
type Props = {
    current: string // 지금 지역 이름
    onClose: () => void
    onChange: (area: Area) => void
}

function LocationPopup({ current, onClose, onChange }: Props) {

    const [query, setQuery] = useState("")
    const [results, setResults] = useState<Area[] | null>(null) // null = 아직 검색 안 함
    const [recent, setRecent] = useState<RecentArea[]>([])
    const [local, setLocal] = useState(true) // 최근 위치를 브라우저에 저장하는지 (비로그인)
    const [message, setMessage] = useState("")
    const [denied, setDenied] = useState(false) // 위치 권한이 꺼져 있음
    const [busy, setBusy] = useState(false)
    const [selected, setSelected] = useState<Area | null>(null) // 목록에서 고른 지역 (설정하기 전)

    function loadRecent() {
        fetchRecentAreas().then((result) => {
            setRecent(result.items)
            setLocal(result.local)
        })
    }
    useEffect(loadRecent, [])

    // Esc 키로 닫기
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose()
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [onClose])

    // 입력하면 잠깐 기다렸다가 찾기
    useEffect(() => {
        const word = query.trim()
        if (!word) {
            setResults(null)
            return
        }
        const timer = setTimeout(() => {
            searchAreas(word)
                .then(setResults)
                .catch(() => setResults([]))
        }, 250)
        return () => clearTimeout(timer)
    }, [query])

    async function pick(area: Area) {
        setBusy(true)
        await changeArea(area)
        setBusy(false)
        onChange(area)
        onClose()
    }

    // 현재 위치: 브라우저 위치 권한 → 그 자리의 동
    function useMyLocation() {
        if (!navigator.geolocation) {
            setMessage("이 브라우저에서는 현재 위치를 쓸 수 없어요")
            return
        }
        setDenied(false)
        setMessage("현재 위치를 찾는 중이에요")
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                try {
                    const area = await areaNear(position.coords.latitude, position.coords.longitude)
                    setMessage("")
                    await pick(area)
                } catch {
                    setMessage("이 위치의 동을 찾지 못했어요")
                }
            },
            (error) => {
                setMessage(error.code === error.PERMISSION_DENIED ? "" : "현재 위치를 찾지 못했어요")
                setDenied(error.code === error.PERMISSION_DENIED)
            },
            { timeout: 10000 }
        )
    }

    // 목록 한 줄: 핀 · 동 이름 · (지금 지역이면 "현재") · 아래에 전체 주소
    function row(area: Area, removable?: RecentArea) {
        const isCurrent = area.name === current
        const isSelected = selected?.code === area.code
        return (
            <li key={area.code} className={isSelected ? "is-selected" : ""}>
                <button type="button" className="location-item" onClick={() => setSelected(area)} aria-pressed={isSelected} disabled={busy}>
                    <svg className={isCurrent || isSelected ? "location-pin is-on" : "location-pin"} viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 2a8 8 0 0 0-8 8c0 5.4 7 11.5 7.3 11.8a1 1 0 0 0 1.4 0C13 21.5 20 15.4 20 10a8 8 0 0 0-8-8Zm0 17.6C10.1 17.8 6 13.6 6 10a6 6 0 1 1 12 0c0 3.6-4.1 7.8-6 9.6ZM12 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0 6a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
                    </svg>
                    <span className="location-item-text">
                        <b>
                            {area.name.split(" ").pop()}
                            {isCurrent && <em>현재</em>}
                        </b>
                        <small>{area.name}</small>
                    </span>
                </button>
                {removable && (
                    <button type="button" className="location-remove" aria-label={`${area.name} 삭제`} onClick={() => remove(removable)}>x</button>
                )}
            </li>
        )
    }

    async function remove(item: RecentArea) {
        await removeRecentArea(item, local)
        loadRecent()
    }

    async function clearAll() {
        await clearRecentAreas(local)
        loadRecent()
    }

    return (
        <div className="location-dim" onClick={onClose}>
            <div className="location-popup" role="dialog" aria-modal="true" aria-labelledby="location-title" onClick={(e) => e.stopPropagation()}>
                <span className="location-bar" aria-hidden="true" />
                <div className="location-top">
                    <h2 id="location-title">위치 변경</h2>
                    <button type="button" className="location-close" onClick={onClose} aria-label="닫기">X</button>
                </div>

                <label className="location-search">
                    <img src="/icon/searchIcon.png" alt="" />
                    <input
                        type="search"
                        placeholder="동 이름, 지역명으로 검색 (예: 성내1동, 수성구)"
                        aria-label="동 이름으로 검색"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        autoFocus
                    />
                </label>

                <button type="button" className="location-here" onClick={useMyLocation} disabled={busy}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M23 11h-2.06A9 9 0 0 0 13 3.06V1a1 1 0 0 0-2 0v2.06A9 9 0 0 0 3.06 11H1a1 1 0 0 0 0 2h2.06A9 9 0 0 0 11 20.94V23a1 1 0 0 0 2 0v-2.06A9 9 0 0 0 20.94 13H23a1 1 0 0 0 0-2Zm-11 8a7 7 0 1 1 7-7 7 7 0 0 1-7 7Zm0-11a4 4 0 1 0 4 4 4 4 0 0 0-4-4Zm0 6a2 2 0 1 1 2-2 2 2 0 0 1-2 2Z" />
                    </svg>
                    현재 위치로 설정
                </button>

                {denied && (
                    <div className="location-denied" role="alert">
                        <span className="location-denied-icon" aria-hidden="true">i</span>
                        <div>
                            <b>위치 권한이 꺼져 있어요.</b>
                            <p>브라우저 설정에서 위치를 허용하거나,<br className="m-only" /> 위 검색창에서 동네를 직접 찾아주세요.</p>
                        </div>
                    </div>
                )}
                {message && <p className="location-message">{message}</p>}

                <div className="location-body">
                    {results ? (
                        // 검색 결과
                        results.length ? (
                            <ul className="location-list">{results.map((area) => row(area))}</ul>
                        ) : (
                            <p className="location-empty">찾는 동이 없어요. 행정동 이름으로 검색해 주세요</p>
                        )
                    ) : (
                        // 최근 설정한 위치
                        <>
                            <div className="location-recent-top">
                                <h3>최근 설정한 위치</h3>
                                {recent.length > 0 && <button type="button" onClick={clearAll}>전체 삭제</button>}
                            </div>
                            {recent.length ? (
                                <ul className="location-list">{recent.map((item) => row(item, item))}</ul>
                            ) : (
                                <p className="location-empty">최근 설정한 위치가 없어요</p>
                            )}
                        </>
                    )}
                </div>

                <button type="button" className="location-apply" onClick={() => selected && pick(selected)} disabled={!selected || busy}>
                    이 위치로 설정하기
                </button>
            </div>
        </div>
    )
}

export default LocationPopup
