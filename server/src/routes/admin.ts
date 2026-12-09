import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";     // import { requireAdmin } from "../middlewares/requireAdmin"; // TODO: 배포 전에 다시 켜기
import { readHours } from "../utils/businessHours";
import { runWeeklyStats } from "../jobs/weekly";
import { upload, savePhoto } from "../utils/photos";

export const adminRouter = Router();
// adminRouter.use(requireAdmin); // TODO: 배포 전에 다시 켜기 (지금은 개발용으로 꺼둠)

const CATEGORIES = ["한식", "중식", "일식", "양식", "분식", "고기", "카페·디저트", "술집"];

// 화면에서 보낸 가게 정보를 검사하고 DB에 넣을 모양으로 정리
function readStore(body: any) {
  const name = String(body.name ?? "").trim();
  const category = String(body.category ?? "").trim();
  const address = String(body.address ?? "").trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);

  if (!name) return { error: "가게 이름을 입력해 주세요" };
  if (!CATEGORIES.includes(category)) return { error: "카테고리를 확인해 주세요" };
  if (!address) return { error: "주소를 입력해 주세요" };
  if (Number.isNaN(lat) || Number.isNaN(lng)) return { error: "좌표(lat, lng)를 확인해 주세요" };
  const area = String(body.area ?? "").trim(); // 지역(동네), 예: 동성로 · 랭킹을 지역별로 나눌 때 써요
  if (area.length > 30) return { error: "지역은 30자까지 입력해 주세요" };
  const checked = readHours(body.hours); // 영업시간 검사 (비워 두면 null)  
  if (checked.error !== undefined) return { error: checked.error };     

  return {
    values: [
      name,
      category,
      body.subCategory || null,
      address,
      area || null,
      lng, lat, // POINT(경도, 위도)
      body.phone || null,
      checked.hours ? JSON.stringify(checked.hours) : null,
      body.parkingInfo || null,
      body.waitingInfo || null,
      body.isSoloFriendly ? 1 : 0,
      body.hasGroupSeats ? 1 : 0,
      body.hasParking ? 1 : 0,
    ],
  };
}

// 화면에서 보낸 메뉴 정보를 검사
function readMenu(body: any) {
  const name = String(body.name ?? "").trim();
  const price = Number(body.price);
  if (!name) return { error: "메뉴 이름을 입력해 주세요" };
  if (!Number.isInteger(price) || price < 0) return { error: "가격을 확인해 주세요" };
  return {
    values: [name, price, body.description || null, body.isMain ? 1 : 0, Number(body.sortOrder) || 0],
  };
}

// ① 가게 등록: POST /api/admin/stores
adminRouter.post("/stores", async (req, res) => {
  const store = readStore(req.body);
  if (store.error) {
    res.status(400).json({ message: store.error });
    return;
  }
  const [result] = await db.query<ResultSetHeader>(
    `INSERT INTO stores (name, category, sub_category, address, area, location, phone, hours,
                         parking_info, waiting_info, is_solo_friendly, has_group_seats, has_parking)
     VALUES (?, ?, ?, ?, ?, POINT(?, ?), ?, ?, ?, ?, ?, ?, ?)`,
    store.values
  );
  res.status(201).json({ id: result.insertId });
});

