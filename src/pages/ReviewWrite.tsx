import "../css/pages/ReviewWrite.css"
import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { fetchStoreDetail, StoreNotFound } from "../api/storeDetail"
import { fetchMe, loginPath } from "../api/auth"
import { MAX_REVIEW_LENGTH, MAX_REVIEW_PHOTOS, postReview } from "../api/reviewWrite"
import { ask, notify } from "../component/Popups"
import StateView from "../component/StateView"
import { StoreImage } from "../component/GoogleStore"
import type { Store } from "../data/Dummy"

// 리뷰 쓰기 (B가 만든 화면 · 피그마와 맞추기 남음)
//   별점 5개(문구 5개) · 내용(500자) · 사진 최대 5장
//   PC: 가운데 상자 922px · 모바일: 전체 화면(위 회색 막대 + X)
//   등록하면 "리뷰가 등록됐어요!" 팝업 → 내 리뷰 보기 / 가게로 돌아가기
const STAR_TEXT = ["", "별로예요", "아쉬워요", "괜찮아요", "맛있어요", "최고예요"]

type Photo = { file: File; url: string }

function ReviewWrite() {
    const { storeId = "" } = useParams()
    const navigate = useNavigate()

    const [store, setStore] = useState<Store | null>(null)
    const [phase, setPhase] = useState<"loading" | "ready" | "notFound" | "error">("loading")

    const [rating, setRating] = useState(0)
    const [hover, setHover] = useState(0)
    const [content, setContent] = useState("")
    const [photos, setPhotos] = useState<Photo[]>([])
    const [saving, setSaving] = useState(false)
    const [done, setDone] = useState<{ photoCount: number } | null>(null)

    // 로그인 확인 → 가게 정보
    function load() {
        setPhase("loading")
        fetchMe()
            .then((me) => {
                if (!me) {
                    navigate(loginPath(), { replace: true })
                    return
                }
                return fetchStoreDetail(storeId).then((result) => {
                    setStore(result.store)
                    setPhase("ready")
                })
            })
            .catch((error) => setPhase(error instanceof StoreNotFound ? "notFound" : "error"))
    }

    useEffect(load, [storeId])

    // 미리보기 주소 정리
    useEffect(() => () => photos.forEach((photo) => URL.revokeObjectURL(photo.url)), [])

    function addPhotos(files: FileList | null) {
        if (!files) return
        const images = [...files].filter((file) => file.type.startsWith("image/"))
        const room = MAX_REVIEW_PHOTOS - photos.length
        if (images.length > room) notify(`사진은 ${MAX_REVIEW_PHOTOS}장까지 올릴 수 있어요`)
        const added = images.slice(0, Math.max(0, room)).map((file) => ({ file, url: URL.createObjectURL(file) }))
        setPhotos((prev) => [...prev, ...added])
    }

    function removePhoto(index: number) {
        setPhotos((prev) => {
            URL.revokeObjectURL(prev[index].url)
            return prev.filter((_, i) => i !== index)
        })
    }

    const dirty = rating > 0 || content.trim() !== "" || photos.length > 0
    const canSubmit = rating > 0 && content.trim() !== "" && !saving

    // 취소 · X: 쓴 내용이 있으면 한 번 더 묻기
    async function leave() {
        if (dirty && !(await ask({ title: "작성을 그만둘까요?", message: "쓴 내용은 저장되지 않아요", ok: "나가기", cancel: "계속 쓰기" }))) return
        navigate(`/store/${storeId}`)
    }

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!rating) return notify("별점을 골라 주세요")
        if (!content.trim()) return notify("리뷰 내용을 입력해 주세요")
        setSaving(true)
        const result = await postReview(storeId, rating, content.trim(), photos.map((photo) => photo.file))
        setSaving(false)
        if (result.ok) {
            setDone({ photoCount: result.photoCount })
            return
        }
        if (result.login) {
            navigate(loginPath())
            return
        }
        notify(result.message)
    }

    if (phase === "loading") return <StateView type="loading" />
    if (phase === "notFound") return <StateView type="empty" title="가게를 찾을 수 없어요" action={{ label: "홈으로", to: "/" }} />
    if (phase === "error" || !store) return <StateView type="error" title="가게 정보를 불러오지 못했어요" onRetry={load} />

    const shown = hover || rating
    return (
        <section className="review-write">
            <form className="review-write-box" onSubmit={submit}>
                <div className="review-write-top">
                    <h2>리뷰 쓰기</h2>
                    <button type="button" className="review-write-close" aria-label="닫기" onClick={leave}>✕</button>
                </div>

                {/* 가게 */}
                <div className="review-write-store">
                    <StoreImage store={store} className="review-write-store-img" />
                    <div>
                        <strong>{store.name}</strong>
                        <span>{store.categoryName} · {store.food}</span>
                    </div>
                </div>

                {/* 별점 */}
                <fieldset className="review-write-field">
                    <legend>별점을 골라 주세요</legend>
                    <div className="review-write-stars" onMouseLeave={() => setHover(0)}>
                        {[1, 2, 3, 4, 5].map((score) => (
                            <button
                                key={score}
                                type="button"
                                className={score <= shown ? "on" : ""}
                                aria-label={`${score}점 ${STAR_TEXT[score]}`}
                                aria-pressed={rating === score}
                                onMouseEnter={() => setHover(score)}
                                onClick={() => setRating(score)}
                            >
                                <img src={score <= shown ? "/icon/starIcon.png" : "/icon/starEmptyIcon.png"} alt="" />
                            </button>
                        ))}
                    </div>
                    <p className="review-write-star-text">{shown ? `${shown}점 · ${STAR_TEXT[shown]}` : " "}</p>
                </fieldset>

                {/* 내용 */}
                <div className="review-write-field">
                    <label htmlFor="review-content">리뷰</label>
                    <div className="review-write-text">
                        <textarea
                            id="review-content"
                            value={content}
                            maxLength={MAX_REVIEW_LENGTH}
                            placeholder="음식 맛, 양, 분위기 등 다녀온 경험을 들려주세요"
                            onChange={(e) => setContent(e.target.value)}
                        />
                        <span>{content.length} / {MAX_REVIEW_LENGTH}</span>
                    </div>
                </div>

                {/* 사진 */}
                <div className="review-write-field">
                    <span className="review-write-label">사진 <small>({photos.length} / {MAX_REVIEW_PHOTOS})</small></span>
                    <ul className="review-write-photos">
                        {photos.length < MAX_REVIEW_PHOTOS && (
                            <li>
                                <label className="review-write-add">
                                    <span aria-hidden="true">+</span>
                                    사진 추가
                                    <input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        hidden
                                        onChange={(e) => {
                                            addPhotos(e.target.files)
                                            e.target.value = "" // 같은 파일을 다시 고를 수 있게
                                        }}
                                    />
                                </label>
                            </li>
                        )}
                        {photos.map((photo, i) => (
                            <li key={photo.url}>
                                <img src={photo.url} alt={`올릴 사진 ${i + 1}`} />
                                <button type="button" aria-label={`사진 ${i + 1} 빼기`} onClick={() => removePhoto(i)}>✕</button>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* 버튼 */}
                <div className="review-write-btns">
                    <button type="button" className="review-write-cancel" onClick={leave}>취소</button>
                    <button type="submit" className="review-write-submit" disabled={!canSubmit}>
                        {saving ? "등록하는 중…" : "리뷰 등록하기"}
                    </button>
                </div>
            </form>

            {/* 등록 완료 팝업 */}
            {done && (
                <div className="review-done-dim">
                    <div className="review-done" role="dialog" aria-modal="true" aria-labelledby="review-done-title">
                        <strong id="review-done-title">리뷰가 등록됐어요!</strong>
                        <p>소중한 리뷰 고마워요{done.photoCount ? ` · 사진 ${done.photoCount}장` : ""}</p>

                        <div className="review-done-store">
                            <StoreImage store={store} className="review-done-store-img" />
                            <div>
                                <strong>{store.name}</strong>
                                <span>{store.categoryName} · {"★".repeat(rating)}{"☆".repeat(5 - rating)}</span>
                            </div>
                        </div>

                        <div className="review-done-btns">
                            <Link to="/mypage/reviews" className="review-done-mine">내 리뷰 보기</Link>
                            <Link to={`/store/${storeId}`} className="review-done-back">가게로 돌아가기</Link>
                        </div>
                    </div>
                </div>
            )}
        </section>
    )
}

export default ReviewWrite
