// 별점 숫자 → 별 이미지 5개
export function getStars(rating: number) {
    return [1, 2, 3, 4, 5].map((n) => {
        if (rating >= n) return "/icon/starIcon.png"
        if (rating >= n - 0.5) return "/icon/starHalfIcon.png"
        return "/icon/starEmptyIcon.png"
    })
}