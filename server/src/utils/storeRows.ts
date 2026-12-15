import type { Request } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { DEFAULT_ADONG_CD, getRegionStores, getStore, isAdongCd, type ApiStore } from "./storeApi";
import { getRegionStats, NO_STATS, type Stats } from "./storeStats";

// 지금 보고 있는 지역 (행정동 코드)
//   ?area=27110565 를 보내면 그 지역, 아니면 로그인 회원의 기본 지역, 그것도 없으면 성내1동
export async function resolveArea(req: Request): Promise<string> {
  if (isAdongCd(req.query.area)) return req.query.area;
  if (req.session.memberId) {
    const [rows] = await db.query<RowDataPacket[]>("SELECT default_adong_cd FROM members WHERE id = ?", [
      req.session.memberId,
    ]);
    if (rows[0]?.default_adong_cd) return String(rows[0].default_adong_cd);
  }
  return DEFAULT_ADONG_CD;
}

// 가게 번호로 가게 모으기 (마이페이지: 지역과 상관없이 내 리뷰 · 찜 · 최근 본 가게 전부)
//   상권정보 API는 1초에 보낼 수 있는 요청 수가 정해져 있어서 가게마다 따로 묻지 않아요
//   ① 리뷰 · 찜이 있는 가게는 store_stats에 지역 코드가 있어요 → 지역 목록을 지역마다 한 번씩 (6시간 기억, 목록 화면과 같이 써요)
//   ② 그래도 못 찾은 가게(찜 · 리뷰 없이 최근에 본 가게 등)만 하나씩 차례로 물어봐요
//   상권정보에서 없어진 가게(폐업 등)는 빠져요
export async function getStoresByIds(ids: string[]): Promise<Map<string, ApiStore>> {
  const unique = [...new Set(ids)];
  const result = new Map<string, ApiStore>();
  if (unique.length === 0) return result;

  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT DISTINCT adong_cd FROM store_stats WHERE store_id IN (?) AND adong_cd IS NOT NULL",
    [unique]
  );
  const wanted = new Set(unique);
  for (const row of rows) {
    for (const store of await getRegionStores(String(row.adong_cd))) {
      if (wanted.has(store.id)) result.set(store.id, store);
    }
  }
  for (const id of unique) {
    if (result.has(id)) continue;
    try {
      const store = await getStore(id); // 차례로 (한꺼번에 보내지 않아요)
      if (store) result.set(id, store);
    } catch (err) {
      console.error("가게 하나 불러오기 실패", id, err instanceof Error ? err.message : err); // 이 가게만 빼고 보여 줘요
    }
  }
  return result;
}

// 여러 지역에 흩어진 가게들의 숫자 (별점 · 랭킹 · 리뷰 수 · 찜 수): 가게마다 자기 지역 기준
export async function getStatsForStores(stores: ApiStore[]): Promise<Map<string, Stats>> {
  const regions = [...new Set(stores.map((s) => s.adongCd))];
  const result = new Map<string, Stats>();
  for (const code of regions) {
    // 지역마다 차례로 (매주 계산하지 않는 지역은 상권정보를 다시 읽을 수 있어서 한꺼번에 보내지 않아요)
    for (const [id, stats] of await getRegionStats(code)) result.set(id, stats);
  }
  return result;
}

// 두 좌표 사이 거리 (미터)
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}

// 가게 줄에 우리 DB 정보(찜 여부 · 대표 사진 · 대표 리뷰 · 1만원 이하 메뉴)를 붙여 화면에 보낼 모양으로
//   영업시간 · 혼밥 같은 정보는 상권정보 API에 없어서 비워 둬요
export async function toRows(
  stores: ApiStore[],
  stats: Map<string, Stats>,
  memberId: number | null,
  extra: (store: ApiStore) => Record<string, unknown> = () => ({})
) {
  if (stores.length === 0) return [];
  const ids = stores.map((s) => s.id);

  const [favorites] = memberId
    ? await db.query<RowDataPacket[]>("SELECT store_id FROM favorites WHERE member_id = ? AND store_id IN (?)", [
        memberId,
        ids,
      ])
    : [[] as RowDataPacket[]];
  const [photos] = await db.query<RowDataPacket[]>(
    `SELECT store_id, photo_id FROM store_photos sp
      WHERE store_id IN (?) AND sort_order = (SELECT MIN(sort_order) FROM store_photos WHERE store_id = sp.store_id)`,
    [ids]
  );
  const [reviews] = await db.query<RowDataPacket[]>(
    `SELECT store_id, content FROM (
       SELECT store_id, content,
              ROW_NUMBER() OVER (PARTITION BY store_id ORDER BY rating DESC, created_at DESC, id DESC) AS n
         FROM reviews WHERE store_id IN (?)
     ) t WHERE n = 1`,
    [ids]
  );
  const [cheap] = await db.query<RowDataPacket[]>(
    "SELECT DISTINCT store_id FROM menus WHERE store_id IN (?) AND price <= 10000",
    [ids]
  );

  const liked = new Set(favorites.map((r) => String(r.store_id)));
  const photoOf = new Map(photos.map((r) => [String(r.store_id), Number(r.photo_id)]));
  const reviewOf = new Map(reviews.map((r) => [String(r.store_id), String(r.content)]));
  const cheapSet = new Set(cheap.map((r) => String(r.store_id)));

  return stores.map((store) => {
    const s = stats.get(store.id) ?? NO_STATS;
    return {
      id: store.id,
      name: store.name,
      category: store.category,
      sub_category: store.sub_category,
      address: store.address,
      area: store.area,
      lat: store.lat,
      lng: store.lng,
      avg_rating: s.avg_rating,
      review_count: s.review_count,
      favorite_count: s.favorite_count,
      rank_in_category: s.rank_in_category,
      is_favorite: liked.has(store.id) ? 1 : 0,
      main_photo_id: photoOf.get(store.id) ?? null,
      main_review: reviewOf.get(store.id) ?? null,
      businessStatus: null, // 영업시간 정보 없음
      tags: cheapSet.has(store.id) ? ["1만원 이하"] : [],
      ...extra(store),
    };
  });
}
