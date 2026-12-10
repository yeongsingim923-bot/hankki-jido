import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { adminLogin } from "./adminAuth"

// 관리자 로그인 화면 (주소 /admin/login, 관리자만 쓰는 화면이라 간단하게)
export default function AdminLogin() {
  const navigate = useNavigate()
  const [id, setId] = useState("")
  const [password, setPassword] = useState("")
  const [message, setMessage] = useState("")

  async function login(e: React.FormEvent) {
    e.preventDefault() // 폼 제출 시 페이지가 새로 고쳐지지 않게
    const error = await adminLogin(id.trim(), password)
    if (error) {
      setMessage(error)
      return
    }
    window.location.replace("/admin") // 화면을 새로 불러오며 이동 (로그인 상태를 확실히 다시 읽기)
  }

  const row = { display: "flex", gap: 8, alignItems: "center", marginBottom: 8 } as const

  return (
    <div style={{ maxWidth: 360, margin: "80px auto", padding: "0 16px" }}>
      <h1>관리자 로그인</h1>
      {message && <p style={{ color: "#C20000" }}>{message}</p>}
      <form onSubmit={login}>
        <div style={row}>
          <label style={{ width: 70 }}>아이디</label>
          <input value={id} autoComplete="username" onChange={(e) => setId(e.target.value)} />
        </div>
        <div style={row}>
          <label style={{ width: 70 }}>비밀번호</label>
          <input
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit">로그인</button>
      </form>
    </div>
  )
}