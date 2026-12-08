import cron from "node-cron";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";

// 주 1회 계산: 평균 별점 · 별점 현황 · 랭킹 (리뷰 수 · 찜 수는 바로 반영이라 여기서 안 해요)
export async function runWeeklyStats() {
  // ① 평균 별점 · 별점 현황 (전체 리뷰 기준, 리뷰가 없으면 0)
  await db.query(`
    UPDATE stores s
    LEFT JOIN (
      SELECT store_id,
             ROUND(AVG(rating), 1) AS avg_rating,
             JSON_OBJECT('5', SUM(rating = 5), '4', SUM(rating = 4), '3', SUM(rating = 3),
                         '2', SUM(rating = 2), '1', SUM(rating = 1)) AS dist
        FROM reviews
       GROUP BY store_id
    ) r ON r.store_id = s.id
    SET s.avg_rating  = COALESCE(r.avg_rating, 0),
        s.rating_dist = COALESCE(r.dist, JSON_OBJECT('5', 0, '4', 0, '3', 0, '2', 0, '1', 0)),
        s.rated_at    = NOW()`);

  // ② 랭킹: 최근 3개월 리뷰로 "평균 별점 × 리뷰 수" 점수를 내고,
  //    같은 지역 · 같은 카테고리 안에서 순위를 매겨요 (지역이 없거나 최근 리뷰가 없으면 순위 없음)
  await db.query(`
    UPDATE stores s
    LEFT JOIN (
      SELECT id,
             ROW_NUMBER() OVER (PARTITION BY area, category
                                ORDER BY score DESC, avg3 DESC, cnt3 DESC, id) AS rnk
        FROM (
          SELECT st.id, st.area, st.category,
                 AVG(r.rating) * COUNT(*) AS score,
                 AVG(r.rating) AS avg3,
                 COUNT(*) AS cnt3
            FROM stores st
            JOIN reviews r ON r.store_id = st.id
           WHERE st.area IS NOT NULL
             AND r.created_at >= NOW() - INTERVAL 3 MONTH
           GROUP BY st.id
        ) t
    ) k ON k.id = s.id
    SET s.rank_in_category = k.rnk`);

  console.log("주 1회 계산 완료:", new Date().toISOString());
}

// 예약: 매주 월요일 0시(한국 시간)
//   + 서버를 켤 때 7일 넘게 계산을 안 했으면 바로 한 번 (서버가 꺼져 있어서 놓친 경우 대비)
export function startWeeklyJob() {
  cron.schedule("0 0 * * 1", () => {
    runWeeklyStats().catch((err) => console.error("주 1회 계산 실패:", err));
  }, { timezone: "Asia/Seoul" });

  db.query<RowDataPacket[]>(
    "SELECT MAX(rated_at) < NOW() - INTERVAL 7 DAY OR MAX(rated_at) IS NULL AS late FROM stores"
  )
    .then(([rows]) => (rows[0]?.late ? runWeeklyStats() : undefined))
    .catch((err) => console.error("주 1회 계산 확인 실패:", err));
}