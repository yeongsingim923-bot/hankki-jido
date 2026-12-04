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
    food: string
    review: string
    tags:string[]
    liked: boolean 
}

export const stores: Store[] = [
    { id: "halmae", name: "할매국밥", categoryId: "hansik", categoryName: "한식", rating: 4.8, reviewCount: 412, image: "/store/halmae.png", status: "open", area: "동성로", food: "국밥", review: "국물이 진하고 고기가 넉넉해요. 회전이 빨라서 오래 안 기다려요.", tags: ["혼밥", "주차 가능"], liked: true },
    { id: "ongi", name: "온기라멘", categoryId: "ilsik", categoryName: "일식", rating: 4.7, reviewCount: 287, image: "/store/ongi.png", status: "open", area: "동성로", food: "라멘", review: "돈코츠 국물이 진하고 차슈가 두툼해요.", tags: ["혼밥", "웨이팅"], liked: true },
    { id: "hong", name: "홍반점", categoryId: "jungsik", categoryName: "중식", rating: 4.7, reviewCount: 254, image: "/store/hong.png", status: "break", area: "동성로", food: "짜장면", review: "탕수육 바삭함이 오래가요. 짜장도 안 달아서 좋아요.", tags: ["단체석", "배달 가능"], liked: false },
    { id: "mido", name: "미도파스타", categoryId: "yangsik", categoryName: "양식", rating: 4.6, reviewCount: 231, image: "/store/mido.png", status: "open", area: "동성로", food: "파스타", review: "크림 파스타가 꾸덕하고 분위기가 좋아서 데이트로 딱이에요.", tags: ["데이트", "예쁜 인테리어"], liked: true },
    { id: "golmok", name: "골목떡볶이", categoryId: "bunsik", categoryName: "분식", rating: 4.6, reviewCount: 221, image: "/store/golmok.png", status: "soon", area: "동성로", food: "떡볶이", review: "옛날 떡볶이 맛 그대로예요. 튀김 찍어 먹으면 최고.", tags: ["혼밥", "1만원 이하"], liked: false },
    { id: "dongne", name: "동네화덕", categoryId: "gogi", categoryName: "고기", rating: 4.5, reviewCount: 198, image: "/store/dongne.png", status: "open", area: "동성로", food: "삼겹살", review: "숯불 향이 진하고 직원분이 직접 구워줘요.", tags: ["단체석", "주차 가능"], liked: true },
    { id: "haru", name: "하루케이크", categoryId: "cafe", categoryName: "카페·디저트", rating: 4.5, reviewCount: 176, image: "/store/haru.png", status: "open", area: "동성로", food: "케이크", review: "딸기 생크림 케이크가 많이 달지 않아서 좋아요.", tags: ["포장 가능", "예쁜 인테리어"], liked: true },
    { id: "dalbam", name: "달밤포차", categoryId: "beer", categoryName: "술집", rating: 4.4, reviewCount: 143, image: "/store/dalbam.png", status: "closed", area: "동성로", food: "포차", review: "안주 양이 많고 늦게까지 해서 2차로 좋아요.", tags: ["단체석", "늦게까지"], liked: false },
    { id: "sodam", name: "소담식당", categoryId: "hansik", categoryName: "한식", rating: 4.7, reviewCount: 198, image: "/store/sodam.png", status: "break", area: "동성로", food: "백반", review: "반찬이 매일 바뀌어서 질리지 않아요.", tags: ["혼밥", "1만원 이하"], liked: false },
    { id: "gohyang", name: "고향순두부", categoryId: "hansik", categoryName: "한식", rating: 4.6, reviewCount: 167, image: "/store/gohyang.png", status: "soon", area: "동성로", food: "찌개", review: "순두부가 고소하고 양이 넉넉해요.", tags: ["단체석", "주차 가능"], liked: false },
    { id: "myeongga", name: "명가불고기", categoryId: "hansik", categoryName: "한식", rating: 4.6, reviewCount: 143, image: "/store/myeongga.png", status: "open", area: "동성로", food: "불고기", review: "달달한 양념에 고기가 부드러워요.", tags: ["단체석", "주차 가능"], liked: false },
    { id: "dongseongro", name: "동성로국밥집", categoryId: "hansik", categoryName: "한식", rating: 4.4, reviewCount: 98, image: "/store/dongseongro.png", status: "closed", area: "동성로", food: "국밥", review: "새벽까지 해서 해장하러 가기 딱 좋아요.", tags: ["혼밥", "24시"], liked: false },
    { id: "jangteo", name: "장터순대국밥", categoryId: "hansik", categoryName: "한식", rating: 4.3, reviewCount: 76, image: "/store/jangteo.png", status: "open", area: "동성로", food: "순대국밥", review: "순대가 직접 만든 거라 쫄깃해요.", tags: ["혼밥", "포장 가능"], liked: false },
]

export const statusText: Record<StoreStatus, string> = {
    open: "영업중",
    break: "브레이크 타임",
    soon: "30분 후 오픈",
    closed: "영업 종료",
}

/* 사용자 */

export const user = {
    nickname: "닉네임",
    profile: "/icon/profileIcon.png",
    reviewCount: 12,
    recentCount: 20,
}