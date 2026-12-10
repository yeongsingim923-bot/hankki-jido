// 관리자 로그인 API (관리자 화면에서만 써요)

// 지금 관리자로 로그인했는지
export async function checkAdmin() {
  const res = await fetch("/api/admin/auth/me", { cache: "no-store" })
  if (!res.ok) return false
  const data: { isAdmin: boolean } = await res.json()
  return data.isAdmin
}

// 로그인 (성공하면 null, 실패하면 안내 문구)
export async function adminLogin(id: string, password: string) {
  const res = await fetch("/api/admin/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, password }),
  })
  if (res.ok) return null
  const data = await res.json().catch(() => ({}))
  return (data.message as string) ?? "로그인하지 못했어요"
}

// 로그아웃
export async function adminLogout() {
  await fetch("/api/admin/auth/logout", { method: "POST" })
}