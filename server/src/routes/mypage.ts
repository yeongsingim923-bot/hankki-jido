import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";

// 마이페이지 · 회원정보 (모두 로그인 필요)
export const mypageRouter = Router();
mypageRouter.use(requireLogin);

// ① 마이페이지 요약: GET /api/mypage
//   닉네임 · 연결된 계정 + 리뷰 · 찜 · 최근 본 가게 개수를 한 번에
mypageRouter.get("/", async (req, res) => {
  const memberId = req.session.memberId!;
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT m.id, m.nickname, m.email, m.social_type, m.profile_photo_id,
            (SELECT COUNT(*) FROM reviews      WHERE member_id = m.id) AS review_count,
            (SELECT COUNT(*) FROM favorites    WHERE member_id = m.id) AS favorite_count,
            (SELECT COUNT(*) FROM recent_views WHERE member_id = m.id) AS recent_view_count
       FROM members m
      WHERE m.id = ?`,
    [memberId]
  );
  if (!rows[0]) {
    res.status(404).json({ message: "회원을 찾을 수 없어요" });
    return;
  }
  res.json(rows[0]);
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
  const conn = await db.getConnection(); // 중간에 실패하면 전부 되돌리려고 하나의 연결로 묶어요
  try {
    await conn.beginTransaction();
    await conn.query(
      `UPDATE stores s
         JOIN (SELECT store_id, COUNT(*) AS cnt FROM reviews WHERE member_id = ? GROUP BY store_id) r
           ON r.store_id = s.id
          SET s.review_count = GREATEST(s.review_count - r.cnt, 0)`,
      [memberId]
    );
    await conn.query(
      `UPDATE stores s
         JOIN favorites f ON f.store_id = s.id AND f.member_id = ?
          SET s.favorite_count = GREATEST(s.favorite_count - 1, 0)`,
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

  req.session.destroy(() => {
    res.clearCookie("hankki.sid");
    res.json({ ok: true });
  });
});