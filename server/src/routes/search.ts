import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { requireLogin } from "../middlewares/requireLogin";

export const searchRouter = Router();

// 검색 기록 저장 (가게 목록 API에서 불러 써요)
//   로그인한 회원이면 회원 번호를 같이 저장하고, 비로그인은 회원 번호 없이 저장해요.
export async function saveSearchLog(keyword: string, memberId: number | null = null) {
  const word = keyword.replace(/\s+/g, " ").trim().slice(0, 100); // 공백 정리, 최대 100자
  if (!word) return;
  await db.query("INSERT INTO search_logs (keyword, member_id) VALUES (?, ?)", [word, memberId]);
}

// 지금 많이 찾는 검색어 1~10위: GET /api/search/popular
//   기준: 최근 24시간 (임시)
//   순위 변동: 그 전 24시간 순위와 비교 (prevRank가 null이면 새로 들어온 검색어)
searchRouter.get("/popular", async (_req, res) => {
  const [now] = await db.query<RowDataPacket[]>(
    `SELECT keyword, COUNT(*) AS count
       FROM search_logs
      WHERE searched_at >= NOW() - INTERVAL 1 DAY
      GROUP BY keyword
      ORDER BY count DESC, MAX(searched_at) DESC
      LIMIT 10`
  );

  const [before] = await db.query<RowDataPacket[]>(
    `SELECT keyword
       FROM search_logs
      WHERE searched_at >= NOW() - INTERVAL 2 DAY
        AND searched_at <  NOW() - INTERVAL 1 DAY
      GROUP BY keyword
      ORDER BY COUNT(*) DESC, MAX(searched_at) DESC
      LIMIT 10`
  );
  const prevRanks = new Map(before.map((row, i) => [row.keyword, i + 1]));

  res.json({
    baseTime: new Date(), // 기준 시각
    items: now.map((row, i) => ({
      rank: i + 1,
      keyword: row.keyword,
      prevRank: prevRanks.get(row.keyword) ?? null,
    })),
  });
});

const RECENT = 10; // 내 최근 검색어를 몇 개까지 보여 줄지 (임시)

// 내 최근 검색어: GET /api/search/recent  (로그인 필요)
//   같은 검색어는 한 번만, 마지막으로 검색한 순서대로 최대 10개
searchRouter.get("/recent", requireLogin, async (req, res) => {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT keyword, MAX(searched_at) AS searched_at
       FROM search_logs
      WHERE member_id = ?
      GROUP BY keyword
      ORDER BY searched_at DESC
      LIMIT ?`,
    [req.session.memberId!, RECENT]
  );
  res.json({ items: rows });
});

// 최근 검색어 하나 지우기 (X 버튼): DELETE /api/search/recent/국밥  (로그인 필요)
//   기록을 아예 지우지 않고 "내 기록"에서만 빼요 (회원 번호만 비움)
//   → 인기 검색어 집계는 그대로 유지돼요
searchRouter.delete("/recent/:keyword", requireLogin, async (req, res) => {
  const [result] = await db.query<ResultSetHeader>(
    "UPDATE search_logs SET member_id = NULL WHERE member_id = ? AND keyword = ?",
    [req.session.memberId!, req.params.keyword]
  );
  if (result.affectedRows === 0) {
    res.status(404).json({ message: "검색어를 찾을 수 없어요" });
    return;
  }
  res.json({ ok: true });
});

// 최근 검색어 전체 삭제: DELETE /api/search/recent  (로그인 필요)
searchRouter.delete("/recent", requireLogin, async (req, res) => {
  await db.query("UPDATE search_logs SET member_id = NULL WHERE member_id = ?", [req.session.memberId!]);
  res.json({ ok: true });
});

// 연관검색어: GET /api/search/related?q=국밥&area=동성로
//   검색어가 들어간 메뉴 이름 · 세부 카테고리를 보여 줘요 (예: 국밥 → 돼지 국밥, 순대 국밥)
//   area를 보내면 그 지역 가게에 있는 것만 (현재 위치 안에서만)
//   여러 가게에 많이 있는 말이 먼저, 검색어와 똑같은 말은 빼고 최대 10개 (임시)
searchRouter.get("/related", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const area = typeof req.query.area === "string" ? req.query.area : null;
  if (!q) {
    res.json({ items: [] });
    return;
  }
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT word, COUNT(DISTINCT store_id) AS store_count
       FROM (
         SELECT m.name AS word, m.store_id
           FROM menus m JOIN stores s ON s.id = m.store_id
          WHERE m.name LIKE ? AND (? IS NULL OR s.area = ?)
         UNION ALL
         SELECT s.sub_category AS word, s.id AS store_id
           FROM stores s
          WHERE s.sub_category LIKE ? AND (? IS NULL OR s.area = ?)
       ) words
      WHERE word <> ?
      GROUP BY word
      ORDER BY store_count DESC, word
      LIMIT 10`,
    [like, area, area, like, area, area, q]
  );

  res.json({ items: rows.map((row) => row.word) });
});