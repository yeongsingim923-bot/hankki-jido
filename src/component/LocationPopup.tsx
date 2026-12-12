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

// 위치 변경 팝업: 동 이름 검색 · 현재 위치 · 최근 설정한 위치 (B 임시 모양, 길찾기 팝업 모양을 따름 → A의 피그마와 맞추기)
//   지역 단위는 행정동 (예: 대구 중구 성내1동). 고르면 메인 TOP 8 · 목록 랭킹이 그 지역으로 바뀌어요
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
    const [busy, setBusy] = useState(false)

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
            () => setMessage("위치 권한을 허용해 주세요"),
            { timeout: 10000 }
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
            <div className="location-popup" onClick={(e) => e.stopPropagation()}>
                <div className="location-top">
                    <button type="button" className="location-back" onClick={onClose} aria-label="뒤로">&lt;</button>
                    <h2>위치 변경</h2>
                    <button type="button" className="location-close" onClick={onClose} aria-label="닫기">X</button>
                </div>

                <p className="location-current">지금 위치 <b>{current}</b></p>

                <input
                    type="search"
                    className="location-search"
                    placeholder="동 이름으로 검색 (예: 성내1동, 범어동)"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoFocus
                />

                <button type="button" className="location-here" onClick={useMyLocation} disabled={busy}>
                    <img src="/icon/map-pinIcon.png" alt="" />
                    현재 위치로 찾기
                </button>
                {message && <p className="location-message">{message}</p>}

                <div className="location-body">
                    {results ? (
                        // 검색 결과
                        results.length ? (
                            <ul className="location-list">
                                {results.map((area) => (
                                    <li key={area.code}>
                                        <button type="button" onClick={() => pick(area)} disabled={busy}>{area.name}</button>
                                    </li>
                                ))}
                            </ul>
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
                                <ul className="location-list">
                                    {recent.map((item) => (
                                        <li key={item.id}>
                                            <button type="button" onClick={() => pick(item)} disabled={busy}>{item.name}</button>
                                            <button type="button" className="location-remove" aria-label={`${item.name} 삭제`} onClick={() => remove(item)}>X</button>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="location-empty">최근 설정한 위치가 없어요</p>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}

export default LocationPopup
