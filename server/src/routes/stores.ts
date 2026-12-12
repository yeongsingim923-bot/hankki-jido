import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { saveSearchLog } from "./search";
import { saveRecentView } from "./recentViews";
import { getRegionStores, getStore, StoreApiError, type ApiStore } from "../utils/storeApi";
import { getRegionStats, NO_STATS } from "../utils/storeStats";
import { distanceM, resolveArea, toRows } from "../utils/storeRows";
import { getGoogleInfo, GoogleError } from "../utils/googlePlaces";

// 가게 정보는 상권정보 API에서 지역(행정동)별로 받아오고, 평점 · 리뷰 · 찜은 우리 DB에서 붙여요 (기술 의사결정 기록 014)
export const storesRouter = Router();

// 상권정보 API가 안 될 때는 502로 알려요
function apiFailed(res: any, err: unknown) {
  if (err instanceof StoreApiError) {
    console.error(err.message);
    res.status(502).json({ message: "가게 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요" });
    return true;
  }
  return false;
}

// ① 가게 목록 · 검색
//   GET /api/stores?area=27110565&category=한식&q=국밥&sort=rank&lat=35.869&lng=128.596&page=1
//   lat · lng: 거리 기준 위치 (안 보내면 지역 가운데 기준)
//   area : 행정동 코드 (안 보내면 로그인 회원의 기본 지역, 없으면 성내1동)
//   q    : 검색어 (가게 이름 · 세부 업종 · 메뉴 이름 · 주소에서 찾아요, 지금 지역 안에서)
//   log  : 0이면 검색 기록을 남기지 않아요 (정렬만 바꿔 다시 불러올 때, 인기 검색어 중복 방지)
//   sort : rank(랭킹순) · rating(평점순) · distance(거리순) · accuracy(정확도순)
//          안 보내면 → 검색어가 있으면 정확도순, 아니면 랭킹순
const SORTS = ["distance", "rating", "rank", "accuracy"];

storesRouter.get("/", async (req, res) => {
  const lat = req.query.lat === undefined ? NaN : Number(req.query.lat);
  const lng = req.query.lng === undefined ? NaN : Number(req.query.lng);
  const hasLocation = !Number.isNaN(lat) && !Number.isNaN(lng);
  const category = typeof req.query.category === "string" ? req.query.category : null;
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = 20;
  const memberId = req.session.memberId ?? null;

  const sort = typeof req.query.sort === "string" ? req.query.sort : q ? "accuracy" : "rank";
  if (!SORTS.includes(sort)) {
    res.status(400).json({ message: "정렬 기준이 올바르지 않아요" });
    return;
  }
  if (sort === "accuracy" && !q) {
    res.status(400).json({ message: "정확도순은 검색어가 필요해요" });
    return;
  }

  const area = await resolveArea(req);
  let stores: ApiStore[];
  try {
    stores = await getRegionStores(area);
  } catch (err) {
    if (apiFailed(res, err)) return;
    throw err;
  }

  // 거리 기준점: 보낸 위치, 없으면 지역 가게들의 가운데 (동 이름으로 지역을 고른 경우)
  const origin = hasLocation
    ? { lat, lng }
    : stores.length
      ? {
          lat: stores.reduce((sum, s) => sum + s.lat, 0) / stores.length,
          lng: stores.reduce((sum, s) => sum + s.lng, 0) / stores.length,
        }
      : { lat: 0, lng: 0 };

  if (q && page === 1 && req.query.log !== "0") await saveSearchLog(q, memberId);

  // 거르기: 카테고리 · 검색어 (메뉴 이름은 우리 DB에 등록된 메뉴에서)
  let list = category ? stores.filter((s) => s.category === category) : stores;
  if (q) {
    const word = q.toLowerCase();
    const [menuHits] = await db.query<RowDataPacket[]>(
      "SELECT DISTINCT store_id FROM menus WHERE name LIKE ?",
      [`%${q.replace(/[\\%_]/g, "\\$&")}%`]
    );
    const menuSet = new Set(menuHits.map((r) => String(r.store_id)));
    list = list.filter(
      (s) =>
        s.name.toLowerCase().includes(word) ||
        s.sub_category.toLowerCase().includes(word) ||
        menuSet.has(s.id) ||
        s.address.toLowerCase().includes(word)
    );
  }

  // 정렬 (평점 · 랭킹은 우리 DB 숫자, 리뷰가 없는 가게는 뒤로)
  const stats = await getRegionStats(area);
  const st = (s: ApiStore) => stats.get(s.id) ?? NO_STATS;
  const dist = (s: ApiStore) => distanceM(origin.lat, origin.lng, s.lat, s.lng);
  const tie = (a: ApiStore, b: ApiStore) => dist(a) - dist(b) || a.name.localeCompare(b.name, "ko");
  const score = (s: ApiStore) => {
    const n = s.name.toLowerCase();
    const w = q.toLowerCase();
    return n === w ? 0 : n.startsWith(w) ? 1 : n.includes(w) ? 2 : s.sub_category.toLowerCase().includes(w) ? 3 : 4;
  };
  const sorters: Record<string, (a: ApiStore, b: ApiStore) => number> = {
    distance: tie,
    rating: (a, b) =>
      st(b).avg_rating - st(a).avg_rating || st(b).review_count - st(a).review_count || tie(a, b),
    rank: (a, b) =>
      (st(a).rank_in_category ?? Infinity) - (st(b).rank_in_category ?? Infinity) ||
      st(b).avg_rating - st(a).avg_rating ||
      st(b).review_count - st(a).review_count ||
      tie(a, b),
    accuracy: (a, b) => score(a) - score(b) || tie(a, b),
  };
  list = [...list].sort(sorters[sort]);

  const pageItems = list.slice((page - 1) * size, page * size);
  const items = await toRows(pageItems, stats, memberId, (s) => ({ distance: hasLocation ? dist(s) : null }));

  res.json({
    page,
    total: list.length,
    region: { code: area, name: stores[0]?.area ?? null },
    items,
  });
});

