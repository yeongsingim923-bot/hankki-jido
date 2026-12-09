import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { saveSearchLog } from "./search";
import { getBusinessStatus } from "../utils/businessHours";
import { saveRecentView } from "./recentViews"; 

export const storesRouter = Router();

// ① 가게 목록 · 검색
//   GET /api/stores?lat=35.869&lng=128.596&category=한식&q=국밥&sort=rating&page=1
//   q    : 검색어 (가게 이름 · 세부 카테고리 · 메뉴 이름에서 찾아요)
//   sort : distance(거리순) · rating(평점순) · rank(랭킹순) · accuracy(정확도순)
//          안 보내면 → 검색어가 있으면 정확도순, 위치가 있으면 거리순, 둘 다 없으면 번호순(관리자 목록)
const SORTS = ["distance", "rating", "rank", "accuracy"];

storesRouter.get("/", async (req, res) => {
  const lat = req.query.lat === undefined ? NaN : Number(req.query.lat);
  const lng = req.query.lng === undefined ? NaN : Number(req.query.lng);
  const hasLocation = !Number.isNaN(lat) && !Number.isNaN(lng);
  const category = typeof req.query.category === "string" ? req.query.category : null;
  const area = typeof req.query.area === "string" ? req.query.area : null; // 지역(동네), 예: 동성로
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const page = Math.max(1, Number(req.query.page) || 1); // 무한 스크롤용 페이지 번호
  const size = 20;                                        // 한 번에 20개씩
  const memberId = req.session.memberId ?? null;          // 로그인했으면 회원 번호 (찜 여부 표시용)

  // 정렬 확인
  const sort = typeof req.query.sort === "string" ? req.query.sort : q ? "accuracy" : hasLocation ? "distance" : "id";
  if (sort !== "id" && !SORTS.includes(sort)) {
    res.status(400).json({ message: "정렬 기준이 올바르지 않아요" });
    return;
  }
  if (sort === "distance" && !hasLocation) {
    res.status(400).json({ message: "거리순은 위치가 필요해요" });
    return;
  }
  if (sort === "accuracy" && !q) {
    res.status(400).json({ message: "정확도순은 검색어가 필요해요" });
    return;
  }

  // 검색 기록 저장: 검색어가 있고 첫 페이지일 때만 (무한 스크롤로 다음 페이지를 불러올 때는 저장하지 않아요)
  if (q && page === 1) await saveSearchLog(q, memberId); // 로그인했으면 회원 번호도 같이 저장

  // 검색어 안의 % _ 는 글자 그대로 찾도록 바꿔요
  const like = q.replace(/[\\%_]/g, "\\$&");

  // 조건 (WHERE)
  const where: string[] = [];
  const whereParams: unknown[] = [];
  if (category) {
    where.push("s.category = ?");
    whereParams.push(category);
  }
  if (area) {
    where.push("s.area = ?");
    whereParams.push(area);
  }
  if (q) {
    where.push(`(s.name LIKE ? OR s.sub_category LIKE ?
             OR EXISTS (SELECT 1 FROM menus m WHERE m.store_id = s.id AND m.name LIKE ?))`);
    whereParams.push(`%${like}%`, `%${like}%`, `%${like}%`);
  }

  // 정렬 (ORDER BY)
  const tieBreak = hasLocation ? "distance, s.id" : "s.id";
  let orderBy = "s.id";
  const orderParams: unknown[] = [];
  if (sort === "distance") orderBy = "distance, s.id";
  if (sort === "rating") orderBy = `s.avg_rating DESC, s.review_count DESC, ${tieBreak}`;
  if (sort === "rank") orderBy = `s.rank_in_category IS NULL, s.rank_in_category, s.avg_rating DESC, ${tieBreak}`;
  if (sort === "accuracy") {
    // 이름이 똑같음 → 이름이 검색어로 시작 → 이름에 포함 → 세부 카테고리에 포함 → 메뉴에만 있음
    orderBy = `CASE WHEN s.name = ? THEN 0
                    WHEN s.name LIKE ? THEN 1
                    WHEN s.name LIKE ? THEN 2
                    WHEN s.sub_category LIKE ? THEN 3
                    ELSE 4 END, ${tieBreak}`;
    orderParams.push(q, `${like}%`, `%${like}%`, `%${like}%`);
  }
  // 조건에 맞는 전체 개수 (검색결과의 "전체 12개") · 페이지와 상관없이 같은 값
  const [[count]] = await db.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total FROM stores s ${where.length ? "WHERE " + where.join(" AND ") : ""}`,
    whereParams
  );
  
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT s.id, s.name, s.category, s.sub_category, s.address, s.area,
            s.avg_rating, s.review_count, s.favorite_count, s.rank_in_category, s.hours,
            s.is_solo_friendly, s.has_group_seats, s.has_parking,
            EXISTS (SELECT 1 FROM menus m WHERE m.store_id = s.id AND m.price <= 10000) AS has_cheap_menu,
            ${hasLocation ? "ROUND(ST_Distance_Sphere(s.location, POINT(?, ?)))" : "NULL"} AS distance,
            ${memberId ? "EXISTS (SELECT 1 FROM favorites f WHERE f.member_id = ? AND f.store_id = s.id)" : "0"} AS is_favorite,
            (SELECT sp.photo_id FROM store_photos sp
              WHERE sp.store_id = s.id ORDER BY sp.sort_order LIMIT 1) AS main_photo_id,
            (SELECT r.content FROM reviews r
              WHERE r.store_id = s.id
              ORDER BY r.rating DESC, r.created_at DESC, r.id DESC LIMIT 1) AS main_review
       FROM stores s
      ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?`,
    [
      ...(hasLocation ? [lng, lat] : []), // POINT는 경도(lng)가 먼저
      ...(memberId ? [memberId] : []),    // 찜 여부
      ...whereParams,
      ...orderParams,
      size,
      (page - 1) * size,
    ]
  );

  // 영업시간으로 영업 상태를 계산하고, 카드 태그(혼밥 · 단체석 · 주차 가능 · 1만원 이하)를 만들어 붙여요
  //   목록에는 영업시간과 태그 원래 칸은 빼고 결과만 보내요
  const items = rows.map(({ hours, is_solo_friendly, has_group_seats, has_parking, has_cheap_menu, ...store }) => ({
    ...store,
    businessStatus: getBusinessStatus(hours),
    tags: [
      is_solo_friendly ? "혼밥" : null,
      has_group_seats ? "단체석" : null,
      has_parking ? "주차 가능" : null,
      has_cheap_menu ? "1만원 이하" : null,
    ].filter((tag) => tag !== null),
  }));

  res.json({ page, total: count.total, items });
});

