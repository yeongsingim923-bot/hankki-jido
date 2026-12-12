// 구글 Places API (New) 연결: 가게 사진 · 영업시간 (기술 의사결정 기록 012)
//   · 상권정보에는 사진 · 영업시간이 없어서 구글에서 받아와요
//   · 구글 약관: 장소 ID만 저장 가능 → google_places 표에 "상가업소번호 ↔ 장소 ID"만 저장
//     사진 · 영업시간 · 이름은 저장하지 않고 열 때마다 받아서 화면에만 보여줘요
//   · 키: server/.env의 GOOGLE_PLACES_KEY (없으면 구글 정보만 빠지고 앱은 그대로 돌아가요)
//   · 무료 한도(월): 가게 찾기 5,000건 · 사진 1,000장 · 영업시간 1,000건
import type { RowDataPacket } from "mysql2";
import { db } from "../db";
import { koreaNow } from "./businessHours";
import type { ApiStore } from "./storeApi";
import { distanceM } from "./storeRows";

const BASE = "https://places.googleapis.com/v1";

export class GoogleError extends Error {}

function apiKey() {
  return (process.env.GOOGLE_PLACES_KEY ?? "").trim();
}
export const googleEnabled = () => apiKey() !== "";

async function call(url: string, init: { method?: string; fields?: string; body?: unknown } = {}) {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey(),
        ...(init.fields ? { "X-Goog-FieldMask": init.fields } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new GoogleError("구글 Places에 연결하지 못했어요");
  }
  const json: any = await res.json().catch(() => null);
  if (!res.ok) throw new GoogleError(`구글 Places 오류 ${res.status}: ${json?.error?.message ?? ""}`);
  return json;
}

// ---------------------------------------------------------------------
// ① 가게 찾기: 상권정보 가게 → 구글 장소 ID
//   처음 한 번만 찾고 google_places 표에 저장 (줄 없음 = 아직 안 찾음, '' = 구글에 없음)
//   찾는 순서: "이름 + 주소" → 못 찾으면 "이름만" → 둘 다 실패할 때만 '' 저장
//   같은 가게 판단: 아래 둘 중 하나
//     · 이름이 서로 포함되고 150m 안
//     · 지역 이름 · "점"을 뺀 브랜드 이름이 두 글자 이상 겹치고, 같은 도로명 주소이거나 30m 안
//       (프랜차이즈: "대구동성로공차" ↔ 구글 "공차 동성로점")
// ---------------------------------------------------------------------
type Candidate = { id: string; name: string; address: string; lat: number; lng: number };

const clean = (s: string) => s.toLowerCase().replace(/[\s()\[\]·.,&'"\-_/]/g, "");

// 이름에서 지역 이름 · 지점 표시 빼기 ("대구동성로공차" → "공차", "공차 동성로점" → "공차")
function brand(name: string, store: ApiStore) {
  const regionWords = new Set<string>(["대구", "대구광역시", "본점", "직영점"]);
  for (const w of [...store.area.split(" "), ...store.address.split(" ")]) {
    if (w.length >= 2 && !/^\d/.test(w)) {
      regionWords.add(w);
      regionWords.add(w.replace(/(특별시|광역시|시|구|군|동|로|길|읍|면)$/, "")); // "동성로" → "동성"
    }
  }
  let s = name;
  for (const w of [...regionWords].filter((w) => w.length >= 2).sort((a, b) => b.length - a.length)) {
    s = s.split(w).join(" ");
  }
  return clean(s.replace(/\S+점(\s|$)/g, " "));
}

// 두 글자의 가장 긴 공통 부분 길이
function commonLen(a: string, b: string) {
  let best = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      let k = 0;
      while (a[i + k] && a[i + k] === b[j + k]) k++;
      if (k > best) best = k;
    }
  }
  return best;
}

