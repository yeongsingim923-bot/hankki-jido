import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// 사이트를 올릴 위치: 기본은 맨 위(/). 하위 폴더에 올릴 때는 빌드할 때 VITE_BASE=/hankki-jido/ 처럼 줘요
//   deploy/make.mjs가 카페24용으로 빌드할 때 넣어 줘요. 개발(npm run dev)은 그대로 /
const base = process.env.VITE_BASE || '/'

// 하위 폴더 빌드에서 코드 안의 "/icon/..." · "/api/..." 같은 주소 앞에 폴더 이름을 붙여요
//   화면 코드는 그대로 두고(개발 · 맨 위 배포는 바뀌는 것 없음), 빌드 결과에만 붙어요
//   - 사진 · 아이콘: public 폴더의 파일 주소 ("/icon/starIcon.png" → "/hankki-jido/icon/starIcon.png")
//   - 서버 요청: "/api/..." 로 시작하는 주소
//   화면 이동 주소("/store/...")는 라우터(basename)가 붙여서 여기서는 건드리지 않아요
function prefixPaths(): Plugin {
  const folders = 'icon|logo|category|detail|review|store'
  const asset = new RegExp(`(["'\`])/((?:${folders})/[^"'\`\\s]*?\\.(?:png|svg|jpe?g|webp|gif))\\1`, 'g')
  const api = /(["'`])\/api\//g
  return {
    name: 'hankki-prefix-paths',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (base === '/' || !/\/src\/.*\.(ts|tsx)$/.test(id)) return null
      const next = code.replace(asset, (_m, q, p) => `${q}${base}${p}${q}`).replace(api, (_m, q) => `${q}${base}api/`)
      return next === code ? null : { code: next, map: null }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [prefixPaths(), react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3000',   // /api로 시작하는 요청은 서버(3000)로 넘김
    },
  },
})