// ② 가게 수정: PUT /api/admin/stores/1
adminRouter.put("/stores/:id", async (req, res) => {
  const store = readStore(req.body);
  if (store.error) {
    res.status(400).json({ message: store.error });
    return;
  }
  const [result] = await db.query<ResultSetHeader>(
    `UPDATE stores SET name = ?, category = ?, sub_category = ?, address = ?, area = ?, location = POINT(?, ?),
            phone = ?, hours = ?, parking_info = ?, waiting_info = ?,
            is_solo_friendly = ?, has_group_seats = ?, has_parking = ?
      WHERE id = ?`,
    [...store.values!, Number(req.params.id)]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// ③ 가게 삭제: DELETE /api/admin/stores/1 (메뉴·리뷰·찜도 함께 삭제)
adminRouter.delete("/stores/:id", async (req, res) => {
  // 가게 사진 · 메뉴 사진은 연결만 지워지고 사진 자체는 남아서, 가게를 지우기 전에 먼저 지워요
  await db.query(
    `DELETE FROM photos
      WHERE id IN (SELECT photo_id FROM store_photos WHERE store_id = ?)
         OR id IN (SELECT photo_id FROM menus WHERE store_id = ? AND photo_id IS NOT NULL)
         OR id IN (SELECT rp.photo_id FROM review_photos rp JOIN reviews r ON r.id = rp.review_id WHERE r.store_id = ?)`,
    [Number(req.params.id), Number(req.params.id), Number(req.params.id)]
  );
  const [result] = await db.query<ResultSetHeader>("DELETE FROM stores WHERE id = ?", [
    Number(req.params.id),
  ]);
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// ④ 메뉴 추가: POST /api/admin/stores/1/menus
adminRouter.post("/stores/:id/menus", async (req, res) => {
  const menu = readMenu(req.body);
  if (menu.error) {
    res.status(400).json({ message: menu.error });
    return;
  }
  const storeId = Number(req.params.id);
  const [found] = await db.query<any[]>("SELECT id FROM stores WHERE id = ?", [storeId]);
  if (found.length === 0) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }
  const [result] = await db.query<ResultSetHeader>(
    `INSERT INTO menus (name, price, description, is_main, sort_order, store_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [...menu.values!, storeId]
  );
  res.status(201).json({ id: result.insertId });
});

// ⑤ 메뉴 수정: PUT /api/admin/menus/1
adminRouter.put("/menus/:id", async (req, res) => {
  const menu = readMenu(req.body);
  if (menu.error) {
    res.status(400).json({ message: menu.error });
    return;
  }
  const [result] = await db.query<ResultSetHeader>(
    `UPDATE menus SET name = ?, price = ?, description = ?, is_main = ?, sort_order = ?
      WHERE id = ?`,
    [...menu.values!, Number(req.params.id)]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "메뉴를 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// ⑥ 메뉴 삭제: DELETE /api/admin/menus/1
adminRouter.delete("/menus/:id", async (req, res) => {
  // 메뉴 사진이 있으면 먼저 지워요 (메뉴만 지우면 사진이 DB에 남아서)
  await db.query("DELETE FROM photos WHERE id = (SELECT photo_id FROM menus WHERE id = ?)", [
    Number(req.params.id),
  ]);
  const [result] = await db.query<ResultSetHeader>("DELETE FROM menus WHERE id = ?", [
    Number(req.params.id),
  ]);
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "메뉴를 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// ⑦ 주 1회 계산 지금 바로 실행 (테스트용): POST /api/admin/jobs/weekly
adminRouter.post("/jobs/weekly", async (_req, res) => {
  await runWeeklyStats();
  res.json({ ok: true });
});

// ⑧ 가게 사진 올리기: POST /api/admin/stores/1/photos   (form-data, 이름 "photos", 한 번에 최대 10장)
//   올린 순서대로 뒤에 붙어요. 맨 앞 사진이 대표 사진
adminRouter.post("/stores/:id/photos", upload.array("photos", 10), async (req, res) => {
  const storeId = Number(req.params.id);
  const files = (req.files as Express.Multer.File[]) ?? [];
  if (files.length === 0) {
    res.status(400).json({ message: "사진 파일을 골라 주세요" });
    return;
  }
  const [found] = await db.query<RowDataPacket[]>(
    "SELECT COALESCE(MAX(sp.sort_order) + 1, 0) AS next FROM stores s LEFT JOIN store_photos sp ON sp.store_id = s.id WHERE s.id = ? GROUP BY s.id",
    [storeId]
  );
  if (!found[0]) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }

  let order = Number(found[0].next);
  const photoIds: number[] = [];
  for (const file of files) {
    const photoId = await savePhoto(file.buffer);
    await db.query("INSERT INTO store_photos (store_id, photo_id, sort_order) VALUES (?, ?, ?)", [
      storeId,
      photoId,
      order++,
    ]);
    photoIds.push(photoId);
  }
  res.status(201).json({ photoIds });
});

// ⑨ 가게 사진 대표로 지정: PUT /api/admin/stores/1/photos/5/main  (맨 앞으로 옮겨요)
adminRouter.put("/stores/:id/photos/:photoId/main", async (req, res) => {
  const [result] = await db.query<ResultSetHeader>(
    `UPDATE store_photos SET sort_order = CASE WHEN photo_id = ? THEN 0 ELSE sort_order + 1 END
      WHERE store_id = ?`,
    [Number(req.params.photoId), Number(req.params.id)]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "사진을 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// ⑩ 가게 사진 삭제: DELETE /api/admin/stores/1/photos/5  (사진 조각까지 함께 지워져요)
adminRouter.delete("/stores/:id/photos/:photoId", async (req, res) => {
  const [result] = await db.query<ResultSetHeader>(
    `DELETE FROM photos
      WHERE id = ? AND id IN (SELECT photo_id FROM store_photos WHERE store_id = ?)`,
    [Number(req.params.photoId), Number(req.params.id)]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "사진을 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// ⑪ 메뉴 사진 올리기 · 바꾸기: PUT /api/admin/menus/3/photo   (form-data, 이름 "photo", 1장)
//   이미 사진이 있으면 새 사진으로 바꾸고 예전 사진은 지워요
adminRouter.put("/menus/:id/photo", upload.single("photo"), async (req, res) => {
  const menuId = Number(req.params.id);
  if (!req.file) {
    res.status(400).json({ message: "사진 파일을 골라 주세요" });
    return;
  }
  const [found] = await db.query<RowDataPacket[]>("SELECT photo_id FROM menus WHERE id = ?", [menuId]);
  if (!found[0]) {
    res.status(404).json({ message: "메뉴를 찾을 수 없어요" });
    return;
  }

  const photoId = await savePhoto(req.file.buffer);
  await db.query("UPDATE menus SET photo_id = ? WHERE id = ?", [photoId, menuId]);
  if (found[0].photo_id) await db.query("DELETE FROM photos WHERE id = ?", [found[0].photo_id]);
  res.json({ photoId });
});

// ⑫ 메뉴 사진 지우기: DELETE /api/admin/menus/3/photo
adminRouter.delete("/menus/:id/photo", async (req, res) => {
  const [found] = await db.query<RowDataPacket[]>("SELECT photo_id FROM menus WHERE id = ?", [
    Number(req.params.id),
  ]);
  if (!found[0]?.photo_id) {
    res.status(404).json({ message: "메뉴 사진이 없어요" });
    return;
  }
  await db.query("DELETE FROM photos WHERE id = ?", [found[0].photo_id]); // menus.photo_id는 자동으로 비워져요
  res.json({ ok: true });
});