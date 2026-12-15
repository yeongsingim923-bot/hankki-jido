import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";
import { upload, savePhoto } from "../utils/photos";
import { DEFAULT_ADONG_CD, getRegionName, isAdongCd, StoreApiError } from "../utils/storeApi";
import { isWeeklyRegion, saveRegion } from "../utils/storeStats";
import { getStoresByIds, resolveArea } from "../utils/storeRows";
import { unlinkKakao } from "../utils/kakao";
import { RECENT_LIMIT } from "./recentViews";

// 마이페이지 · 회원정보 (모두 로그인 필요)
export const mypageRouter = Router();
mypageRouter.use(requireLogin);

// ① 마이페이지 요약: GET /api/mypage?area=27110565
//   닉네임 · 연결된 계정 + 리뷰 · 찜 · 최근 본 가게 개수를 한 번에
//   개수는 지역과 상관없이 전부 (12-15 변경: 예전엔 지금 고른 지역만). 목록과 같게 상권정보에서 없어진 가게는 빼요
mypageRouter.get("/", async (req, res) => {
  const memberId = req.session.memberId!;
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT m.id, m.nickname, m.email, m.social_type, m.profile_photo_id, m.default_adong_cd
       FROM members m
      WHERE m.id = ?`,
    [memberId]
  );
  if (!rows[0]) {
    res.status(404).json({ message: "회원을 찾을 수 없어요" });
    return;
  }

  const area = await resolveArea(req);
  let ids: string[];
  let areaName: string | null;
  try {
    areaName = await getRegionName(area);
    const [mineRows] = await db.query<RowDataPacket[]>(
      `SELECT store_id FROM reviews WHERE member_id = ?
        UNION SELECT store_id FROM favorites WHERE member_id = ?
        UNION SELECT store_id FROM (
          SELECT store_id FROM recent_views WHERE member_id = ? ORDER BY viewed_at DESC, store_id LIMIT ${RECENT_LIMIT}
        ) AS recent`,
      [memberId, memberId, memberId]
    );
    ids = [...(await getStoresByIds(mineRows.map((r) => String(r.store_id)))).keys()];
  } catch (err) {
    if (err instanceof StoreApiError) {
      res.status(502).json({ message: "가게 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요" });
      return;
    }
    throw err;
  }
  const count = async (table: string) => {
    if (ids.length === 0) return 0;
    const [[r]] = await db.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS n FROM ${table} WHERE member_id = ? AND store_id IN (?)`,
      [memberId, ids]
    );
    return Number(r.n);
  };

  const { default_adong_cd, ...member } = rows[0];
  res.json({
    ...member,
    review_count: await count("reviews"),
    favorite_count: await count("favorites"),
    recent_view_count: Math.min(await count("recent_views"), RECENT_LIMIT), // 최근 본 가게는 최근 20곳만
    area: { code: area, name: areaName },
    default_area: default_adong_cd ?? DEFAULT_ADONG_CD,
  });
});

// 기본 지역 바꾸기: PUT /api/mypage/area   { adongCd: "27110565" }
//   기본 지역은 매주 월요일에 랭킹을 계산해서 일주일 동안 고정해요
//   처음 기본 지역이 된 곳은 바로 한 번 계산해 둬요 (월요일까지 기다리지 않게)
mypageRouter.put("/area", async (req, res) => {
  const adongCd = req.body?.adongCd;
  if (!isAdongCd(adongCd)) {
    res.status(400).json({ message: "지역 코드를 확인해 주세요" });
    return;
  }
  let name: string | null;
  try {
    name = await getRegionName(adongCd);
  } catch (err) {
    if (err instanceof StoreApiError) {
      res.status(502).json({ message: "지역 정보를 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요" });
      return;
    }
    throw err;
  }
  if (!name) {
    res.status(404).json({ message: "이 지역에는 가게 정보가 없어요" });
    return;
  }
  const wasWeekly = await isWeeklyRegion(adongCd);
  await db.query("UPDATE members SET default_adong_cd = ? WHERE id = ?", [adongCd, req.session.memberId!]);
  if (!wasWeekly) await saveRegion(adongCd);
  res.json({ ok: true, area: { code: adongCd, name } });
});

