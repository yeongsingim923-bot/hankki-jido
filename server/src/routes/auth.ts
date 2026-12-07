import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";

export const authRouter = Router();

// ① 지금 로그인한 회원: GET /api/auth/me
//   로그인 안 했으면 { member: null } (헤더에서 로그인 전 / 후를 나눌 때 써요)
authRouter.get("/me", async (req, res) => {
  const memberId = req.session.memberId;
  if (!memberId) {
    res.json({ member: null });
    return;
  }

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, nickname, email, social_type, profile_photo_id FROM members WHERE id = ?`,
    [memberId]
  );
  if (!rows[0]) {
    // 회원이 지워졌으면 세션도 정리해요
    req.session.destroy(() => res.json({ member: null }));
    return;
  }
  res.json({ member: rows[0] });
});

// ② 로그아웃: POST /api/auth/logout
authRouter.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("hankki.sid");
    res.json({ ok: true });
  });
});