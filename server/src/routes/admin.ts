import { Router } from "express";
import type { ResultSetHeader } from "mysql2";
import { db } from "../db";     // import { requireAdmin } from "../middlewares/requireAdmin"; // TODO: 배포 전에 다시 켜기
import { readHours } from "../utils/businessHours";
import { runWeeklyStats } from "../jobs/weekly";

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