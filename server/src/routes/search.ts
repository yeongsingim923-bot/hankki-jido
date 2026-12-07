import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";

export const searchRouter = Router();

// 검색 기록 저장 (가게 목록 API에서 불러 써요)
//   비로그인은 회원 번호 없이 저장해요. 로그인을 만들면 회원 번호를 같이 넣어요.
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