// ③ 구글 사진 · 영업시간: GET /api/stores/MA0101.../google?photos=1&width=400&hours=1
//   photos: 사진 몇 장 (0~5) · width: 사진 폭(px) · hours: 1이면 영업시간도
//   구글에서 못 찾은 가게 · 키가 없을 때는 { found: false }
//   (목록 카드는 화면에 보일 때만 부르고, 상세는 우리 사진이 없을 때만 사진을 달라고 해요)
storesRouter.get("/:id/google", async (req, res) => {
  const photos = Math.min(5, Math.max(0, Number(req.query.photos) || 0));
  const width = Math.min(1600, Math.max(100, Number(req.query.width) || 800));
  const hours = req.query.hours === "1";
  let store: ApiStore | null;
  try {
    store = await getStore(req.params.id);
  } catch (err) {
    if (apiFailed(res, err)) return;
    throw err;
  }
  if (!store) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }
  try {
    res.json(await getGoogleInfo(store, { photos, width, hours }));
  } catch (err) {
    if (!(err instanceof GoogleError)) throw err;
    console.error(err.message);
    res.status(502).json({ message: "구글 정보를 불러오지 못했어요" });
  }
});

// ② 가게 상세: GET /api/stores/MA0101...
storesRouter.get("/:id", async (req, res) => {
  const id = req.params.id;
  let store: ApiStore | null;
  try {
    store = await getStore(id);
  } catch (err) {
    if (apiFailed(res, err)) return;
    throw err;
  }
  if (!store) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }

  if (req.session.memberId) await saveRecentView(req.session.memberId, id);

  const stats = await getRegionStats(store.adongCd);
  const [row] = await toRows([store], stats, req.session.memberId ?? null);
  const s = stats.get(id) ?? NO_STATS;

  const [menus] = await db.query<RowDataPacket[]>(
    `SELECT id, name, price, description, photo_id, is_main FROM menus WHERE store_id = ? ORDER BY sort_order`,
    [id]
  );
  const [photos] = await db.query<RowDataPacket[]>(
    `SELECT photo_id FROM store_photos WHERE store_id = ? ORDER BY sort_order`,
    [id]
  );

  res.json({
    ...row,
    phone: null,
    hours: null,
    parking_info: null,
    waiting_info: null,
    rating_dist: s.rating_dist,
    menus,
    photoIds: photos.map((p) => p.photo_id),
  });
});
