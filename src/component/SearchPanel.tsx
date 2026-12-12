import "../css/component/SearchPanel.css"
import { useEffect, useState } from "react"
import { fetchPopular, fetchRecentKeywords, removeRecentKeyword, type PopularKeyword } from "../api/search"
import { notify } from "./Popups"

// 검색어 창: 헤더 검색창을 누르면 열려요 (피그마 11.23 검색 창 · 11.30 반응형 검색창)
//   PC: 검색창 바로 아래 + 뒤 화면 어둡게 · 모바일: 검색창 아래 전체
//   최근 검색어(로그인했을 때만, X로 하나 · 전체 삭제) · 지금 많이 찾는 검색어 1~10위(▲ ▼ NEW)
//   검색어를 누르면 바로 검색, 어두운 곳 · Esc로 닫기
// anchor: 검색창 자리 (창을 그 바로 아래에 열어요, 모바일은 CSS에서 화면 너비 전체)
type Anchor = { top: number; left: number; width: number }
type Props = { anchor: Anchor; onPick: (word: string) => void; onClose: () => void }

function SearchPanel({ anchor, onPick, onClose }: Props) {
    const [recent, setRecent] = useState<string[] | null>(null) // null = 로그인 안 함
    const [popular, setPopular] = useState<PopularKeyword[] | null>(null)
    const [baseTime, setBaseTime] = useState("")
    const [popularFailed, setPopularFailed] = useState(false)

    useEffect(() => {
        fetchRecentKeywords().then(setRecent).catch(() => setRecent([]))
        fetchPopular()
            .then((data) => {
                setPopular(data.items)
                const time = new Date(data.baseTime)
                setBaseTime(`${time.getMonth() + 1}.${time.getDate()} ${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")} 기준`)
            })
            .catch(() => setPopularFailed(true))
    }, [])

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [onClose])

    async function remove(word?: string) {
        if (!(await removeRecentKeyword(word))) return notify("지우지 못했어요")
        setRecent((prev) => (word ? (prev ?? []).filter((item) => item !== word) : []))
    }

    // 순위 변동: ▲ 2 올라감 · ▼ 1 내려감 · NEW 새로 들어옴 · 그대로면 표시 없음 (피그마)
    function change(item: PopularKeyword) {
        if (item.prevRank == null) return <span className="kw-new">NEW</span>
        if (item.prevRank > item.rank) return <span className="kw-up" aria-label={`${item.prevRank - item.rank}계단 올라감`}>▲ {item.prevRank - item.rank}</span>
        if (item.prevRank < item.rank) return <span className="kw-down" aria-label={`${item.rank - item.prevRank}계단 내려감`}>▼ {item.rank - item.prevRank}</span>
        return null
    }

    return (
        <>
            <div className="search-panel-dim" style={{ top: anchor.top }} onClick={onClose} />
            <div
                className="search-panel"
                style={{ "--panel-top": `${anchor.top}px`, "--panel-left": `${anchor.left}px`, "--panel-width": `${anchor.width}px` } as React.CSSProperties}
                role="dialog"
                aria-label="검색어"
            >
                {/* 최근 검색어: 로그인했을 때만 */}
                {recent !== null && (
                    <section className="search-panel-recent">
                        <div className="search-panel-head">
                            <h3>최근 검색어</h3>
                            {recent.length > 0 && <button type="button" onClick={() => remove()}>전체 삭제</button>}
                        </div>
                        {recent.length === 0 ? (
                            <p className="search-panel-empty">최근 검색어가 없어요</p>
                        ) : (
                            <ul>
                                {recent.map((word) => (
                                    <li key={word}>
                                        <button type="button" className="kw-word" onClick={() => onPick(word)}>{word}</button>
                                        <button type="button" className="kw-remove" aria-label={`${word} 지우기`} onClick={() => remove(word)}>✕</button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}

                {/* 지금 많이 찾는 검색어 */}
                <section className="search-panel-popular">
                    <div className="search-panel-head">
                        <h3>지금 많이 찾는 검색어</h3>
                        {baseTime && <small>{baseTime}</small>}
                    </div>
                    {popularFailed && <p className="search-panel-empty">불러오지 못했어요</p>}
                    {popular && popular.length === 0 && <p className="search-panel-empty">아직 검색어가 없어요</p>}
                    {popular && popular.length > 0 && (
                        <ol>
                            {popular.map((item) => (
                                <li key={item.keyword}>
                                    <button type="button" onClick={() => onPick(item.keyword)}>
                                        <b className={item.rank <= 3 ? `kw-rank rank-${item.rank}` : "kw-rank"}>{item.rank}</b>
                                        <span className="kw-text">{item.keyword}</span>
                                        {change(item)}
                                    </button>
                                </li>
                            ))}
                        </ol>
                    )}
                </section>
            </div>
        </>
    )
}

export default SearchPanel
