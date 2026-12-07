import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";
import { getBusinessStatus } from "../utils/businessHours";

export const favoritesRouter = Router();
favoritesRouter.use(requireLogin); // 이 아래 API는 모두 로그인한 회원만

// ① 찜하기: PUT /api/favorites/1
//   이미 찜한 가게면 그대로 두고, 처음 찜할 때만 가게의 찜 수를 1 올려요
favoritesRouter.put("/:storeId", async (req, res) => {
  const memberId = req.session.memberId!;
  const storeId = Number(req.params.storeId);

  const [found] = await db.query<RowDataPacket[]>("SELECT id FROM stores WHERE id = ?", [storeId]);
  if (!found[0]) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }

  const [result] = await db.query<ResultSetHeader>(
    "INSERT IGNORE INTO favorites (member_id, store_id) VALUES (?, ?)",
    [memberId, storeId]
  );
  if (result.affectedRows === 1) {
    await db.query("UPDATE stores SET favorite_count = favorite_count + 1 WHERE id = ?", [storeId]);
  }
  res.json({ ok: true, isFavorite: true });
});

// ② 찜 취소: DELETE /api/favorites/1
//   찜이 실제로 지워졌을 때만 찜 수를 1 내려요 (0 아래로는 안 내려가요)
favoritesRouter.delete("/:storeId", async (req, res) => {
  const memberId = req.session.memberId!;
  const storeId = Number(req.params.storeId);

  const [result] = await db.query<ResultSetHeader>(
    "DELETE FROM favorites WHERE member_id = ? AND store_id = ?",
    [memberId, storeId]
  );
  if (result.affectedRows === 1) {
    await db.query(
      "UPDATE stores SET favorite_count = GREATEST(favorite_count - 1, 0) WHERE id = ?",
      [storeId]
    );
  }
  res.json({ ok: true, isFavorite: false });
});

// ③ 내 찜 목록: GET /api/favorites?status=open&page=1
//   status: all(전체, 기본) · open(영업 중) · closed(영업 중이 아닌 가게) ← 마이페이지 · 찜의 필터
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

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT s.id, s.name, s.category, s.sub_category, s.address,
            ST_X(s.location) AS lng, ST_Y(s.location) AS lat,
            s.avg_rating, s.review_count, s.favorite_count, s.hours,
            (SELECT sp.photo_id FROM store_photos sp
              WHERE sp.store_id = s.id ORDER BY sp.sort_order LIMIT 1) AS main_photo_id,
            f.created_at AS favorited_at
       FROM favorites f
       JOIN stores s ON s.id = f.store_id
      WHERE f.member_id = ?
      ORDER BY f.created_at DESC, s.id DESC`,
    [memberId]
  );

  // 영업 상태는 지금 시각으로 계산해야 해서, 필터와 페이지 나누기는 계산한 뒤에 해요
  const all = rows.map(({ hours, ...store }) => ({ ...store, businessStatus: getBusinessStatus(hours) }));
  const filtered =
    status === "open"
      ? all.filter((s) => s.businessStatus === "open")
      : status === "closed"
        ? all.filter((s) => s.businessStatus !== "open")
        : all;

  res.json({
    page,
    total: all.length, // 찜한 가게 전체 수 (마이페이지 "찜 목록 (n)")
    items: filtered.slice((page - 1) * size, page * size),
  });
});