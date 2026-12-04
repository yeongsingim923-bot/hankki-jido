import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";

export const storesRouter = Router();

// ① 가게 목록
//   위치가 있으면 가까운 순:  GET /api/stores?lat=35.869&lng=128.596&category=한식&page=1
//   위치가 없으면 번호순:      GET /api/stores?page=1   (관리자 목록에서 사용)
storesRouter.get("/", async (req, res) => {
  const lat = req.query.lat === undefined ? NaN : Number(req.query.lat);
  const lng = req.query.lng === undefined ? NaN : Number(req.query.lng);
  const hasLocation = !Number.isNaN(lat) && !Number.isNaN(lng);
  const category = typeof req.query.category === "string" ? req.query.category : null;
  const page = Math.max(1, Number(req.query.page) || 1); // 무한 스크롤용 페이지 번호
  const size = 20;                                        // 한 번에 20개씩

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT s.id, s.name, s.category, s.sub_category, s.address,
            s.avg_rating, s.review_count, s.favorite_count,
            ${hasLocation ? "ROUND(ST_Distance_Sphere(s.location, POINT(?, ?)))" : "NULL"} AS distance,
            (SELECT sp.photo_id FROM store_photos sp
              WHERE sp.store_id = s.id ORDER BY sp.sort_order LIMIT 1) AS main_photo_id
       FROM stores s
      WHERE (? IS NULL OR s.category = ?)
      ORDER BY ${hasLocation ? "distance" : "s.id"}
      LIMIT ? OFFSET ?`,
    [...(hasLocation ? [lng, lat] : []), category, category, size, (page - 1) * size] // POINT는 경도(lng)가 먼저
  );

  res.json({ page, items: rows });
});

// ② 가게 상세: GET /api/stores/1
storesRouter.get("/:id", async (req, res) => {
  const id = Number(req.params.id);

  const [stores] = await db.query<RowDataPacket[]>(
    `SELECT id, name, category, sub_category, address,
            ST_X(location) AS lng, ST_Y(location) AS lat,
            phone, hours, parking_info, waiting_info,
            is_solo_friendly, has_group_seats, has_parking,
            avg_rating, rating_dist, rank_in_category,
            review_count, favorite_count
       FROM stores WHERE id = ?`,
    [id]
  );

  const store = stores[0];
  if (!store) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }

  const [menus] = await db.query<RowDataPacket[]>(
    `SELECT id, name, price, description, photo_id, is_main
       FROM menus WHERE store_id = ? ORDER BY sort_order`,
    [id]
  );

  const [photos] = await db.query<RowDataPacket[]>(
    `SELECT photo_id FROM store_photos WHERE store_id = ? ORDER BY sort_order`,
    [id]
  );

  res.json({ ...store, menus, photoIds: photos.map((p) => p.photo_id) });
});