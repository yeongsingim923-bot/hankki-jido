import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";
import { upload, savePhoto } from "../utils/photos";
import { getRegionStores, StoreApiError } from "../utils/storeApi";
import { ensureStats } from "../utils/storeStats";
import { resolveArea } from "../utils/storeRows";

// 리뷰 (별점 하나 1~5 + 내용, 날짜는 작성일 기준)
// 주소가 /api/stores/... 와 /api/reviews/... 두 가지라서 index.ts에서 "/api"에 연결해요
export const reviewsRouter = Router();

const SIZE = 20;
const MAX_PHOTOS = 5; // 리뷰 사진 최대 장수

// GROUP_CONCAT으로 받은 "3,7,9"를 [3, 7, 9]로
const toIds = (text: string | null) => (text ? text.split(",").map(Number) : []);

// 리뷰 사진 저장 (sort_order는 from부터 이어서)
async function saveReviewPhotos(reviewId: number, files: Express.Multer.File[], from: number) {
  let order = from;
  for (const file of files) {
    const photoId = await savePhoto(file.buffer);
    await db.query("INSERT INTO review_photos (review_id, photo_id, sort_order) VALUES (?, ?, ?)", [
      reviewId,
      photoId,
      order++,
    ]);
  }
}

// 별점 · 내용 검사
function readReview(body: any) {
  const rating = Number(body?.rating);
  const content = String(body?.content ?? "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "별점을 1~5점으로 골라 주세요" };
  if (!content) return { error: "리뷰 내용을 입력해 주세요" };
  if (content.length > 500) return { error: "리뷰는 500자까지 쓸 수 있어요" };
  return { rating, content };
}

// ① 가게의 리뷰 목록: GET /api/stores/MA0101.../reviews?sort=latest&page=1
//   sort: latest(최신순, 기본) · high(높은 별점 순) · low(낮은 별점 순)
//   별점이 같으면 최신순 (임시)
reviewsRouter.get("/stores/:storeId/reviews", async (req, res) => {
  const storeId = req.params.storeId;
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

  // 리뷰가 없는 가게도 있어서 가게가 있는지는 따로 묻지 않고, 리뷰가 없으면 빈 목록이에요
  const [[count]] = await db.query<RowDataPacket[]>("SELECT COUNT(*) AS total FROM reviews WHERE store_id = ?", [
    storeId,
  ]);

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT r.id, r.rating, r.content, r.created_at, r.updated_at,
            m.id AS member_id, m.nickname, m.profile_photo_id,
            (r.member_id = ?) AS is_mine,
            (SELECT GROUP_CONCAT(rp.photo_id ORDER BY rp.sort_order)
               FROM review_photos rp WHERE rp.review_id = r.id) AS photo_ids
       FROM reviews r
       JOIN members m ON m.id = r.member_id
      WHERE r.store_id = ?
      ORDER BY ${orders[sort]}
      LIMIT ? OFFSET ?`,
    [req.session.memberId ?? 0, storeId, SIZE, (page - 1) * SIZE]
  );

  res.json({
    page,
    total: Number(count.total),
    items: rows.map(({ photo_ids, ...review }) => ({ ...review, photoIds: toIds(photo_ids) })),
  });
});

// ② 리뷰 쓰기: POST /api/stores/MA0101.../reviews   (로그인 필요)
//   사진 없이: JSON { rating, content }
//   사진 같이: form-data (rating, content, photos 최대 5장)
//   가게의 리뷰 수는 바로 +1, 평균 별점 · 별점 현황은 주 1회 계산
reviewsRouter.post("/stores/:storeId/reviews", requireLogin, upload.array("photos", MAX_PHOTOS), async (req, res) => {
  const storeId = String(req.params.storeId);
  const review = readReview(req.body);
  if ("error" in review) {
    res.status(400).json({ message: review.error });
    return;
  }

  // 가게가 있는지 상권정보 API로 확인하고, 처음 리뷰면 가게 숫자 줄(지역 · 카테고리 포함)을 만들어요
  let store;
  try {
    store = await ensureStats(storeId);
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
    "INSERT INTO reviews (member_id, store_id, rating, content) VALUES (?, ?, ?, ?)",
    [req.session.memberId!, storeId, review.rating, review.content]
  );
  await db.query("UPDATE store_stats SET review_count = review_count + 1 WHERE store_id = ?", [storeId]);

  const files = (req.files as Express.Multer.File[]) ?? [];
  await saveReviewPhotos(result.insertId, files, 0);

  res.status(201).json({ id: result.insertId, photoCount: files.length }); // 등록 팝업의 "사진 n장"
});

// ③ 내 리뷰 목록: GET /api/reviews/mine?order=latest&page=1&area=27110565  (로그인 필요)
//   order: latest(최신순, 기본) · oldest(오래된 순)
//   지금 고른 지역(area, 없으면 기본 지역)의 가게에 쓴 리뷰만 보여 줘요 (가게 이름은 상권정보 API에서)
reviewsRouter.get("/reviews/mine", requireLogin, async (req, res) => {
  const order = typeof req.query.order === "string" ? req.query.order : "latest";
  if (!["latest", "oldest"].includes(order)) {
    res.status(400).json({ message: "정렬을 확인해 주세요" });
    return;
  }
  const page = Math.max(1, Number(req.query.page) || 1);
  const memberId = req.session.memberId!;

  let regionStores;
  try {
    regionStores = await getRegionStores(await resolveArea(req));
  } catch (err) {
    if (err instanceof StoreApiError) {
      res.status(502).json({ message: "가게 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요" });
      return;
    }
    throw err;
  }
  const storeOf = new Map(regionStores.map((s) => [s.id, s]));

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT r.id, r.rating, r.content, r.created_at, r.updated_at, r.store_id,
            (SELECT sp.photo_id FROM store_photos sp
              WHERE sp.store_id = r.store_id ORDER BY sp.sort_order LIMIT 1) AS store_photo_id,
            (SELECT GROUP_CONCAT(rp.photo_id ORDER BY rp.sort_order)
               FROM review_photos rp WHERE rp.review_id = r.id) AS photo_ids
       FROM reviews r
      WHERE r.member_id = ?
      ORDER BY r.created_at ${order === "oldest" ? "ASC" : "DESC"}, r.id`,
    [memberId]
  );
  const mine = rows.filter((r) => storeOf.has(String(r.store_id)));

  res.json({
    page,
    total: mine.length,
    items: mine.slice((page - 1) * SIZE, page * SIZE).map(({ photo_ids, ...review }) => {
      const store = storeOf.get(String(review.store_id))!;
      return {
        ...review,
        store_name: store.name,
        category: store.category,
        sub_category: store.sub_category,
        photoIds: toIds(photo_ids),
      };
    }),
  });
});

