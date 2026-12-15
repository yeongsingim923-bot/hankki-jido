import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";
import { StoreApiError } from "../utils/storeApi";
import { getStatsForStores, getStoresByIds, toRows } from "../utils/storeRows";

export const recentViewsRouter = Router();
recentViewsRouter.use(requireLogin); // 이 아래 API는 모두 로그인한 회원만

// 최근 본 가게 기록 (가게 상세 API에서 불러 써요)
//   같은 가게를 다시 보면 새 줄을 만들지 않고 본 시간만 지금으로 바꿔요
//   회원마다 최근 20곳만 남기고 더 오래된 기록은 지워요 (12-15 결정: 20곳)
export const RECENT_LIMIT = 20;
export async function saveRecentView(memberId: number, storeId: string) {
  await db.query(
    `INSERT INTO recent_views (member_id, store_id) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP`,
    [memberId, storeId]
  );
  await db.query(
    `DELETE FROM recent_views
      WHERE member_id = ? AND store_id NOT IN (
        SELECT store_id FROM (
          SELECT store_id FROM recent_views WHERE member_id = ?
           ORDER BY viewed_at DESC, store_id LIMIT ?
        ) AS keep
      )`,
    [memberId, memberId, RECENT_LIMIT]
  );
}

// ① 내 최근 본 가게: GET /api/recent-views?order=latest
//   지역과 상관없이 최근 본 20곳 (가게 정보는 상권정보 API에서, 이 20곳만 받아요)
//   order: latest(최신순, 기본) · oldest(오래된 순). 20곳이 한 페이지라 page는 늘 1
recentViewsRouter.get("/", async (req, res) => {
  const memberId = req.session.memberId!;
  const order = typeof req.query.order === "string" ? req.query.order : "latest";
  if (!["latest", "oldest"].includes(order)) {
    res.status(400).json({ message: "정렬을 확인해 주세요" });
    return;
  }
  // 가장 최근 20곳을 고른 뒤 정렬만 바꿔요 (예전에 쌓인 기록이 더 있어도 20곳만)
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT store_id, viewed_at FROM (
       SELECT store_id, viewed_at FROM recent_views WHERE member_id = ?
        ORDER BY viewed_at DESC, store_id LIMIT ?
     ) AS latest
     ORDER BY viewed_at ${order === "oldest" ? "ASC" : "DESC"}, store_id`,
    [memberId, RECENT_LIMIT]
  );
  let storeOf;
  try {
    storeOf = await getStoresByIds(rows.map((r) => String(r.store_id)));
  } catch (err) {
    if (err instanceof StoreApiError) {
      res.status(502).json({ message: "가게 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요" });
      return;
    }
    throw err;
  }
  const mine = rows.filter((r) => storeOf.has(String(r.store_id)));
  const viewedAt = new Map(mine.map((r) => [String(r.store_id), r.viewed_at]));
  const pageStores = mine.map((r) => storeOf.get(String(r.store_id))!);

  res.json({
    page: 1,
    total: mine.length, // 최근 본 가게 수 (마이페이지 "최근 본 가게 (n)")
    items: await toRows(pageStores, await getStatsForStores(pageStores), memberId, (s) => ({ viewed_at: viewedAt.get(s.id) })),
  });
});

// ② 하나 지우기 (X 버튼): DELETE /api/recent-views/MA0101...
recentViewsRouter.delete("/:storeId", async (req, res) => {
  const [result] = await db.query<ResultSetHeader>(
    "DELETE FROM recent_views WHERE member_id = ? AND store_id = ?",
    [req.session.memberId!, req.params.storeId]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "기록을 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});
