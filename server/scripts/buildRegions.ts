// 전국 행정동 목록 만들기 → server/data/regions.json (위치 변경 팝업의 동 이름 검색용)
//   상권정보 API의 행정구역 조회(baroApi)를 천천히 불러요 (초당 호출 한도가 있어서)
//   행정동이 바뀌었을 때만 다시 실행: npx tsx scripts/buildRegions.ts
import "dotenv/config";
import { writeFileSync } from "fs";
import { call, SIDO } from "../src/utils/storeApi";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function slow(op: string, params: Record<string, string>) {
  for (let tryNo = 1; ; tryNo++) {
    try {
      const result = await call(op, params);
      await wait(300);
      return result.items;
    } catch (err) {
      if (tryNo >= 5) throw err;
      await wait(20000 * tryNo); // 한도 초과면 잠깐 쉬었다가 다시
    }
  }
}

(async () => {
  const sidos = await slow("baroApi", { resId: "dong", catId: "mega" });
  const rows: [string, string, string, string][] = []; // [코드, 시도, 시군구, 동]
  for (const s of sidos) {
    const sigungus = await slow("baroApi", { resId: "dong", catId: "cty", ctprvnCd: String(s.ctprvnCd) });
    for (const g of sigungus) {
      const dongs = await slow("baroApi", { resId: "dong", catId: "admi", signguCd: String(g.signguCd) });
      for (const d of dongs) rows.push([String(d.adongCd), SIDO[d.ctprvnNm] ?? d.ctprvnNm, d.signguNm, d.adongNm]);
    }
    console.log(s.ctprvnNm, rows.length);
  }
  const unique = [...new Map(rows.filter((r) => /^\d{8}$/.test(r[0])).map((r) => [r[0], r])).values()];
  unique.sort((a, b) => a[0].localeCompare(b[0]));
  writeFileSync("data/regions.json", JSON.stringify({ updated: new Date().toISOString().slice(0, 10), rows: unique }));
  console.log("행정동", unique.length, "곳 저장");
  process.exit(0);
})();
