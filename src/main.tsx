import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import "./css/common.css"

// 라우터: 리뷰 쓰기 화면에서 브라우저 "뒤로 가기"도 막으려면(useBlocker) 이 방식이 필요해요
//   주소 연결은 지금처럼 App.tsx의 <Routes>에서 해요 (모든 주소를 App으로 보냄)
//   ※ 배포할 때 하위 폴더에 올리면 basename을 여기 옵션에 넣기
const router = createBrowserRouter([{ path: "*", element: <App /> }])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
