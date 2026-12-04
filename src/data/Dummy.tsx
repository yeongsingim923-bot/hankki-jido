/* 카테고리 */

export type Category = {
    id : string
    name : string
    image : string
}

export const categories:Category[] = [
    { id: "hansik", name: "한식", image: "/category/hansik.png" },
    { id: "jungsik", name: "중식", image: "/category/jungsik.png" },
    { id: "ilsik", name: "일식", image: "/category/ilsik.png" },
    { id: "yangsik", name: "양식", image: "/category/yangsik.png" },
    { id: "bunsik", name: "분식", image: "/category/bunsik.png" },
    { id: "gogi", name: "고기", image: "/category/gogi.png" },
    { id: "cafe", name: "카페·디저트", image: "/category/cafe.png" },
    { id: "beer", name: "술집", image: "/category/beer.png" },
]

/* 가게 */

export type StoreStatus = "open" | "break" | "soon" | "closed"

export type Store = {
    id: string
    name: string
    categoryId: string
    categoryName: string
    rating: number
    reviewCount: number
    image: string
    status: StoreStatus
    area: string
}

export const stores: Store[] = [
    { id: "halmae", name: "할매국밥", categoryId: "hansik", categoryName: "한식", rating: 4.8, reviewCount: 412, image: "/store/halmae.png", status: "open", area: "동성로" },
    { id: "ongi", name: "온기라멘", categoryId: "ilsik", categoryName: "일식", rating: 4.7, reviewCount: 287, image: "/store/ongi.png", status: "open", area: "동성로" },
    { id: "hong", name: "홍반점", categoryId: "jungsik", categoryName: "중식", rating: 4.7, reviewCount: 254, image: "/store/hong.png", status: "break", area: "동성로" },
    { id: "mido", name: "미도파스타", categoryId: "yangsik", categoryName: "양식", rating: 4.6, reviewCount: 231, image: "/store/mido.png", status: "open", area: "동성로" },
    { id: "golmok", name: "골목떡볶이", categoryId: "bunsik", categoryName: "분식", rating: 4.6, reviewCount: 221, image: "/store/golmok.png", status: "soon", area: "동성로" },
    { id: "dongne", name: "동네화덕", categoryId: "gogi", categoryName: "고기", rating: 4.5, reviewCount: 198, image: "/store/dongne.png", status: "open", area: "동성로" },
    { id: "haru", name: "하루케이크", categoryId: "cafe", categoryName: "카페·디저트", rating: 4.5, reviewCount: 176, image: "/store/haru.png", status: "open", area: "동성로" },
    { id: "dalbam", name: "달밤포차", categoryId: "beer", categoryName: "술집", rating: 4.4, reviewCount: 143, image: "/store/dalbam.png", status: "closed", area: "동성로" },
    { id: "sodam", name: "소담식당", categoryId: "hansik", categoryName: "한식", rating: 4.7, reviewCount: 198, image: "/store/sodam.png", status: "break", area: "동성로" },
    { id: "gohyang", name: "고향순두부", categoryId: "hansik", categoryName: "한식", rating: 4.6, reviewCount: 167, image: "/store/gohyang.png", status: "soon", area: "동성로" },
    { id: "myeongga", name: "명가불고기", categoryId: "hansik", categoryName: "한식", rating: 4.6, reviewCount: 143, image: "/store/myeongga.png", status: "open", area: "동성로" },
    { id: "dongseongro", name: "동성로국밥집", categoryId: "hansik", categoryName: "한식", rating: 4.4, reviewCount: 98, image: "/store/dongseongro.png", status: "closed", area: "동성로" },
    { id: "jangteo", name: "장터순대국밥", categoryId: "hansik", categoryName: "한식", rating: 4.3, reviewCount: 76, image: "/store/jangteo.png", status: "open", area: "동성로" },
]

export const statusText: Record<StoreStatus, string> = {
    open: "영업중",
    break: "브레이크 타임",
    soon: "30분 후 오픈",
    closed: "영업 종료",
}