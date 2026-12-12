import "../css/pages/ReviewWrite.css"
import { useEffect, useRef, useState } from "react"
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from "react-router-dom"
import { fetchStoreDetail, StoreNotFound } from "../api/storeDetail"
import { fetchMe, loginPath } from "../api/auth"
import { fetchMyReview, MAX_REVIEW_LENGTH, MAX_REVIEW_PHOTOS, postReview, putReview } from "../api/reviewWrite"
import { photoUrl } from "../api/stores"
import { ask, notify } from "../component/Popups"
import StateView from "../component/StateView"
import { StoreImage } from "../component/GoogleStore"
import type { Store } from "../data/Dummy"

// 리뷰 쓰기 · 수정 (피그마 11.23 리뷰 작성 · 11.30 반응형 리뷰 작성)
//   /store/가게/review          → 리뷰 쓰기
//   /store/가게/review?edit=3   → 내 리뷰 3번 수정 (별점 · 내용 · 사진이 채워져요)
//   별점 5개(문구 5개) · 내용(500자) · 사진 최대 5장
//   쓰거나 고친 내용이 있으면 나갈 때(취소 · X · 다른 메뉴 · 브라우저 뒤로 가기) "작성을 그만둘까요?"
//   PC: 회색 배경 가운데 상자 922px · 모바일: 전체 화면(위 회색 줄 가운데 제목 + X)
// 별점 문구: 임시 (A 디자인이 정해지면 바꾸기 · 피그마에는 4점 "좋았어요"만 있음)
const STAR_TEXT = ["", "별로예요", "아쉬워요", "괜찮아요", "좋았어요", "최고예요"]

// 사진 한 장: 이미 올린 사진(old) 또는 새로 고른 사진(new)
type Photo = { kind: "old"; id: number; url: string } | { kind: "new"; file: File; url: string }

