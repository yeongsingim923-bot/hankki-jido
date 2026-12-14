import "../css/component/SearchPanel.css"
import { useEffect, useState } from "react"
import { fetchPopular, fetchRecentKeywords, fetchSuggest, removeRecentKeyword, type PopularKeyword, type Suggestion } from "../api/search"
import { notify } from "./Popups"

// 검색어 창: 헤더 검색창을 누르면 열려요 (피그마 11.23 검색 창 · 11.30 반응형 검색창)
//   PC: 검색창 바로 아래 + 뒤 화면 어둡게 · 모바일: 검색창 아래 전체
//   최근 검색어(로그인했을 때만, X로 하나 · 전체 삭제) · 지금 많이 찾는 검색어 1~10위(▲ ▼ NEW)
//   검색어를 누르면 바로 검색, 어두운 곳 · Esc로 닫기
//   글자를 치는 동안(typed)은 대신 자동 완성 목록: 가게 이름 → 가게 상세, 업종 · 메뉴 → 검색 (12-14)
// anchor: 검색창 자리 (창을 그 바로 아래에 열어요, 모바일은 CSS에서 화면 너비 전체)
type Anchor = { top: number; left: number; width: number }
type Props = {
    anchor: Anchor
    typed: string
    onPick: (word: string) => void
    onPickStore: (storeId: string) => void
    onClose: () => void
}

// 친 글자 부분만 굵게 (띄어쓰기 차이는 무시하지 않고 그대로 찾아요)
function Highlight({ text, word }: { text: string; word: string }) {
    const at = text.toLowerCase().indexOf(word.toLowerCase())
    if (!word || at < 0) return <>{text}</>
    return <>{text.slice(0, at)}<b>{text.slice(at, at + word.length)}</b>{text.slice(at + word.length)}</>
}

function SearchPanel({ anchor, typed, onPick, onPickStore, onClose }: Props) {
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

    // 자동 완성: 치기를 0.25초 멈추면 불러와요 (앞 요청은 취소)
    const word = typed.trim()
    const [suggest, setSuggest] = useState<{ word: string; items: Suggestion[] } | null>(null)
    useEffect(() => {
        if (!word) return
        const ctrl = new AbortController()
        const timer = setTimeout(() => {
            fetchSuggest(word, ctrl.signal)
                .then((items) => setSuggest({ word, items }))
                .catch(() => {})
        }, 250)
        return () => {
            clearTimeout(timer)
            ctrl.abort()
        }
    }, [word])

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
                {/* 자동 완성 (글자를 치는 동안) */}
                {word && (
                    <section className="search-panel-suggest">
                        {suggest === null ? (
                            <p className="search-panel-empty">찾는 중이에요</p>
                        ) : suggest.items.length === 0 ? (
                            <p className="search-panel-empty">이 지역에 ‘{suggest.word}’ 가게가 없어요. 엔터를 누르면 메뉴 · 주소까지 찾아요</p>
                        ) : (
                            <ul>
                                {suggest.items.map((item) => (
                                    <li key={`${item.type}:${item.storeId ?? item.text}`}>
                                        <button
                                            type="button"
                                            onClick={() => (item.storeId ? onPickStore(item.storeId) : onPick(item.text))}
                                        >
                                            <img src={item.type === "store" ? "/icon/map-pinIcon.png" : "/icon/searchIcon.png"} alt="" />
                                            <span className="kw-text"><Highlight text={item.text} word={suggest.word} /></span>
                                            <small>{item.type === "store" ? "가게" : "검색어"}</small>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}

                {/* 최근 검색어: 로그인했을 때만 */}
                {!word && recent !== null && (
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
                {!word && <section className="search-panel-popular">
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
                </section>}
            </div>
        </>
    )
}

export default SearchPanel
