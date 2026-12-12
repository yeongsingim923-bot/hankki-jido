// 상권정보 API (소상공인시장진흥공단_상가(상권)정보) 연결
//   가게 정보는 DB에 저장하지 않고, 지역(행정동)별로 여기서 받아와요 (기술 의사결정 기록 014)
//   · 지역 목록: 행정동 코드로 그 동의 음식점 전부 (1,000개씩 나눠 받음)
//   · 가게 하나: 상가업소번호로 조회
//   같은 지역을 계속 부르지 않도록 서버 메모리에 잠깐 기억해 둬요 (하루 호출 한도: 개발 계정 10,000번)

import type { RowDataPacket } from "mysql2";
import { db } from "../db";

const BASE = "https://apis.data.go.kr/B553077/api/open/sdsc2";
const PAGE_SIZE = 1000;
const REGION_TTL = 6 * 60 * 60 * 1000; // 지역 목록 기억 시간: 6시간
const STORE_TTL = 6 * 60 * 60 * 1000;  // 가게 하나 기억 시간: 6시간

export const DEFAULT_ADONG_CD = "27110565"; // 기본 지역: 대구 중구 성내1동

// 화면에 보내는 가게 한 줄 (우리 DB 숫자는 붙기 전)
export type ApiStore = {
  id: string;            // 상가업소번호
  name: string;          // 상호명 + 지점명
  category: string;      // 앱 카테고리 8개 중 하나
  sub_category: string;  // 상권정보 소분류 (예: 백반/한정식)
  address: string;       // 도로명 주소 (없으면 지번 주소)
  lat: number;
  lng: number;
  adongCd: string;       // 행정동 코드
  area: string;          // 지역 이름 (예: 대구 중구 성내1동)
};

export class StoreApiError extends Error {}

// 인증키: 공공데이터포털의 "Encoding" 키를 넣어도 되도록 한 번 풀어서 써요
function serviceKey() {
  const raw = process.env.DATA_GO_KR_KEY ?? "";
  if (!raw) throw new StoreApiError("DATA_GO_KR_KEY가 server/.env에 없어요");
  return raw.includes("%") ? decodeURIComponent(raw) : raw;
}

export async function call(op: string, params: Record<string, string>) {
  const query = new URLSearchParams({ serviceKey: serviceKey(), type: "json", ...params });
  let res: Response;
  try {
    res = await fetch(`${BASE}/${op}?${query}`, { signal: AbortSignal.timeout(15000) });
  } catch {
    throw new StoreApiError("상권정보 API에 연결하지 못했어요");
  }
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new StoreApiError(`상권정보 API 응답을 읽지 못했어요 (${res.status})`);
  }
  // 인증키 오류 등은 다른 모양으로 와요
  const authError = json?.OpenAPI_ServiceResponse?.cmmMsgHeader;
  if (authError) throw new StoreApiError(`상권정보 API 오류: ${authError.returnAuthMsg ?? authError.errMsg}`);
  const code = json?.header?.resultCode;
  if (code === "03") return { totalCount: 0, items: [] as any[] }; // 결과 없음
  if (code !== "00") throw new StoreApiError(`상권정보 API 오류: ${json?.header?.resultMsg ?? code}`);
  return { totalCount: Number(json.body?.totalCount ?? 0), items: (json.body?.items ?? []) as any[] };
}

// ---------------------------------------------------------------------
// 업종(소분류 코드) → 앱 카테고리 8개
//   빠진 업종(구내식당 · 뷔페 · 유흥 주점)은 목록에 넣지 않아요
// ---------------------------------------------------------------------
const BY_SMALL: Record<string, string> = {
  I20103: "고기", // 족발/보쌈
  I20107: "고기", // 돼지고기 구이/찜
  I20108: "고기", // 소고기 구이/찜
  I20109: "고기", // 곱창 전골/구이
  I20110: "고기", // 닭/오리고기 구이/찜
  I21003: "양식", // 피자
  I21004: "양식", // 버거
  I21005: "분식", // 토스트/샌드위치/샐러드
  I21006: "고기", // 치킨
  I21007: "분식", // 김밥/만두/분식
  I21099: "분식", // 그 외 기타 간이 음식점
  I21001: "카페·디저트", // 빵/도넛
  I21002: "카페·디저트", // 떡/한과
  I21008: "카페·디저트", // 아이스크림/빙수
  I21103: "술집", // 생맥주 전문
  I21104: "술집", // 요리 주점
};
const BY_MIDDLE: Record<string, string> = {
  I201: "한식",
  I202: "중식",
  I203: "일식",
  I204: "양식",
  I205: "양식", // 동남아시아
  I206: "양식", // 기타 외국
  I212: "카페·디저트",
};

export function toCategory(small: string, middle: string): string | null {
  return BY_SMALL[small] ?? BY_MIDDLE[middle] ?? null;
}

export const SIDO: Record<string, string> = {
  서울특별시: "서울", 부산광역시: "부산", 대구광역시: "대구", 인천광역시: "인천", 광주광역시: "광주",
  대전광역시: "대전", 울산광역시: "울산", 세종특별자치시: "세종", 경기도: "경기", 강원특별자치도: "강원",
  강원도: "강원", 충청북도: "충북", 충청남도: "충남", 전북특별자치도: "전북", 전라북도: "전북",
  전라남도: "전남", 경상북도: "경북", 경상남도: "경남", 제주특별자치도: "제주",
};

