import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";
import { getRegionStores, StoreApiError } from "../utils/storeApi";
import { ensureStats, getRegionStats } from "../utils/storeStats";
import { resolveArea, toRows } from "../utils/storeRows";

export const favoritesRouter = Router();
favoritesRouter.use(requireLogin); // 이 아래 API는 모두 로그인한 회원만

// ① 찜하기: PUT /api/favorites/MA0101...
//   이미 찜한 가게면 그대로 두고, 처음 찜할 때만 가게의 찜 수를 1 올려요
favoritesRouter.put("/:storeId", async (req, res) => {
  const memberId = req.session.memberId!;
  const storeId = req.params.storeId;

  let store;
  try {
    store = await ensureStats(storeId); // 상권정보 API로 가게 확인 + 가게 숫자 줄 만들기
  } catch (err) {
    if (err instanceof StoreApiError) {
      res.status(502).json({ message: "가게 정보를 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요" });
      return;
    }
    throw err;
  }
  if (!store) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }

  const [result] = await db.query<ResultSetHeader>(
    "INSERT IGNORE INTO favorites (member_id, store_id) VALUES (?, ?)",
    [memberId, storeId]
  );
  if (result.affectedRows === 1) {
    await db.query("UPDATE store_stats SET favorite_count = favorite_count + 1 WHERE store_id = ?", [storeId]);
  }
  res.json({ ok: true, isFavorite: true });
});

// ② 찜 취소: DELETE /api/favorites/MA0101...
//   찜이 실제로 지워졌을 때만 찜 수를 1 내려요 (0 아래로는 안 내려가요)
favoritesRouter.delete("/:storeId", async (req, res) => {
  const memberId = req.session.memberId!;
  const storeId = req.params.storeId;

  const [result] = await db.query<ResultSetHeader>(
    "DELETE FROM favorites WHERE member_id = ? AND store_id = ?",
    [memberId, storeId]
  );
  if (result.affectedRows === 1) {
    await db.query(
      "UPDATE store_stats SET favorite_count = GREATEST(favorite_count - 1, 0) WHERE store_id = ?",
      [storeId]
    );
  }
  res.json({ ok: true, isFavorite: false });
});

// ③ 내 찜 목록: GET /api/favorites?status=open&page=1&area=27110565
//   지금 고른 지역(area, 없으면 기본 지역)의 가게만 보여 줘요 (가게 정보는 상권정보 API에서)
//   status: all(전체, 기본) · open(영업 중) · closed(영업 중이 아닌 가게) ← 마이페이지 · 찜의 필터
//     영업시간 정보가 없어서 지금은 open을 고르면 비어 있어요
//   최근에 찜한 순서, 20개씩
favoritesRouter.get("/", async (req, res) => {
  const memberId = req.session.memberId!;
  const status = typeof req.query.status === "string" ? req.query.status : "all";
  if (!["all", "open", "closed"].includes(status)) {
    res.status(400).json({ message: "필터를 확인해 주세요" });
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
    "SELECT store_id, created_at FROM favorites WHERE member_id = ? ORDER BY created_at DESC, store_id DESC",
    [memberId]
  );
  const mine = rows.filter((r) => storeOf.has(String(r.store_id)));
  const stores = mine.map((r) => storeOf.get(String(r.store_id))!);
  const favoritedAt = new Map(mine.map((r) => [String(r.store_id), r.created_at]));

  const all = await toRows(stores, await getRegionStats(area), memberId, (s) => ({ favorited_at: favoritedAt.get(s.id) }));
  const filtered =
    status === "open"
      ? all.filter((s) => s.businessStatus === "open")
      : status === "closed"
        ? all.filter((s) => s.businessStatus !== "open")
        : all;

  res.json({
    page,
    total: all.length, // 이 지역에서 찜한 가게 수 (마이페이지 "찜 목록 (n)")
    items: filtered.slice((page - 1) * size, page * size),
  });
});
