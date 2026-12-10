import { useEffect, useState, type ReactNode } from "react"
import { Navigate } from "react-router-dom"
import { checkAdmin } from "./adminAuth"

// 관리자 화면 감싸기: 관리자 로그인을 안 했으면 /admin/login 으로 보내요
export default function RequireAdmin({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"checking" | "ok" | "no">("checking")

  useEffect(() => {
    checkAdmin()
      .then((isAdmin) => setState(isAdmin ? "ok" : "no"))
      .catch(() => setState("no"))
  }, [])

  if (state === "checking") return null // 확인하는 동안 잠깐 빈 화면
  if (state === "no") return <Navigate to="/admin/login" replace />
  return <>{children}</>
}