// ② 가게 상세: GET /api/stores/1
storesRouter.get("/:id", async (req, res) => {
  const id = Number(req.params.id);

  const [stores] = await db.query<RowDataPacket[]>(
    `SELECT id, name, category, sub_category, address, area,
            ST_X(location) AS lng, ST_Y(location) AS lat,
            phone, hours, parking_info, waiting_info,
            is_solo_friendly, has_group_seats, has_parking,
            avg_rating, rating_dist, rank_in_category,
            review_count, favorite_count,
            EXISTS (SELECT 1 FROM favorites f WHERE f.member_id = ? AND f.store_id = stores.id) AS is_favorite
       FROM stores WHERE id = ?`,
    [req.session.memberId ?? 0, id] // 로그인 안 했으면 0번 회원 = 찜 없음
  );

  const store = stores[0];
  if (!store) {
    res.status(404).json({ message: "가게를 찾을 수 없어요" });
    return;
  }

 // 로그인한 회원이 상세를 열면 최근 본 가게에 기록해요
  if (req.session.memberId) await saveRecentView(req.session.memberId, id);

  const [menus] = await db.query<RowDataPacket[]>(
    `SELECT id, name, price, description, photo_id, is_main
       FROM menus WHERE store_id = ? ORDER BY sort_order`,
    [id]
  );

  const [photos] = await db.query<RowDataPacket[]>(
    `SELECT photo_id FROM store_photos WHERE store_id = ? ORDER BY sort_order`,
    [id]
  );

  res.json({
    ...store,
    businessStatus: getBusinessStatus(store.hours),
    menus,
    photoIds: photos.map((p) => p.photo_id),
  });
});