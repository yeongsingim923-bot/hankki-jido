// 검색: 검색 결과 · 연관 검색어 · 지금 많이 찾는 검색어 · 내 최근 검색어
import type { Store } from "../data/Dummy"
import { getArea, rememberArea, type Position } from "./regions"
import { toStore, type StoreRow } from "./stores"

export type SearchSort = "accuracy" | "distance" | "rating"
export type SearchItem = { store: Store; address: string; distance: number | null }

// 지금 고른 지역 (지역 코드 · 현재 위치 좌표)
function areaQuery(): Record<string, string> {
  const area = getArea()
  const query: Record<string, string> = {}
  if (area) {
    query.area = area.code
    if (area.lat != null && area.lng != null) {
      query.lat = String(area.lat)
      query.lng = String(area.lng)
    }
  }
  return query
}

// 검색 결과 20개씩: GET /api/stores?q=국밥&sort=accuracy&page=1
//   지금 고른 지역 안에서 가게 이름 · 세부 업종 · 메뉴 · 주소로 찾아요
//   log: false면 검색 기록을 남기지 않아요 (정렬만 바꿔 다시 불러올 때, 인기 검색어가 부풀지 않게)
//   pos: 내 위치 (거리 순일 때). 주면 결과마다 거리가 와요
export async function searchStores(q: string, sort: SearchSort, page: number, log: boolean, pos?: Position | null) {
  const query: Record<string, string> = { ...areaQuery(), q, sort, page: String(page) }
  if (pos) {
    query.lat = String(pos.lat)
    query.lng = String(pos.lng)
  }
  if (!log) query.log = "0"
  const res = await fetch(`/api/stores?${new URLSearchParams(query)}`)
  if (!res.ok) throw new Error("검색하지 못했어요")
  const data: {
    total: number
    region: { code: string; name: string | null }
    items: (StoreRow & { address?: string; distance?: number | null })[]
  } = await res.json()
  if (data.region.name) rememberArea({ code: data.region.code, name: data.region.name })
  return {
    total: data.total,
    region: data.region,
    items: data.items.map((row): SearchItem => ({ store: toStore(row), address: row.address ?? "", distance: row.distance ?? null })),
  }
}

// 연관 검색어 (없어도 되는 정보라 실패하면 빈 목록)
export async function fetchRelated(q: string): Promise<string[]> {
  try {
    const res = await fetch(`/api/search/related?${new URLSearchParams({ ...areaQuery(), q })}`)
    if (!res.ok) return []
    return (await res.json()).items ?? []
  } catch {
    return []
  }
}

// 검색어 자동 완성 (검색창에 치는 동안): 가게 이름이면 storeId가 있어요 (12-14)
export type Suggestion = { text: string; type: "store" | "word"; storeId?: string }

export async function fetchSuggest(q: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const res = await fetch(`/api/search/suggest?${new URLSearchParams({ ...areaQuery(), q })}`, { signal })
  if (!res.ok) return []
  return (await res.json()).items ?? []
}

// 지금 많이 찾는 검색어 1~10위 (prevRank: 그 전 24시간 순위, null이면 새로 들어옴)
export type PopularKeyword = { rank: number; keyword: string; prevRank: number | null }

export async function fetchPopular(): Promise<{ baseTime: string; items: PopularKeyword[] }> {
  const res = await fetch("/api/search/popular")
  if (!res.ok) throw new Error("인기 검색어를 불러오지 못했어요")
  return res.json()
}

// 내 최근 검색어 (로그인 안 했으면 null)
export async function fetchRecentKeywords(): Promise<string[] | null> {
  const res = await fetch("/api/search/recent")
  if (res.status === 401) return null
  if (!res.ok) throw new Error("최근 검색어를 불러오지 못했어요")
  const data: { items: { keyword: string }[] } = await res.json()
  return data.items.map((item) => item.keyword)
}

// 최근 검색어 지우기: keyword가 없으면 전체
export async function removeRecentKeyword(keyword?: string) {
  const url = keyword ? `/api/search/recent/${encodeURIComponent(keyword)}` : "/api/search/recent"
  const res = await fetch(url, { method: "DELETE" })
  return res.ok
}

// 거리 글자: 950 → "950m", 1234 → "1.2km"
export function distanceText(m: number | null) {
  if (m == null) return ""
  return m < 1000 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(1)}km`
}
