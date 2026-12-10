// 찜하기 · 찜 취소 (로그인 필요)
// 결과: "ok" 성공, "login" 로그인 안 함, "error" 그 밖의 실패
export async function setFavorite(storeId: string, liked: boolean) {
  const res = await fetch(`/api/favorites/${storeId}`, { method: liked ? "PUT" : "DELETE" })
  if (res.status === 401) return "login"
  return res.ok ? "ok" : "error"
}