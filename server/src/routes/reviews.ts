import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";

// 리뷰 (별점 하나 1~5 + 내용, 날짜는 작성일 기준)
// 주소가 /api/stores/... 와 /api/reviews/... 두 가지라서 index.ts에서 "/api"에 연결해요
export const reviewsRouter = Router();

const SIZE = 20;

// 별점 · 내용 검사
function readReview(body: any) {
  const rating = Number(body?.rating);
  const content = String(body?.content ?? "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "별점을 1~5점으로 골라 주세요" };
  if (!content) return { error: "리뷰 내용을 입력해 주세요" };
  if (content.length > 500) return { error: "리뷰는 500자까지 쓸 수 있어요" };
  return { rating, content };
}

// ① 가게의 리뷰 목록: GET /api/stores/1/reviews?sort=latest&page=1
//   sort: latest(최신순, 기본) · high(높은 별점 순) · low(낮은 별점 순)
//   별점이 같으면 최신순 (임시)
reviewsRouter.get("/stores/:storeId/reviews", async (req, res) => {
  const storeId = Number(req.params.storeId);
  const sort = typeof req.query.sort === "string" ? req.query.sort : "latest";
  const orders: Record<string, string> = {
    latest: "r.created_at DESC, r.id DESC",
    high: "r.rating DESC, r.created_at DESC, r.id DESC",
    low: "r.rating ASC, r.created_at DESC, r.id DESC",
  };
  if (!orders[sort]) {
    res.status(400).json({ message: "정렬을 확인해 주세요" });
    return;
  }
  const page = Math.max(1, Number(req.query.page) || 1);

  const [found] = await db.query<RowDataPacket[]>(
    "SELECT review_count FROM stores WHERE id = ?",
    [storeId]
  );
  if (!found[0]) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT r.id, r.rating, r.content, r.created_at, r.updated_at,
            m.id AS member_id, m.nickname, m.profile_photo_id,
            (r.member_id = ?) AS is_mine
       FROM reviews r
       JOIN members m ON m.id = r.member_id
      WHERE r.store_id = ?
      ORDER BY ${orders[sort]}
      LIMIT ? OFFSET ?`,
    [req.session.memberId ?? 0, storeId, SIZE, (page - 1) * SIZE]
  );

  res.json({ page, total: found[0].review_count, items: rows });
});

// ② 리뷰 쓰기: POST /api/stores/1/reviews   { rating, content }  (로그인 필요)
//   가게의 리뷰 수는 바로 +1, 평균 별점 · 별점 현황은 주 1회 계산
reviewsRouter.post("/stores/:storeId/reviews", requireLogin, async (req, res) => {
  const storeId = Number(req.params.storeId);
  const review = readReview(req.body);
  if ("error" in review) {
    res.status(400).json({ message: review.error });
    return;
  }

  const [found] = await db.query<RowDataPacket[]>("SELECT id FROM stores WHERE id = ?", [storeId]);
  if (!found[0]) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }

  const [result] = await db.query<ResultSetHeader>(
    "INSERT INTO reviews (member_id, store_id, rating, content) VALUES (?, ?, ?, ?)",
    [req.session.memberId!, storeId, review.rating, review.content]
  );
  await db.query("UPDATE stores SET review_count = review_count + 1 WHERE id = ?", [storeId]);

  res.status(201).json({ id: result.insertId });
});

// ③ 내 리뷰 목록: GET /api/reviews/mine?order=latest&page=1  (로그인 필요)
//   order: latest(최신순, 기본) · oldest(오래된 순)
reviewsRouter.get("/reviews/mine", requireLogin, async (req, res) => {
  const order = typeof req.query.order === "string" ? req.query.order : "latest";
  if (!["latest", "oldest"].includes(order)) {
    res.status(400).json({ message: "정렬을 확인해 주세요" });
    return;
  }
  const page = Math.max(1, Number(req.query.page) || 1);
  const memberId = req.session.memberId!;

  const [[count]] = await db.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS total FROM reviews WHERE member_id = ?",
    [memberId]
  );
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT r.id, r.rating, r.content, r.created_at, r.updated_at,
            s.id AS store_id, s.name AS store_name, s.category, s.sub_category
       FROM reviews r
       JOIN stores s ON s.id = r.store_id
      WHERE r.member_id = ?
      ORDER BY r.created_at ${order === "oldest" ? "ASC" : "DESC"}, r.id
      LIMIT ? OFFSET ?`,
    [memberId, SIZE, (page - 1) * SIZE]
  );

  res.json({ page, total: count.total, items: rows });
});

// ④ 리뷰 수정: PUT /api/reviews/3   { rating, content }  (로그인 필요, 내 리뷰만)
reviewsRouter.put("/reviews/:id", requireLogin, async (req, res) => {
  const review = readReview(req.body);
  if ("error" in review) {
    res.status(400).json({ message: review.error });
    return;
  }

  const [result] = await db.query<ResultSetHeader>(
    "UPDATE reviews SET rating = ?, content = ? WHERE id = ? AND member_id = ?",
    [review.rating, review.content, Number(req.params.id), req.session.memberId!]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "내 리뷰를 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// ⑤ 리뷰 삭제: DELETE /api/reviews/3  (로그인 필요, 내 리뷰만)
//   가게의 리뷰 수는 바로 −1 (0 아래로는 안 내려가요)
reviewsRouter.delete("/reviews/:id", requireLogin, async (req, res) => {
  const id = Number(req.params.id);
  const [found] = await db.query<RowDataPacket[]>(
    "SELECT store_id FROM reviews WHERE id = ? AND member_id = ?",
    [id, req.session.memberId!]
  );
  if (!found[0]) {
    res.status(404).json({ message: "내 리뷰를 찾을 수 없어요" });
    return;
  }

  await db.query("DELETE FROM reviews WHERE id = ?", [id]);
  await db.query(
    "UPDATE stores SET review_count = GREATEST(review_count - 1, 0) WHERE id = ?",
    [found[0].store_id]
  );
  res.json({ ok: true });
});