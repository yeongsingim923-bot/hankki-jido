import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";
import { getRegionStores, StoreApiError } from "../utils/storeApi";
import { getRegionStats } from "../utils/storeStats";
import { resolveArea, toRows } from "../utils/storeRows";

export const recentViewsRouter = Router();
recentViewsRouter.use(requireLogin); // 이 아래 API는 모두 로그인한 회원만

// 최근 본 가게 기록 (가게 상세 API에서 불러 써요)
//   같은 가게를 다시 보면 새 줄을 만들지 않고 본 시간만 지금으로 바꿔요
export async function saveRecentView(memberId: number, storeId: string) {
  await db.query(
    `INSERT INTO recent_views (member_id, store_id) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP`,
    [memberId, storeId]
  );
}

// ① 내 최근 본 가게: GET /api/recent-views?order=latest&page=1&area=27110565
//   지금 고른 지역(area, 없으면 기본 지역)의 가게만 보여 줘요 (가게 정보는 상권정보 API에서)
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

  const area = await resolveArea(req);
  let regionStores;
  try {
    regionStores = await getRegionStores(area);
  } catch (err) {
    if (err instanceof StoreApiError) {
      res.status(502).json({ message: "가게 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요" });
      return;
    }
    throw err;
  }
  const storeOf = new Map(regionStores.map((s) => [s.id, s]));

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT store_id, viewed_at FROM recent_views WHERE member_id = ?
      ORDER BY viewed_at ${order === "oldest" ? "ASC" : "DESC"}, store_id`,
    [memberId]
  );
  const mine = rows.filter((r) => storeOf.has(String(r.store_id)));
  const viewedAt = new Map(mine.map((r) => [String(r.store_id), r.viewed_at]));
  const pageStores = mine.slice((page - 1) * size, page * size).map((r) => storeOf.get(String(r.store_id))!);

  res.json({
    page,
    total: mine.length, // 이 지역에서 최근 본 가게 수 (마이페이지 "최근 본 가게 (n)")
    items: await toRows(pageStores, await getRegionStats(area), memberId, (s) => ({ viewed_at: viewedAt.get(s.id) })),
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
