// 가게 카드의 사진 · 영업 상태 배지 (구글 사진 · 영업시간, 기술 의사결정 기록 012)
//   카드가 화면에 보일 때만 한 번 불러와요 (구글 비용 아끼기). 한 가게는 한 번만
//   사진 순서: 우리 가게 사진 → 구글 사진 → 카테고리 그림
import { useEffect, useRef, useState } from "react"
import { categories, statusText, type Store } from "../data/Dummy"
import { fetchGoogle, googleStatus, type GoogleInfo, type GooglePhoto } from "../api/google"
import "../css/component/GoogleStore.css"

const hasOwnPhoto = (store: Store) => store.image.startsWith("/api/photos/")

export const categoryImage = (store: Store) =>
    categories.find((item) => item.id === store.categoryId)?.image ?? "/logo/Logo.png"

// 화면에 보이면 구글 정보를 불러와요 (undefined = 아직, null = 못 불러옴)
function useGoogleCard(store: Store, enabled: boolean) {
    const ref = useRef<HTMLSpanElement>(null)
    const [info, setInfo] = useState<GoogleInfo | null | undefined>(undefined)

    useEffect(() => {
        setInfo(undefined)
        const target = ref.current
        if (!enabled || !target) return
        let alive = true
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries[0].isIntersecting) return
                observer.disconnect()
                fetchGoogle(store.id, hasOwnPhoto(store) ? 0 : 1).then((result) => {
                    if (alive) setInfo(result)
                })
            },
            { rootMargin: "200px" } // 화면에 들어오기 조금 전부터
        )
        observer.observe(target)
        return () => {
            alive = false
            observer.disconnect()
        }
    }, [store.id, enabled])

    return { ref, info }
}

// 구글 사진 출처: 올린 사람 · Google Maps (link: 올린 사람 페이지로 연결, 카드 안에서는 링크 안 함)
export function PhotoCredit({ photo, link = false }: { photo: GooglePhoto; link?: boolean }) {
    const author = link && photo.authorUrl
        ? <a href={photo.authorUrl} target="_blank" rel="noopener noreferrer">{photo.author}</a>
        : photo.author
    return (
        <span className="g-credit">
            {photo.author && <>사진 {author} · </>}Google Maps
        </span>
    )
}

// 가게 사진 (className: 원래 img에 붙이던 크기 클래스)
export function StoreImage({ store, className = "" }: { store: Store; className?: string }) {
    const own = hasOwnPhoto(store)
    const { ref, info } = useGoogleCard(store, !own)
    const photo = own ? undefined : info?.photos[0]
    const src = own ? store.image : photo ? photo.url : categoryImage(store)
    return (
        <span ref={ref} className={`g-photo ${className}`}>
            <img src={src} alt="" />
            {photo && <PhotoCredit photo={photo} />}
        </span>
    )
}

// 영업 상태 배지 (우리 영업시간이 없으면 구글 영업시간으로: 불러오는 동안 "확인 중")
export function StoreStatusBadge({ store }: { store: Store }) {
    const useGoogle = store.status === "checking"
    const { ref, info } = useGoogleCard(store, useGoogle)
    const status = !useGoogle ? store.status : info === undefined ? "checking" : googleStatus(info)
    return (
        <span ref={ref} className={`status status-${status}`}>
            {statusText[status]}
        </span>
    )
}
