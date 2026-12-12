import cron from "node-cron";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { saveRegion, weeklyRegions } from "../utils/storeStats";

// 주 1회 계산: 평균 별점 · 별점 현황 · 랭킹 (리뷰 수 · 찜 수는 바로 반영이라 여기서 안 해요)
//   계산하는 지역: 기본 지역 성내1동 + 로그인 회원들이 고른 기본 지역 (기술 의사결정 기록 014)
//   그 밖의 지역은 열 때마다 계산해서 여기서는 하지 않아요
export async function runWeeklyStats() {
  const regions = await weeklyRegions();
  for (const adongCd of regions) await saveRegion(adongCd);
  console.log(`주 1회 계산 완료 (지역 ${regions.length}곳):`, new Date().toISOString());
}

// 예약: 매주 월요일 0시(한국 시간)
//   + 서버를 켤 때 7일 넘게 계산을 안 했으면 바로 한 번 (서버가 꺼져 있어서 놓친 경우 대비)
export function startWeeklyJob() {
  cron.schedule("0 0 * * 1", () => {
    runWeeklyStats().catch((err) => console.error("주 1회 계산 실패:", err));
  }, { timezone: "Asia/Seoul" });

  db.query<RowDataPacket[]>(
    `SELECT COUNT(*) > 0 AND (MAX(rated_at) IS NULL OR MAX(rated_at) < NOW() - INTERVAL 7 DAY) AS late
       FROM store_stats`
  )
    .then(([rows]) => (rows[0]?.late ? runWeeklyStats() : undefined))
    .catch((err) => console.error("주 1회 계산 확인 실패:", err));
}