// 도로명 주소 끝부분("동성로2길 83")이 같은지
function sameRoad(ours: string, theirs: string) {
  const m = ours.match(/(\S+(?:로|길))\s*(\d+(?:-\d+)?)/);
  if (!m) return false;
  const re = new RegExp(`${m[1]}\\s*${m[2]}(?![\\d-])`);
  return re.test(theirs);
}

function isSame(store: ApiStore, c: Candidate) {
  const d = distanceM(store.lat, store.lng, c.lat, c.lng);
  const a = clean(store.name);
  const b = clean(c.name);
  if (a.length >= 2 && b.length >= 2 && (a.includes(b) || b.includes(a)) && d <= 150) return d;
  if (commonLen(brand(store.name, store), brand(c.name, store)) >= 2 && (sameRoad(store.address, c.address) || d <= 30))
    return d;
  return null;
}

async function textSearch(query: string, store: ApiStore): Promise<Candidate[]> {
  const json = await call(`${BASE}/places:searchText`, {
    method: "POST",
    fields: "places.id,places.displayName,places.formattedAddress,places.location",
    body: {
      textQuery: query,
      languageCode: "ko",
      regionCode: "KR",
      pageSize: 5,
      locationBias: { circle: { center: { latitude: store.lat, longitude: store.lng }, radius: 500 } },
    },
  });
  return (json?.places ?? []).map((p: any) => ({
    id: p.id,
    name: p.displayName?.text ?? "",
    address: p.formattedAddress ?? "",
    lat: p.location?.latitude ?? 0,
    lng: p.location?.longitude ?? 0,
  }));
}

function pick(store: ApiStore, list: Candidate[]) {
  let best: { id: string; d: number } | null = null;
  for (const c of list) {
    const d = isSame(store, c);
    if (d !== null && (!best || d < best.d)) best = { id: c.id, d };
  }
  return best?.id ?? null;
}

const finding = new Map<string, Promise<string | null>>(); // 같은 가게를 동시에 두 번 찾지 않도록

// 장소 ID (구글에 없으면 null)
export function findPlaceId(store: ApiStore): Promise<string | null> {
  const running = finding.get(store.id);
  if (running) return running;
  const job = (async () => {
    const [rows] = await db.query<RowDataPacket[]>("SELECT place_id FROM google_places WHERE store_id = ?", [store.id]);
    if (rows.length) return rows[0].place_id ? String(rows[0].place_id) : null;

    const found =
      pick(store, await textSearch(`${store.name} ${store.address}`, store)) ??
      pick(store, await textSearch(store.name, store));
    await db.query("INSERT IGNORE INTO google_places (store_id, place_id) VALUES (?, ?)", [store.id, found ?? ""]);
    return found;
  })().finally(() => finding.delete(store.id));
  finding.set(store.id, job);
  return job;
}