function ReviewWrite() {
    const { storeId = "" } = useParams()
    const [params] = useSearchParams()
    const editId = params.get("edit")
    const navigate = useNavigate()
    // 로그인하고 돌아올 이 화면 주소 (지금 주소창을 읽으면, 이미 로그인 화면으로 옮긴 뒤에는 next가 두 번 겹쳐요)
    const here = `/store/${storeId}/review${editId ? `?edit=${editId}` : ""}`

    const [store, setStore] = useState<Store | null>(null)
    const [phase, setPhase] = useState<"loading" | "ready" | "notFound" | "noReview" | "error">("loading")

    const [rating, setRating] = useState(0)
    const [hover, setHover] = useState(0)
    const [content, setContent] = useState("")
    const [photos, setPhotos] = useState<Photo[]>([])
    const [saving, setSaving] = useState(false)
    const [done, setDone] = useState<{ photoCount: number } | null>(null)

    // 수정: 처음 값 (고친 게 없으면 나가기 팝업을 띄우지 않아요)
    const original = useRef({ rating: 0, content: "", photoIds: "" })
    const leaving = useRef(false) // 등록 · 수정이 끝나서 나가는 중이면 막지 않아요

    // 로그인 확인 → 가게 정보 (수정이면 내 리뷰도)
    function load() {
        setPhase("loading")
        fetchMe()
            .then(async (me) => {
                if (!me) {
                    leaving.current = true
                    navigate(loginPath(here), { replace: true })
                    return
                }
                const [detail, review] = await Promise.all([
                    fetchStoreDetail(storeId),
                    editId ? fetchMyReview(editId) : Promise.resolve(null),
                ])
                setStore(detail.store)
                if (editId) {
                    if (!review || review.storeId !== storeId) {
                        setPhase("noReview")
                        return
                    }
                    setRating(review.rating)
                    setContent(review.content)
                    setPhotos(review.photoIds.map((id) => ({ kind: "old", id, url: photoUrl(id) })))
                    original.current = { rating: review.rating, content: review.content, photoIds: review.photoIds.join(",") }
                }
                setPhase("ready")
            })
            .catch((error) => setPhase(error instanceof StoreNotFound ? "notFound" : "error"))
    }

    useEffect(load, [storeId, editId])

    // 새로 고른 사진의 미리보기 주소는 화면을 떠날 때 정리
    const photosRef = useRef(photos)
    photosRef.current = photos
    useEffect(() => () => photosRef.current.forEach((p) => p.kind === "new" && URL.revokeObjectURL(p.url)), [])

    function addPhotos(files: FileList | null) {
        if (!files) return
        const images = [...files].filter((file) => file.type.startsWith("image/"))
        const room = MAX_REVIEW_PHOTOS - photos.length
        if (images.length > room) notify(`사진은 ${MAX_REVIEW_PHOTOS}장까지 올릴 수 있어요`)
        const added: Photo[] = images.slice(0, Math.max(0, room)).map((file) => ({ kind: "new", file, url: URL.createObjectURL(file) }))
        setPhotos((prev) => [...prev, ...added])
    }

    function removePhoto(index: number) {
        setPhotos((prev) => {
            const target = prev[index]
            if (target.kind === "new") URL.revokeObjectURL(target.url)
            return prev.filter((_, i) => i !== index)
        })
    }

    // 쓰거나 고친 내용이 있는지
    const photoKey = photos.map((p) => (p.kind === "old" ? p.id : "new")).join(",")
    const dirty = editId
        ? rating !== original.current.rating || content !== original.current.content || photoKey !== original.current.photoIds
        : rating > 0 || content.trim() !== "" || photos.length > 0
    const canSubmit = rating > 0 && content.trim() !== "" && !saving

    // 나가기 막기: 화면 안 이동(취소 · X · 로고 · 메뉴 · 브라우저 뒤로 가기)
    const blocker = useBlocker(({ currentLocation, nextLocation }) =>
        phase === "ready" && dirty && !leaving.current && currentLocation.pathname + currentLocation.search !== nextLocation.pathname + nextLocation.search)

    useEffect(() => {
        if (blocker.state !== "blocked") return
        ask({
            title: editId ? "수정을 그만둘까요?" : "작성을 그만둘까요?",
            message: editId ? "고친 내용은 저장되지 않아요" : "쓴 내용은 저장되지 않아요",
            ok: "나가기",
            cancel: editId ? "계속 고치기" : "계속 쓰기",
        }).then((ok) => (ok ? blocker.proceed() : blocker.reset()))
    }, [blocker.state])

    // 새로 고침 · 창 닫기는 브라우저 기본 안내
    useEffect(() => {
        if (!dirty || phase !== "ready") return
        const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
        window.addEventListener("beforeunload", onBeforeUnload)
        return () => window.removeEventListener("beforeunload", onBeforeUnload)
    }, [dirty, phase])

    // 취소 · X: 수정이면 내 리뷰로, 쓰기면 가게로 (내용이 있으면 위의 나가기 팝업)
    function leave() {
        navigate(editId ? "/mypage/reviews" : `/store/${storeId}`)
    }

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!rating) return notify("별점을 골라 주세요")
        if (!content.trim()) return notify("리뷰 내용을 입력해 주세요")
        setSaving(true)
        const newFiles = photos.flatMap((p) => (p.kind === "new" ? [p.file] : []))
        const result = editId
            ? await putReview(Number(editId), rating, content.trim(), photos.flatMap((p) => (p.kind === "old" ? [p.id] : [])), newFiles)
            : await postReview(storeId, rating, content.trim(), newFiles)
        setSaving(false)
        if (result.ok) {
            leaving.current = true
            if (editId) {
                notify("리뷰를 수정했어요")
                navigate("/mypage/reviews")
            } else {
                setDone({ photoCount: result.photoCount })
            }
            return
        }
        if (result.login) {
            leaving.current = true
            navigate(loginPath(here))
            return
        }
        notify(result.message)
    }

    if (phase === "loading") return <StateView type="loading" />
    if (phase === "notFound") return <StateView type="empty" title="가게를 찾을 수 없어요" action={{ label: "홈으로", to: "/" }} />
    if (phase === "noReview") return <StateView type="empty" title="수정할 리뷰를 찾을 수 없어요" message="내가 쓴 리뷰만 고칠 수 있어요" action={{ label: "내 리뷰로", to: "/mypage/reviews" }} />
    if (phase === "error" || !store) return <StateView type="error" title="정보를 불러오지 못했어요" onRetry={load} />

    const shown = hover || rating
    return (
        <section className="review-write">
            <form className="review-write-box" onSubmit={submit}>
                {/* 제목: PC는 글자만, 모바일은 위 회색 줄 가운데 + 오른쪽 X */}
                <div className="review-write-top">
                    <h2>{editId ? "리뷰 수정" : "리뷰 쓰기"}</h2>
                    <button type="button" className="review-write-close" aria-label="닫기" onClick={leave}>X</button>
                </div>

                {/* 가게 */}
                <div className="review-write-store">
                    <StoreImage store={store} className="review-write-store-img" />
                    <div>
                        <strong>{store.name}</strong>
                        <span>{[store.categoryName, store.food, store.area].filter(Boolean).join(" · ")}</span>
                    </div>
                </div>

                {/* 1. 별점 */}
                <fieldset className="review-write-field">
                    <legend>1. 별점</legend>
                    <div className="review-write-rating">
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
                        <p className="review-write-star-text">{shown ? `${shown}점 · ${STAR_TEXT[shown]}` : "별점을 골라 주세요"}</p>
                    </div>
                </fieldset>

                {/* 2. 리뷰 내용 */}
                <div className="review-write-field">
                    <label htmlFor="review-content">2. 리뷰 내용</label>
                    <div className="review-write-text">
                        <textarea
                            id="review-content"
                            value={content}
                            maxLength={MAX_REVIEW_LENGTH}
                            placeholder="맛, 양, 분위기, 웨이팅은 어땠나요?"
                            onChange={(e) => setContent(e.target.value)}
                        />
                        <span>{content.length}/{MAX_REVIEW_LENGTH}</span>
                    </div>
                </div>

                {/* 3. 사진: 첫 칸이 "+ 2/5" 추가 버튼 (모바일은 옆으로 밀어서 보기) */}
                <div className="review-write-field">
                    <span className="review-write-label">3. 사진</span>
                    <ul className="review-write-photos">
                        <li>
                            <label className={photos.length < MAX_REVIEW_PHOTOS ? "review-write-add" : "review-write-add is-full"}>
                                <span aria-hidden="true">+</span>
                                <b>{photos.length}/{MAX_REVIEW_PHOTOS}</b>
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    hidden
                                    aria-label="사진 추가"
                                    disabled={photos.length >= MAX_REVIEW_PHOTOS}
                                    onChange={(e) => {
                                        addPhotos(e.target.files)
                                        e.target.value = "" // 같은 파일을 다시 고를 수 있게
                                    }}
                                />
                            </label>
                        </li>
                        {photos.map((photo, i) => (
                            <li key={photo.url}>
                                <img src={photo.url} alt={`사진 ${i + 1}`} />
                                <button type="button" aria-label={`사진 ${i + 1} 빼기`} onClick={() => removePhoto(i)}>✕</button>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* 버튼 */}
                <div className="review-write-btns">
                    <button type="button" className="review-write-cancel" onClick={leave}>취소</button>
                    <button type="submit" className="review-write-submit" disabled={!canSubmit}>
                        {saving ? (editId ? "고치는 중…" : "등록하는 중…") : editId ? "리뷰 수정하기" : "리뷰 등록하기"}
                    </button>
                </div>
            </form>

            {/* 등록 완료 팝업 (피그마 11.23 리뷰 작성 - 완료됏을때): X · 가게로 돌아가기는 가게 화면으로 */}
            {done && (
                <div className="review-done-dim">
                    <div className="review-done" role="dialog" aria-modal="true" aria-labelledby="review-done-title">
                        <Link to={`/store/${storeId}`} className="review-done-close" aria-label="닫기">X</Link>
                        <img src="/logo/LogoPin.png" alt="" className="review-done-logo" />
                        <strong id="review-done-title">리뷰가 등록됐어요!</strong>

                        <div className="review-done-store">
                            <StoreImage store={store} className="review-done-store-img" />
                            <div>
                                <strong>{store.name}</strong>
                                <p>
                                    <span className="review-done-stars" aria-label={`별점 ${rating}점`}>
                                        {[1, 2, 3, 4, 5].map((score) => (
                                            <img key={score} src={score <= rating ? "/icon/starIcon.png" : "/icon/starEmptyIcon.png"} alt="" />
                                        ))}
                                    </span>
                                    <b>{rating} 점</b>
                                    {done.photoCount > 0 && <small>사진 {done.photoCount}장</small>}
                                </p>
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
