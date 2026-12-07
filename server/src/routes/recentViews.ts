import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";
import { getBusinessStatus } from "../utils/businessHours";

export const recentViewsRouter = Router();
recentViewsRouter.use(requireLogin); // 이 아래 API는 모두 로그인한 회원만

// 최근 본 가게 기록 (가게 상세 API에서 불러 써요)
//   같은 가게를 다시 보면 새 줄을 만들지 않고 본 시간만 지금으로 바꿔요
export async function saveRecentView(memberId: number, storeId: number) {
  await db.query(
    `INSERT INTO recent_views (member_id, store_id) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP`,
    [memberId, storeId]
  );
}

// ① 내 최근 본 가게: GET /api/recent-views?order=latest&page=1
//   order: latest(최신순, 기본) · oldest(오래된 순), 20개씩
recentViewsRouter.get("/", async (req, res) => {
  const memberId = req.session.memberId!;
  const order = typeof req.query.order === "string" ? req.query.order : "latest";
  if (!["latest", "oldest"].includes(order)) {
    res.status(400).json({ message: "정렬을 확인해 주세요" });
    return;
  }
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = 20;

  const [[count]] = await db.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS total FROM recent_views WHERE member_id = ?",
    [memberId]
  );

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT s.id, s.name, s.category, s.sub_category, s.address,
            ST_X(s.location) AS lng, ST_Y(s.location) AS lat,
            s.avg_rating, s.review_count, s.favorite_count, s.hours,
            EXISTS (SELECT 1 FROM favorites f WHERE f.member_id = rv.member_id AND f.store_id = s.id) AS is_favorite,
            (SELECT sp.photo_id FROM store_photos sp
              WHERE sp.store_id = s.id ORDER BY sp.sort_order LIMIT 1) AS main_photo_id,
            rv.viewed_at
       FROM recent_views rv
       JOIN stores s ON s.id = rv.store_id
      WHERE rv.member_id = ?
      ORDER BY rv.viewed_at ${order === "oldest" ? "ASC" : "DESC"}, s.id
      LIMIT ? OFFSET ?`,
    [memberId, size, (page - 1) * size]
  );

  res.json({
    page,
    total: count.total, // 최근 본 가게 전체 수 (마이페이지 "최근 본 가게 (n)")
    items: rows.map(({ hours, ...store }) => ({ ...store, businessStatus: getBusinessStatus(hours) })),
  });
});

// ② 하나 지우기 (X 버튼): DELETE /api/recent-views/1
recentViewsRouter.delete("/:storeId", async (req, res) => {
  const [result] = await db.query<ResultSetHeader>(
    "DELETE FROM recent_views WHERE member_id = ? AND store_id = ?",
    [req.session.memberId!, Number(req.params.storeId)]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "기록을 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});