// ---------------------------------------------------------------------
// ② 영업시간 → 화면 글자 · 지금 영업 상태
//   구글 periods: [{ open: {day(0=일), hour, minute}, close: {...} }] · close가 없으면 24시간 영업
// ---------------------------------------------------------------------
type Point = { day: number; hour: number; minute: number };
type Period = { open: Point; close?: Point };

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
const DAY = 24 * 60;
const WEEK = 7 * DAY;
const SOON = 30;
const toWeekMin = (p: Point) => p.day * DAY + p.hour * 60 + p.minute;
const hhmm = (p: Point) => `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;

export type HoursText = { today: string; breakTime: string; holiday: string };
export type OpenStatus = "open" | "break" | "soon" | "closed";

export function readGoogleHours(periods: Period[], now = new Date()): { status: OpenStatus; text: HoursText } {
  const { day, min } = koreaNow(now);
  const allDay = periods.length === 1 && !periods[0].close;
  if (allDay) return { status: "open", text: { today: "24시간 영업", breakTime: "없음", holiday: "연중무휴" } };

  // 지금 상태
  const ranges = periods
    .filter((p) => p.close)
    .map((p) => {
      const s = toWeekMin(p.open);
      let e = toWeekMin(p.close!);
      if (e <= s) e += WEEK;
      return [s, e] as const;
    });
  const t = day * DAY + min;
  const inside = ranges.some(([s, e]) => (t >= s && t < e) || (t + WEEK >= s && t + WEEK < e));
  let status: OpenStatus = "closed";
  if (inside) status = "open";
  else {
    const untilOpen = Math.min(...ranges.map(([s]) => (s - t + WEEK) % WEEK));
    // 오늘 열었다가 닫은 영업이 있어야 브레이크 (새벽에 닫은 어제 영업은 빼요)
    const endedToday = ranges.some(([s, e]) => s >= day * DAY && s < t && e <= t);
    if (untilOpen <= SOON) status = "soon";
    else if (endedToday && min + untilOpen < DAY) status = "break"; // 오늘 다시 열어요
  }

  // 화면 글자
  const todays = periods.filter((p) => p.open.day === day).sort((a, b) => toWeekMin(a.open) - toWeekMin(b.open));
  const today = todays.length ? `${hhmm(todays[0].open)} - ${hhmm(todays.at(-1)!.close ?? todays.at(-1)!.open)}` : "휴무";
  const breakTime = todays.length >= 2 ? `${hhmm(todays[0].close!)} - ${hhmm(todays[1].open)}` : "없음";
  const offDays = DAYS.filter((_, i) => !periods.some((p) => p.open.day === i));
  const holiday = offDays.length ? `매주 ${offDays.join(" · ")}요일` : "연중무휴";
  return { status, text: { today, breakTime, holiday } };
}

// ---------------------------------------------------------------------
// ③ 장소 정보 받기 (사진 n장 + 영업시간) · 저장하지 않아요
// ---------------------------------------------------------------------
export type GooglePhoto = { url: string; author: string; authorUrl: string | null };
export type GoogleInfo = {
  found: boolean;
  status: OpenStatus | "permanent" | "temporary" | null; // permanent = 폐업, temporary = 임시 휴업
  hours: HoursText | null;
  photos: GooglePhoto[];
  mapsUrl: string | null;
};

const NOT_FOUND: GoogleInfo = { found: false, status: null, hours: null, photos: [], mapsUrl: null };

export async function getGoogleInfo(
  store: ApiStore,
  opts: { photos: number; width: number; hours: boolean }
): Promise<GoogleInfo> {
  if (!googleEnabled()) return NOT_FOUND;
  const placeId = await findPlaceId(store);
  if (!placeId) return NOT_FOUND;

  const fields = ["businessStatus", "googleMapsUri"];
  if (opts.photos > 0) fields.push("photos");
  if (opts.hours) fields.push("regularOpeningHours");
  const place = await call(`${BASE}/places/${encodeURIComponent(placeId)}?languageCode=ko`, { fields: fields.join(",") });

  let status: GoogleInfo["status"] = null;
  let hours: HoursText | null = null;
  if (place.businessStatus === "CLOSED_PERMANENTLY") status = "permanent";
  else if (place.businessStatus === "CLOSED_TEMPORARILY") status = "temporary";
  else if (opts.hours && place.regularOpeningHours?.periods?.length) {
    const read = readGoogleHours(place.regularOpeningHours.periods);
    status = read.status;
    hours = read.text;
  }

  // 사진: 키가 드러나지 않도록 서버에서 실제 사진 주소(photoUri)로 바꿔서 보내요
  const photos = await Promise.all(
    (place.photos ?? []).slice(0, opts.photos).map(async (p: any): Promise<GooglePhoto | null> => {
      try {
        const media = await call(`${BASE}/${p.name}/media?maxWidthPx=${opts.width}&skipHttpRedirect=true`);
        const who = p.authorAttributions?.[0];
        return { url: media.photoUri, author: who?.displayName ?? "", authorUrl: who?.uri ?? null };
      } catch {
        return null;
      }
    })
  );

  return {
    found: true,
    status,
    hours,
    photos: photos.filter((p): p is GooglePhoto => !!p?.url),
    mapsUrl: place.googleMapsUri ?? null,
  };
}