function toApiStore(item: any): ApiStore | null {
  const category = toCategory(item.indsSclsCd, item.indsMclsCd);
  if (!category) return null;
  if (/^\**$/.test(String(item.bizesNm ?? "").trim())) return null; // 상호가 전부 가려진(***) 가게는 빼요
  const name = [item.bizesNm, item.brchNm].filter(Boolean).join(" ");
  return {
    id: String(item.bizesId),
    name,
    category,
    sub_category: item.indsSclsNm ?? "",
    address: item.rdnmAdr || item.lnoAdr || "",
    lat: Number(item.lat),
    lng: Number(item.lon),
    adongCd: String(item.adongCd),
    area: [SIDO[item.ctprvnNm] ?? item.ctprvnNm, item.signguNm, item.adongNm].filter(Boolean).join(" "),
  };
}

// ---------------------------------------------------------------------
// 잠깐 기억하기 (같은 요청이 동시에 와도 API는 한 번만 불러요)
// ---------------------------------------------------------------------
type Cached<T> = { at: number; value: Promise<T> };
const regionCache = new Map<string, Cached<ApiStore[]>>();
const storeCache = new Map<string, Cached<ApiStore | null>>();

function remember<T>(cache: Map<string, Cached<T>>, key: string, ttl: number, load: () => Promise<T>) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const value = load();
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key)); // 실패한 결과는 기억하지 않아요
  return value;
}

export function isAdongCd(value: unknown): value is string {
  return typeof value === "string" && /^\d{8}$/.test(value);
}

// 지역(행정동)의 음식점 전부
export function getRegionStores(adongCd: string): Promise<ApiStore[]> {
  return remember(regionCache, adongCd, REGION_TTL, async () => {
    const first = await call("storeListInDong", {
      divId: "adongCd", key: adongCd, indsLclsCd: "I2", numOfRows: String(PAGE_SIZE), pageNo: "1",
    });
    const pages = Math.ceil(first.totalCount / PAGE_SIZE);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
        call("storeListInDong", {
          divId: "adongCd", key: adongCd, indsLclsCd: "I2", numOfRows: String(PAGE_SIZE), pageNo: String(i + 2),
        })
      )
    );
    const seen = new Set<string>();
    const stores: ApiStore[] = [];
    for (const item of [first, ...rest].flatMap((r) => r.items)) {
      const store = toApiStore(item);
      if (!store || seen.has(store.id)) continue;
      seen.add(store.id);
      stores.push(store);
      storeCache.set(store.id, { at: Date.now(), value: Promise.resolve(store) });
    }
    return dedupeStores(stores);
  });
}

// 같은 가게 중복 정리
//   상권정보에는 같은 가게가 다른 번호로 여러 번 들어 있기도 해요 (예: 맥도날드 3줄)
//   이름(띄어쓰기 · 대소문자 무시) + 주소가 같으면 하나만 남겨요. 남길 가게 고르는 순서:
//   ① 우리 데이터(리뷰 · 찜 · 사진 · 메뉴 등)가 있는 가게 → ② 구글 장소를 찾은 가게 → ③ 번호가 작은 가게
async function dedupeStores(stores: ApiStore[]): Promise<ApiStore[]> {
  const keyOf = (s: ApiStore) => `${s.name.replace(/\s+/g, "").toLowerCase()}|${s.address.replace(/\s+/g, "")}`;
  const groups = new Map<string, ApiStore[]>();
  for (const store of stores) {
    const key = keyOf(store);
    groups.set(key, [...(groups.get(key) ?? []), store]);
  }
  const dupIds = [...groups.values()].filter((g) => g.length > 1).flat().map((s) => s.id);
  if (dupIds.length === 0) return stores;

  // 중복된 가게들에 붙은 우리 데이터 수 · 구글 장소 여부
  const ours = new Map<string, number>();
  for (const table of ["reviews", "favorites", "store_photos", "menus", "recent_views"]) {
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT store_id, COUNT(*) AS n FROM ${table} WHERE store_id IN (?) GROUP BY store_id`,
      [dupIds]
    );
    for (const r of rows) ours.set(String(r.store_id), (ours.get(String(r.store_id)) ?? 0) + Number(r.n));
  }
  const [found] = await db.query<RowDataPacket[]>(
    "SELECT store_id FROM google_places WHERE store_id IN (?) AND place_id <> ''",
    [dupIds]
  );
  const google = new Set(found.map((r) => String(r.store_id)));

  const better = (a: ApiStore, b: ApiStore) => {
    const ao = ours.get(a.id) ?? 0;
    const bo = ours.get(b.id) ?? 0;
    if (ao !== bo) return ao > bo;
    if (google.has(a.id) !== google.has(b.id)) return google.has(a.id);
    return a.id < b.id;
  };
  const keep = new Set<string>();
  for (const group of groups.values()) keep.add(group.reduce((best, s) => (better(s, best) ? s : best)).id);
  return stores.filter((s) => keep.has(s.id));
}

// 가게 하나 (없거나 음식점이 아니면 null)
export function getStore(id: string): Promise<ApiStore | null> {
  return remember(storeCache, id, STORE_TTL, async () => {
    const { items } = await call("storeOne", { key: id });
    return items[0] ? toApiStore(items[0]) : null;
  });
}

// 지역 이름 (예: 대구 중구 성내1동). 그 지역에 음식점이 없으면 null
export async function getRegionName(adongCd: string): Promise<string | null> {
  const stores = await getRegionStores(adongCd);
  return stores[0]?.area ?? null;
}