// ② 닉네임 변경: PATCH /api/mypage/nickname   { nickname }
//   한글 · 영문 · 숫자 2~10자 (디자인 기준), 다른 사람과 같아도 돼요 (임시)
mypageRouter.patch("/nickname", async (req, res) => {
  const nickname = String(req.body?.nickname ?? "").trim();
  if (!/^[가-힣a-zA-Z0-9]{2,10}$/.test(nickname)) {
    res.status(400).json({ message: "닉네임은 한글 · 영문 · 숫자 2~10자로 입력해 주세요" });
    return;
  }
  await db.query("UPDATE members SET nickname = ? WHERE id = ?", [nickname, req.session.memberId!]);
  res.json({ ok: true, nickname });
});

// ③ 회원 탈퇴: DELETE /api/mypage
//   찜 · 리뷰 · 최근 본 가게 · 최근 위치가 함께 지워져요 (표의 ON DELETE CASCADE)
//   가게의 리뷰 수 · 찜 수는 바로 줄이고, 평균 별점 · 랭킹은 다음 주 1회 계산 때 반영돼요
//   검색 기록은 지우지 않고 회원 번호만 비워요 (인기 검색어 집계 유지)
mypageRouter.delete("/", async (req, res) => {
  const memberId = req.session.memberId!;
  const [who] = await db.query<RowDataPacket[]>("SELECT social_type, social_id FROM members WHERE id = ?", [memberId]);
  const conn = await db.getConnection(); // 중간에 실패하면 전부 되돌리려고 하나의 연결로 묶어요
  try {
    await conn.beginTransaction();
    await conn.query(
      `UPDATE store_stats s
         JOIN (SELECT store_id, COUNT(*) AS cnt FROM reviews WHERE member_id = ? GROUP BY store_id) r
           ON r.store_id = s.store_id
          SET s.review_count = GREATEST(s.review_count - r.cnt, 0)`,
      [memberId]
    );
    await conn.query(
      `UPDATE store_stats s
         JOIN favorites f ON f.store_id = s.store_id AND f.member_id = ?
          SET s.favorite_count = GREATEST(s.favorite_count - 1, 0)`,
      [memberId]
    );
    // 프로필 사진도 먼저 지워요
    await conn.query("DELETE FROM photos WHERE id = (SELECT profile_photo_id FROM members WHERE id = ?)", [memberId]);
// 내 리뷰 사진은 연결만 지워지고 사진 자체는 남아서, 먼저 지워요
    await conn.query(
      "DELETE FROM photos WHERE id IN (SELECT rp.photo_id FROM review_photos rp JOIN reviews r ON r.id = rp.review_id WHERE r.member_id = ?)",
      [memberId]
    ); 
    await conn.query("DELETE FROM members WHERE id = ?", [memberId]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  // 카카오와 연결 끊기 (다음에 로그인하면 동의 화면부터 새로). 실패해도 탈퇴는 끝난 상태라 기록만 남겨요
  if (who[0]?.social_type === "kakao") {
    await unlinkKakao(who[0].social_id).catch((err) => console.error("카카오 연결 끊기 실패", memberId, err));
  }

  req.session.destroy(() => {
    res.clearCookie("hankki.sid");
    res.json({ ok: true });
  });
});

// ④ 프로필 사진 올리기 · 바꾸기: PUT /api/mypage/photo   (form-data, 이름 "photo", 1장)
//   이미 사진이 있으면 새 사진으로 바꾸고 예전 사진은 지워요
mypageRouter.put("/photo", upload.single("photo"), async (req, res) => {
  const memberId = req.session.memberId!;
  if (!req.file) {
    res.status(400).json({ message: "사진 파일을 골라 주세요" });
    return;
  }
  const [found] = await db.query<RowDataPacket[]>("SELECT profile_photo_id FROM members WHERE id = ?", [memberId]);
  const photoId = await savePhoto(req.file.buffer);
  await db.query("UPDATE members SET profile_photo_id = ? WHERE id = ?", [photoId, memberId]);
  if (found[0]?.profile_photo_id) await db.query("DELETE FROM photos WHERE id = ?", [found[0].profile_photo_id]);
  res.json({ photoId });
});

// ⑤ 프로필 사진 지우기 (기본 이미지로): DELETE /api/mypage/photo
mypageRouter.delete("/photo", async (req, res) => {
  const [found] = await db.query<RowDataPacket[]>("SELECT profile_photo_id FROM members WHERE id = ?", [
    req.session.memberId!,
  ]);
  if (!found[0]?.profile_photo_id) {
    res.status(404).json({ message: "프로필 사진이 없어요" });
    return;
  }
  await db.query("DELETE FROM photos WHERE id = ?", [found[0].profile_photo_id]); // profile_photo_id는 자동으로 비워져요
  res.json({ ok: true });
});