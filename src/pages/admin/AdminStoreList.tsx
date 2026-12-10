//가게 목록 (수정·삭제 버튼)

import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { adminLogout } from "./adminAuth"

// 서버가 돌려주는 가게 한 줄의 모양
type AdminStore = {
  id: number
  name: string
  category: string
  sub_category: string | null
  address: string
}

const PAGE_SIZE = 20 // 서버가 한 번에 주는 개수와 같게

export default function AdminStoreList() {
  const [stores, setStores] = useState<AdminStore[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  // 관리자 로그아웃
  async function logout() {
    await adminLogout()
    navigate("/admin/login", { replace: true })
  }  

  // 가게 목록 불러오기 (위치 없이 요청 → 번호순)
  async function load(nextPage: number) {
    setLoading(true)
    const res = await fetch(`/api/stores?page=${nextPage}`)
    const data = await res.json()
    setStores((prev) => (nextPage === 1 ? data.items : [...prev, ...data.items]))
    setHasMore(data.items.length === PAGE_SIZE) // 20개보다 적게 오면 마지막 페이지
    setPage(nextPage)
    setLoading(false)
  }

  // 화면이 처음 열릴 때 1페이지 불러오기
  useEffect(() => {
    load(1)
  }, [])

  // 가게 삭제
  async function remove(store: AdminStore) {
    const ok = confirm(`'${store.name}'을(를) 삭제할까요?\n메뉴·리뷰·찜도 함께 삭제돼요.`)
    if (!ok) return

    const res = await fetch(`/api/admin/stores/${store.id}`, { method: "DELETE" })
    if (!res.ok) {
      alert("삭제하지 못했어요")
      return
    }
    setStores((prev) => prev.filter((s) => s.id !== store.id)) // 화면에서도 빼기
  }

  return (
    <div style={{ maxWidth: 960, margin: "40px auto", padding: "0 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>관리자 · 가게 목록</h1>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <Link to="/admin/stores/new">+ 가게 등록</Link>
          <button onClick={logout}>로그아웃</button>
        </div>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 16 }}>
        <thead>
          <tr style={{ borderBottom: "2px solid #ddd", textAlign: "left" }}>
            <th>번호</th>
            <th>이름</th>
            <th>카테고리</th>
            <th>주소</th>
            <th>관리</th>
          </tr>
        </thead>
        <tbody>
          {stores.map((store) => (
            <tr key={store.id} style={{ borderBottom: "1px solid #eee" }}>
              <td>{store.id}</td>
              <td>{store.name}</td>
              <td>
                {store.category}
                {store.sub_category ? ` · ${store.sub_category}` : ""}
              </td>
              <td>{store.address}</td>
              <td>
                <Link to={`/admin/stores/${store.id}`}>수정</Link>{" "}
                <button onClick={() => remove(store)}>삭제</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {stores.length === 0 && !loading && <p>등록된 가게가 없어요.</p>}

      {hasMore && stores.length > 0 && (
        <button onClick={() => load(page + 1)} disabled={loading} style={{ marginTop: 16 }}>
          {loading ? "불러오는 중..." : "더 보기"}
        </button>
      )}
    </div>
  )
}