// ③-1 내 리뷰 하나: GET /api/reviews/3   (로그인 필요, 내 리뷰만)
//   리뷰 수정 화면에 채울 별점 · 내용 · 사진 (내 리뷰가 아니면 404)
//   ※ /reviews/mine 보다 아래에 있어야 해요 (mine을 번호로 읽지 않게)
reviewsRouter.get("/reviews/:id", requireLogin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(404).json({ message: "내 리뷰를 찾을 수 없어요" });
    return;
  }
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT r.id, r.store_id, r.rating, r.content, r.created_at,
            (SELECT GROUP_CONCAT(photo_id ORDER BY sort_order) FROM review_photos WHERE review_id = r.id) AS photo_ids
       FROM reviews r WHERE r.id = ? AND r.member_id = ?`,
    [id, req.session.memberId!]
  );
  if (!rows[0]) {
    res.status(404).json({ message: "내 리뷰를 찾을 수 없어요" });
    return;
  }
  const { photo_ids, ...review } = rows[0];
  res.json({ ...review, photoIds: toIds(photo_ids) });
});

// ④ 리뷰 수정: PUT /api/reviews/3   (로그인 필요, 내 리뷰만)
//   사진은 그대로: JSON { rating, content }
//   사진도 바꾸기: form-data (rating, content, keepPhotoIds="3,7" 남길 사진 번호, photos 새 사진)
//     → keepPhotoIds에 없는 기존 사진은 지워져요. 남길 사진 + 새 사진은 최대 5장
reviewsRouter.put("/reviews/:id", requireLogin, upload.array("photos", MAX_PHOTOS), async (req, res) => {
  const id = Number(req.params.id);
  const review = readReview(req.body);
  if ("error" in review) {
    res.status(400).json({ message: review.error });
    return;
  }

  const [found] = await db.query<RowDataPacket[]>(
    `SELECT (SELECT GROUP_CONCAT(photo_id ORDER BY sort_order) FROM review_photos WHERE review_id = r.id) AS photo_ids
       FROM reviews r WHERE r.id = ? AND r.member_id = ?`,
    [id, req.session.memberId!]
  );
  if (!found[0]) {
    res.status(404).json({ message: "내 리뷰를 찾을 수 없어요" });
    return;
  }

  const files = (req.files as Express.Multer.File[]) ?? [];
  const current = toIds(found[0].photo_ids);
  // keepPhotoIds를 안 보내면 기존 사진을 모두 남겨요
  const keep =
    req.body.keepPhotoIds === undefined
      ? current
      : String(req.body.keepPhotoIds).split(",").map(Number).filter((photoId) => current.includes(photoId));
  if (keep.length + files.length > MAX_PHOTOS) {
    res.status(400).json({ message: `사진은 ${MAX_PHOTOS}장까지 올릴 수 있어요` });
    return;
  }

  await db.query("UPDATE reviews SET rating = ?, content = ? WHERE id = ?", [review.rating, review.content, id]);

  // 빠진 사진 지우기 → 남은 사진 순서 다시 매기기 → 새 사진 뒤에 붙이기
  const removed = current.filter((photoId) => !keep.includes(photoId));
  if (removed.length) await db.query("DELETE FROM photos WHERE id IN (?)", [removed]);
  for (const [index, photoId] of keep.entries()) {
    await db.query("UPDATE review_photos SET sort_order = ? WHERE review_id = ? AND photo_id = ?", [index, id, photoId]);
  }
  await saveReviewPhotos(id, files, keep.length);

  res.json({ ok: true, photoCount: keep.length + files.length });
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

  // 리뷰 사진은 연결만 지워지고 사진 자체는 남아서, 먼저 지워요
  await db.query("DELETE FROM photos WHERE id IN (SELECT photo_id FROM review_photos WHERE review_id = ?)", [id]);
  await db.query("DELETE FROM reviews WHERE id = ?", [id]);
  await db.query(
    "UPDATE store_stats SET review_count = GREATEST(review_count - 1, 0) WHERE store_id = ?",
    [found[0].store_id]
  );
  res.json({ ok: true });
});