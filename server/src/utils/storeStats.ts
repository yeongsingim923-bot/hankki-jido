import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { DEFAULT_ADONG_CD, getStore, type ApiStore } from "./storeApi";

// 가게별로 우리 서비스에서 생긴 숫자 (store_stats 표)
//   리뷰 수 · 찜 수: 바로 반영
//   평균 별점 · 별점 현황 · 랭킹:
//     기본 지역(성내1동 + 로그인 회원들이 고른 기본 지역) → 매주 월요일 0시에 계산해서 저장 (일주일 고정)
//     그 밖의 지역 → 열 때마다 계산 (저장하지 않음)

export type Stats = {
  avg_rating: number;
  rating_dist: Record<string, number> | null;
  rank_in_category: number | null;
  review_count: number;
  favorite_count: number;
};

const EMPTY_DIST = { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 };

// 리뷰 · 찜이 처음 생길 때 가게 줄을 만들어요 (지역 · 카테고리는 상권정보 API에서)
//   가게를 찾을 수 없으면 null
export async function ensureStats(storeId: string): Promise<ApiStore | null> {
  const store = await getStore(storeId);
  if (!store) return null;
  await db.query(
    `INSERT INTO store_stats (store_id, adong_cd, category) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE adong_cd = VALUES(adong_cd), category = VALUES(category)`,
    [store.id, store.adongCd, store.category]
  );
  return store;
}

// 매주 계산해서 저장하는 지역인가요? (기본 지역 성내1동 또는 로그인 회원의 기본 지역)
export async function isWeeklyRegion(adongCd: string) {
  if (adongCd === DEFAULT_ADONG_CD) return true;
  const [rows] = await db.query<RowDataPacket[]>("SELECT 1 FROM members WHERE default_adong_cd = ? LIMIT 1", [adongCd]);
  return rows.length > 0;
}

export async function weeklyRegions(): Promise<string[]> {
  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT DISTINCT default_adong_cd AS cd FROM members WHERE default_adong_cd IS NOT NULL"
  );
  return [...new Set([DEFAULT_ADONG_CD, ...rows.map((r) => String(r.cd))])];
}

// 지역의 평균 별점 · 별점 현황 · 랭킹을 지금 리뷰로 계산 (리뷰가 있는 가게만 나와요)
//   랭킹: 최근 3개월 리뷰로 "평균 별점 × 리뷰 수" 점수를 내고, 같은 지역 · 같은 카테고리 안에서 순위
async function calcRegion(adongCd: string) {
  const [ratings] = await db.query<RowDataPacket[]>(
    `SELECT s.store_id, ROUND(AVG(r.rating), 1) AS avg_rating,
            JSON_OBJECT('5', SUM(r.rating = 5), '4', SUM(r.rating = 4), '3', SUM(r.rating = 3),
                        '2', SUM(r.rating = 2), '1', SUM(r.rating = 1)) AS rating_dist
       FROM store_stats s
       JOIN reviews r ON r.store_id = s.store_id
      WHERE s.adong_cd = ?
      GROUP BY s.store_id`,
    [adongCd]
  );
  const [ranks] = await db.query<RowDataPacket[]>(
    `SELECT store_id,
            ROW_NUMBER() OVER (PARTITION BY category ORDER BY score DESC, avg3 DESC, cnt3 DESC, store_id) AS rnk
       FROM (
         SELECT s.store_id, s.category,
                AVG(r.rating) * COUNT(*) AS score, AVG(r.rating) AS avg3, COUNT(*) AS cnt3
           FROM store_stats s
           JOIN reviews r ON r.store_id = s.store_id
          WHERE s.adong_cd = ? AND r.created_at >= NOW() - INTERVAL 3 MONTH
          GROUP BY s.store_id
       ) t`,
    [adongCd]
  );
  const rankOf = new Map(ranks.map((r) => [String(r.store_id), Number(r.rnk)]));
  const result = new Map<string, Pick<Stats, "avg_rating" | "rating_dist" | "rank_in_category">>();
  for (const r of ratings) {
    result.set(String(r.store_id), {
      avg_rating: Number(r.avg_rating),
      rating_dist: readDist(r.rating_dist),
      rank_in_category: rankOf.get(String(r.store_id)) ?? null,
    });
  }
  return result;
}

function readDist(value: unknown): Record<string, number> | null {
  if (!value) return null;
  const obj = typeof value === "string" ? JSON.parse(value) : value;
  return Object.fromEntries(Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, Number(v)]));
}

// 지역 계산 결과를 저장 (매주 월요일 · 회원이 기본 지역을 새로 정했을 때)
export async function saveRegion(adongCd: string) {
  const calc = await calcRegion(adongCd);
  const [rows] = await db.query<RowDataPacket[]>("SELECT store_id FROM store_stats WHERE adong_cd = ?", [adongCd]);
  for (const row of rows) {
    const c = calc.get(String(row.store_id));
    await db.query(
      `UPDATE store_stats SET avg_rating = ?, rating_dist = ?, rank_in_category = ?, rated_at = NOW() WHERE store_id = ?`,
      [c?.avg_rating ?? 0, JSON.stringify(c?.rating_dist ?? EMPTY_DIST), c?.rank_in_category ?? null, row.store_id]
    );
  }
}

// 지역 안 가게들의 숫자 (리뷰 · 찜이 있는 가게만 들어 있어요)
export async function getRegionStats(adongCd: string): Promise<Map<string, Stats>> {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT store_id, avg_rating, rating_dist, rank_in_category, review_count, favorite_count
       FROM store_stats WHERE adong_cd = ?`,
    [adongCd]
  );
  const weekly = await isWeeklyRegion(adongCd);
  const live = weekly ? null : await calcRegion(adongCd);
  const result = new Map<string, Stats>();
  for (const r of rows) {
    const id = String(r.store_id);
    const l = live?.get(id);
    result.set(id, {
      avg_rating: live ? (l?.avg_rating ?? 0) : Number(r.avg_rating),
      rating_dist: live ? (l?.rating_dist ?? null) : readDist(r.rating_dist),
      rank_in_category: live ? (l?.rank_in_category ?? null) : r.rank_in_category,
      review_count: Number(r.review_count),
      favorite_count: Number(r.favorite_count),
    });
  }
  return result;
}

export const NO_STATS: Stats = { avg_rating: 0, rating_dist: null, rank_in_category: null, review_count: 0, favorite_count: 0 };
