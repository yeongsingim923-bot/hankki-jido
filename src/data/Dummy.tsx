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

// permanent(폐업) · temporary(임시 휴업) · unknown(정보 없음) · checking(확인 중)은 구글 영업시간용 (B 추가)
export type StoreStatus = "open" | "break" | "soon" | "closed" | "permanent" | "temporary" | "unknown" | "checking"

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
    permanent: "폐업",
    temporary: "임시 휴업",
    unknown: "정보 없음",
    checking: "확인 중",
}

/* 사용자 */

export const user = {
    nickname: "닉네임",
    profile: "/icon/profileIcon.png",
    reviewCount: 12,
    recentCount: 20,
    provider: "카카오",
    email: "hankki***@kakao.com",
}

/* 내 리뷰 */

export type MyReview = {
    id: string
    storeId: string
    rating: number
    date: string
    content: string
    images: string[]
}

export const myReviews: MyReview[] = [
    { id: "r1", storeId: "mido", rating: 4, date: "2026.11.24", content: "크림 파스타가 꾸덕하고 면 익힘이 딱 좋았어요. 창가 자리 분위기가 예뻐서 데이트로 오기 좋아요.", images: ["/review/mido.png"] },
    { id: "r2", storeId: "halmae", rating: 5, date: "2026.11.18", content: "할매국밥은 동성로 갈 때마다 들르는 단골집이에요. 국물이 뽀얗고 진한데 느끼하지 않아서 끝까지 다 마시게 돼요. 고기도 얇게 썬 게 아니라 두툼하게 들어가 있어서 씹는 맛이 좋아요. 깍두기는 살짝 달달한 편인데 국밥이랑 같이 먹으면 딱 맞아요. 다음엔 부모님 모시고 수육도 꼭 먹어보려고요.", images: ["/review/halmae.png"] },
    { id: "r3", storeId: "ongi", rating: 4.5, date: "2026.11.09", content: "돈코츠 국물이 진하고 차슈가 두툼해요. 점심엔 줄이 조금 있지만 회전이 빨라서 10분 안에 앉았어요.", images: ["/review/ongi.png"] },
]

/* 최근 본 가게 (최근 순서대로 id) */

export const recentIds: string[] = ["mido", "halmae", "ongi", "dongne", "haru", "dalbam"]

/* 가게 상세 (할매국밥) */

export const storeDetail = {
    ranking: "동성로 한식 랭킹 1위",
    likeCount: "1.2천",
    photoCount: 12,
    photos: [
        "/detail/halmae/main.png",
        "/detail/halmae/photo1.png",
        "/detail/halmae/photo2.png",
        "/detail/halmae/photo3.png",
        "/detail/halmae/photo4.png",
    ],
    hours: "09:00 - 21:00",
    breakTime: "15:00 - 17:00",
    holiday: "매주 월요일",
    phone: "053-000-0000",
    parking: "가게 앞 3대",
    waiting: "점심 평균 10분",
    address: "대구 중구 동성로 2길 15",
    menus: [
        { name: "돼지국밥", desc: "대표 메뉴", price: "9,000원", image: "/detail/halmae/menu1.png" },
        { name: "순대국밥", desc: "대표 메뉴", price: "9,000원", image: "/detail/halmae/menu2.png" },
        { name: "섞어국밥", desc: "고기 + 순대", price: "9,500원", image: "/detail/halmae/menu3.png" },
        { name: "수육", desc: "2인 기준", price: "18,000원", image: "/detail/halmae/menu4.png" },
    ],
    sideMenus: [
        { name: "순대 (소)", price: "12,000원" },
        { name: "공기밥", price: "1,000원" },
        { name: "국수사리", price: "2,000원" },
        { name: "음료", price: "2,000원" },
    ],
    ratingCount: [
        { score: 5, count: 300 },
        { score: 4, count: 90 },
        { score: 3, count: 12 },
        { score: 2, count: 6 },
        { score: 1, count: 4 },
    ],
    reviews: [
        { id: "d1", nickname: "국밥 요정", rating: 4.5, date: "2026.11.18", content: "국물이 진하고 고기가 넉넉해요. 점심엔 줄이 조금 있지만 회전이 빨라서 10분 안에 앉았어요." },
        { id: "d2", nickname: "동성로 직장인", rating: 4, date: "2026.11.12", content: "깍두기가 맛있고 혼밥하기 편해요. 다만 주차는 자리가 적어서 근처 공영주차장을 이용했어요." },
        { id: "d3", nickname: "해장전문가", rating: 5, date: "2026.11.08", content: "술 마신 다음 날 무조건 여기예요. 국물 한 숟갈에 속이 풀려요." },
        { id: "d4", nickname: "대구토박이", rating: 3, date: "2026.11.02", content: "맛은 괜찮은데 예전보다 고기 양이 조금 줄어든 느낌이에요." },
        { id: "d5", nickname: "맛탐험가", rating: 5, date: "2026.10.27", content: "수육이 부드럽고 새우젓이랑 잘 어울려요. 부모님 모시고 오기 좋아요." },
    ],
}