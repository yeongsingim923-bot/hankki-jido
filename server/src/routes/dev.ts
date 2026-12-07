import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";

// 개발용 임시 로그인 (소셜 로그인을 붙이기 전까지만 써요)
// ※ 배포 전에 이 파일과 index.ts의 연결 줄을 지우기
export const devRouter = Router();

// 테스트 회원으로 로그인: GET /api/dev/login/1
//   브라우저 주소창에 바로 입력해서 쓸 수 있게 GET으로 만들었어요 (개발용이라서)
devRouter.get("/login/:memberId", async (req, res) => {
  const memberId = Number(req.params.memberId);
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, nickname FROM members WHERE id = ?`,
    [memberId]
  );
  if (!rows[0]) {
    res.status(404).json({ message: "회원을 찾을 수 없어요" });
    return;
  }

  // 로그인할 때마다 세션을 새로 만들어요 (예전 세션을 이어 쓰지 않게)
  req.session.regenerate((err) => {
    if (err) {
      res.status(500).json({ message: "로그인하지 못했어요" });
      return;
    }
    req.session.memberId = memberId;
    res.json({ ok: true, member: rows[0] });
  });
});