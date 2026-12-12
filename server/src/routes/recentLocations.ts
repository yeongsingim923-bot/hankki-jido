import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";
import { isAdongCd } from "../utils/storeApi";
import { findRegion } from "../utils/regions";

export const recentLocationsRouter = Router();
recentLocationsRouter.use(requireLogin); // 이 아래 API는 모두 로그인한 회원만

const KEEP = 10; // 회원마다 최근 위치를 몇 개까지 남길지 (임시)

// ① 내 최근 위치: GET /api/recent-locations (최근에 설정한 순, 최대 10개)
//   code: 행정동 코드 · name: "대구 중구 성내1동"
recentLocationsRouter.get("/", async (req, res) => {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, adong_cd AS code, name, ST_Y(location) AS lat, ST_X(location) AS lng, set_at
       FROM recent_locations
      WHERE member_id = ? AND adong_cd IS NOT NULL
      ORDER BY set_at DESC, id DESC
      LIMIT ?`,
    [req.session.memberId!, KEEP]
  );
  res.json({ items: rows });
});

// ② 위치 설정 기록: POST /api/recent-locations   { adongCd, lat?, lng? }
//   위치 변경 팝업에서 지역을 고를 때 불러요 (lat · lng는 "현재 위치"로 골랐을 때만)
//   같은 지역이 이미 있으면 지우고 맨 앞에 다시 넣어요 (중복 없이), 10개가 넘으면 오래된 것부터 지워요
recentLocationsRouter.post("/", async (req, res) => {
  const memberId = req.session.memberId!;
  const adongCd = req.body?.adongCd;
  if (!isAdongCd(adongCd)) {
    res.status(400).json({ message: "지역 코드를 확인해 주세요" });
    return;
  }
  const region = await findRegion(adongCd);
  if (!region) {
    res.status(404).json({ message: "지역을 찾을 수 없어요" });
    return;
  }
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  const hasPoint = req.body?.lat != null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  await db.query("DELETE FROM recent_locations WHERE member_id = ? AND adong_cd = ?", [memberId, adongCd]);
  const [result] = await db.query<ResultSetHeader>(
    hasPoint
      ? "INSERT INTO recent_locations (member_id, name, adong_cd, location) VALUES (?, ?, ?, POINT(?, ?))"
      : "INSERT INTO recent_locations (member_id, name, adong_cd) VALUES (?, ?, ?)",
    hasPoint ? [memberId, region.name, adongCd, lng, lat] : [memberId, region.name, adongCd] // POINT는 경도(lng)가 먼저
  );

  // 최근 10개만 남기기
  await db.query(
    `DELETE FROM recent_locations
      WHERE member_id = ?
        AND id NOT IN (SELECT id FROM (
              SELECT id FROM recent_locations WHERE member_id = ?
               ORDER BY set_at DESC, id DESC LIMIT ?) AS keep_rows)`,
    [memberId, memberId, KEEP]
  );

  res.status(201).json({ id: result.insertId });
});

// ③ 하나 지우기 (X 버튼): DELETE /api/recent-locations/3
recentLocationsRouter.delete("/:id", async (req, res) => {
  const [result] = await db.query<ResultSetHeader>(
    "DELETE FROM recent_locations WHERE id = ? AND member_id = ?",
    [Number(req.params.id), req.session.memberId!]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "기록을 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// ④ 전체 삭제: DELETE /api/recent-locations
recentLocationsRouter.delete("/", async (req, res) => {
  await db.query("DELETE FROM recent_locations WHERE member_id = ?", [req.session.memberId!]);
  res.json({ ok: true });
});
