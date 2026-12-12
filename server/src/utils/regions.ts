// 지역(행정동) 목록 · 찾기 (위치 변경 팝업용)
//   전국 행정동 목록은 server/data/regions.json (scripts/buildRegions.ts로 만든 공공 행정구역 자료)
//   상권정보 API는 초당 호출 한도가 있어서, 목록을 화면 열 때마다 받지 않고 파일로 둬요
import { readFileSync } from "fs";
import path from "path";
import { call } from "./storeApi";
import { distanceM } from "./storeRows";

export type Region = {
  code: string; // 행정동 코드 8자리 (예: 27110565)
  name: string; // 대구 중구 성내1동
  dong: string; // 성내1동
  sigungu: string; // 중구
  sido: string; // 대구
};

let regions: Region[] | null = null;
let byCode: Map<string, Region> | null = null;

export function getAllRegions(): Region[] {
  if (!regions) {
    const file = path.join(__dirname, "../../data/regions.json");
    const data: { rows: [string, string, string, string][] } = JSON.parse(readFileSync(file, "utf8"));
    regions = data.rows.map(([code, sido, sigungu, dong]) => ({
      code,
      name: [sido, sigungu, dong].filter(Boolean).join(" "),
      dong,
      sigungu,
      sido,
    }));
    byCode = new Map(regions.map((r) => [r.code, r]));
  }
  return regions;
}

export function findRegion(code: string) {
  getAllRegions();
  return byCode!.get(code) ?? null;
}

// 이름으로 찾기: "성내" · "동성" · "중구" · "대구 중구"
//   동 이름이 검색어로 시작 → 동 이름에 포함 → 시군구 · 전체 이름에 포함 순서
export function searchRegions(q: string, limit = 30) {
  const word = q.replace(/\s+/g, "");
  if (!word) return [];
  const score = (r: Region) => {
    if (r.dong.startsWith(word)) return 0;
    if (r.dong.includes(word)) return 1;
    if (r.sigungu.includes(word)) return 2;
    if (r.name.replace(/\s+/g, "").includes(word)) return 3;
    return -1;
  };
  return getAllRegions()
    .map((r) => ({ r, s: score(r) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || a.r.name.localeCompare(b.r.name, "ko"))
    .slice(0, limit)
    .map((x) => x.r);
}

// 좌표 → 그 자리의 행정동 (반경 안에서 가장 가까운 상가의 행정동 코드로 알아내요)
export async function regionAt(lat: number, lng: number) {
  for (const radius of ["200", "1000", "3000"]) {
    const { items } = await call("storeListInRadius", {
      radius,
      cx: String(lng),
      cy: String(lat),
      numOfRows: "30",
      pageNo: "1",
    });
    const near = items
      .filter((i: any) => i.adongCd)
      .sort((a: any, b: any) => distanceM(lat, lng, a.lat, a.lon) - distanceM(lat, lng, b.lat, b.lon))[0];
    if (near) return findRegion(String(near.adongCd));
  }
  return null;
}
