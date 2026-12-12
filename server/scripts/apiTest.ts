// 서버 API 통합 테스트 (테스트케이스 자동 확인)
//   서버(3000번)를 켜 둔 상태에서, server 폴더에서: npx tsx scripts/apiTest.ts
//   - 테스트 회원 1번(dev-test)으로 개발용 임시 로그인을 해요 → 배포 전 임시 로그인을 지우면 이 테스트도 같이 정리
//   - 시험으로 만든 리뷰 · 찜 · 최근 기록 · 탈퇴용 회원은 끝날 때 모두 지워요
//   - 결과: 케이스마다 통과 / 실패, 마지막에 통과율
import "dotenv/config";
import sharp from "sharp";
import type { RowDataPacket } from "mysql2";
import { db } from "../src/db";

const BASE = process.env.TEST_BASE ?? "http://localhost:3000";
const AREA = "47111525"; // 포항시 남구 상대동 (시연 데이터)
const DEFAULT_AREA = "27110565"; // 기본 지역 성내1동
const SEED_STORE = "MA0101202211A0057161"; // 77청춘짬뽕 (시연 데이터: 메뉴 4 · 리뷰 10)
const TEST_STORE = "MA010120220811840401"; // 비트코인소주방 (시연 데이터 없음 → 시험 리뷰 · 찜을 여기에)
const TEST_MEMBER = 1;

type Result = { id: string; title: string; ok: boolean; note: string };
const results: Result[] = [];

// 쿠키를 기억하는 간단한 브라우저 (회원마다 하나)
class Client {
  cookie = "";
  async req(method: string, path: string, body?: unknown, extra: RequestInit = {}) {
    const headers: Record<string, string> = { ...(extra.headers as Record<string, string>) };
    if (this.cookie) headers.cookie = this.cookie;
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers["content-type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(BASE + path, { method, headers, body: payload, redirect: "manual", ...extra });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) {
      const pair = c.split(";")[0];
      if (pair.startsWith("hankki.sid=")) this.cookie = pair;
    }
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, json, headers: res.headers };
  }
  get = (p: string) => this.req("GET", p);
}

async function check(id: string, title: string, fn: () => Promise<string | void>) {
  try {
    const note = (await fn()) ?? "";
    results.push({ id, title, ok: true, note });
    console.log(`  통과  ${id} ${title}${note ? ` (${note})` : ""}`);
  } catch (err) {
    const note = err instanceof Error ? err.message : String(err);
    results.push({ id, title, ok: false, note });
    console.log(`✖ 실패  ${id} ${title} → ${note}`);
  }
}

function expect(cond: unknown, message: string): asserts cond {
  if (!cond) throw new Error(message);
}

const isSorted = (list: number[], dir: "asc" | "desc") =>
  list.every((v, i) => i === 0 || (dir === "asc" ? list[i - 1] <= v : list[i - 1] >= v));

async function png(color: string) {
  return sharp({ create: { width: 200, height: 150, channels: 3, background: color } }).png().toBuffer();
}

async function photoForm(fields: Record<string, string>, count: number) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  for (let i = 0; i < count; i++) form.append("photos", new Blob([new Uint8Array(await png(i % 2 ? "#e67e22" : "#2980b9"))], { type: "image/png" }), `t${i}.png`);
  return form;
}

async function statsOf(storeId: string) {
  const [rows] = await db.query<RowDataPacket[]>("SELECT review_count, favorite_count FROM store_stats WHERE store_id = ?", [storeId]);
  return { review: Number(rows[0]?.review_count ?? 0), favorite: Number(rows[0]?.favorite_count ?? 0) };
}

async function main() {
  const guest = new Client();
  const user = new Client();

  // 테스트 회원 원래 값 (끝나고 되돌리기)
  const [[orig]] = await db.query<RowDataPacket[]>("SELECT nickname, default_adong_cd FROM members WHERE id = ?", [TEST_MEMBER]);
  expect(orig, "테스트 회원 1번이 없어요");
  const [[logMax]] = await db.query<RowDataPacket[]>("SELECT COALESCE(MAX(id), 0) AS m FROM search_logs");
  logStart = Number(logMax.m);

  console.log("\n① 가게 목록 · 랭킹");
  await check("API-01", "지역 없이 목록 → 기본 지역 성내1동", async () => {
    const r = await guest.get("/api/stores");
    expect(r.status === 200, `상태 ${r.status}`);
    expect(r.json.region.code === DEFAULT_AREA, `지역 ${r.json.region.code}`);
    expect(r.json.items.length === 20 && r.json.total > 20, `개수 ${r.json.items.length}/${r.json.total}`);
    return `전체 ${r.json.total}곳`;
  });
  await check("API-02", "상대동 목록 · 20개씩 · 2쪽은 다른 가게", async () => {
    const p1 = await guest.get(`/api/stores?area=${AREA}`);
    const p2 = await guest.get(`/api/stores?area=${AREA}&page=2`);
    expect(p1.json.region.name?.includes("상대동"), "지역 이름");
    const ids = new Set(p1.json.items.map((s: any) => s.id));
    expect(p2.json.items.length === 20 && p2.json.items.every((s: any) => !ids.has(s.id)), "2쪽이 1쪽과 겹쳐요");
    return `전체 ${p1.json.total}곳`;
  });
  await check("API-03", "카테고리 거르기 (한식)", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&category=${encodeURIComponent("한식")}`);
    expect(r.json.total > 0 && r.json.items.every((s: any) => s.category === "한식"), "한식이 아닌 가게가 섞여요");
    return `${r.json.total}곳`;
  });
  await check("API-04", "랭킹순: 리뷰 있는 가게가 위, 업종마다 1위부터", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&sort=rank`);
    const top = r.json.items.slice(0, 8);
    expect(top.every((s: any) => s.review_count > 0), "TOP 8에 리뷰 없는 가게");
    expect(top[0].id === "MA010120220805219454", `1위 ${top[0].name}`);
    return top.map((s: any) => s.name).slice(0, 3).join(" > ");
  });
  await check("API-05", "평점순: 평균 별점 높은 순", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&sort=rating`);
    expect(isSorted(r.json.items.map((s: any) => Number(s.avg_rating)), "desc"), "순서가 달라요");
  });
  await check("API-06", "거리순: 가까운 순 · 거리 표시", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&sort=distance&lat=36.0083&lng=129.3594`);
    const d = r.json.items.map((s: any) => Number(s.distance));
    expect(d.every((v: number) => !Number.isNaN(v)) && isSorted(d, "asc"), "거리 순서");
  });
  await check("API-07", "가게 카드: 대표 리뷰 · 1만원 이하 태그 · 영업 상태", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&sort=rank`);
    const s = r.json.items.find((x: any) => x.id === SEED_STORE);
    const [top] = await db.query<RowDataPacket[]>("SELECT content FROM reviews WHERE store_id = ? ORDER BY rating DESC, created_at DESC LIMIT 1", [SEED_STORE]);
    expect(s?.main_review === top[0].content, "대표 리뷰(가장 높은 별점 중 최신)");
    expect(Array.isArray(s.tags) && s.tags.includes("1만원 이하"), "1만원 이하 메뉴가 있는데 태그가 없어요");
    // 영업 상태: 우리 영업시간이 없으면 null → 화면이 구글 영업시간으로 채워요
    expect(s.businessStatus === null || typeof s.businessStatus === "string", "영업 상태");
    return `태그 ${s.tags.join(",") || "없음"} · ${s.businessStatus}`;
  });

  console.log("\n② 검색 · 검색어");
  await check("API-08", "이름 검색 (짬뽕) → 77청춘짬뽕", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&q=${encodeURIComponent("짬뽕")}`);
    expect(r.json.items.some((s: any) => s.id === SEED_STORE), "결과에 없어요");
    return `${r.json.total}곳`;
  });
  await check("API-09", "메뉴로 검색 (차돌짬뽕 → 메뉴에만 있음)", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&q=${encodeURIComponent("차돌짬뽕")}&log=0`);
    expect(r.json.items[0]?.id === SEED_STORE, `첫 결과 ${r.json.items[0]?.name}`);
  });
  await check("API-10", "주소로 검색 (포스코대로)", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&q=${encodeURIComponent("포스코대로")}&log=0`);
    expect(r.json.total > 0, "결과 없음");
    return `${r.json.total}곳`;
  });
  await check("API-11", "결과 없는 검색어 → 0곳", async () => {
    const r = await guest.get(`/api/stores?area=${AREA}&q=${encodeURIComponent("없는가게이름쀍")}&log=0`);
    expect(r.status === 200 && r.json.total === 0, `${r.json.total}곳`);
  });
  await check("API-12", "검색 기록: 첫 쪽만 저장, log=0 · 2쪽은 저장 안 함", async () => {
    const [[a]] = await db.query<RowDataPacket[]>("SELECT COUNT(*) n FROM search_logs WHERE id > ?", [logMax.m]);
    await guest.get(`/api/stores?area=${AREA}&q=${encodeURIComponent("짬뽕")}&page=2`);
    await guest.get(`/api/stores?area=${AREA}&q=${encodeURIComponent("짬뽕")}&log=0`);
    const [[b]] = await db.query<RowDataPacket[]>("SELECT COUNT(*) n FROM search_logs WHERE id > ?", [logMax.m]);
    expect(Number(a.n) === 1 && Number(b.n) === 1, `기록 ${a.n} → ${b.n}`);
  });
  await check("API-13", "인기 검색어 1~10위 · 기준 시각", async () => {
    const r = await guest.get("/api/search/popular");
    expect(r.json.baseTime && r.json.items.length <= 10 && r.json.items.every((x: any, i: number) => x.rank === i + 1), "모양");
    return `${r.json.items.length}개`;
  });
  await check("API-14", "연관검색어 (짬 → 지역 안 메뉴 · 세부 카테고리)", async () => {
    const r = await guest.get(`/api/search/related?q=${encodeURIComponent("짬")}&area=${AREA}`);
    expect(r.status === 200 && Array.isArray(r.json.items), "모양");
    return r.json.items.slice(0, 4).join(", ");
  });
  await check("API-15", "최근 검색어: 비회원은 401", async () => {
    const r = await guest.get("/api/search/recent");
    expect(r.status === 401, `상태 ${r.status}`);
  });

  console.log("\n③ 로그인");
  await check("API-16", "비회원 내 정보 → member: null", async () => {
    const r = await guest.get("/api/auth/me");
    expect(r.json.member === null, JSON.stringify(r.json));
  });
  await check("API-17", "카카오 로그인 시작 → 카카오로 이동, 바깥 주소는 next로 못 씀", async () => {
    const r = await guest.req("GET", "/api/auth/kakao?next=https://evil.example.com");
    expect(r.status === 302 && String(r.headers.get("location")).startsWith("https://kauth.kakao.com/"), `상태 ${r.status}`);
    const [[s]] = await db.query<RowDataPacket[]>("SELECT data FROM sessions WHERE session_id = ?", [
      decodeURIComponent(guest.cookie.split("=")[1] ?? "").replace(/^s:/, "").split(".")[0],
    ]);
    const next = s ? JSON.parse(s.data).loginNext : "(세션 없음)";
    expect(next === "/", `next ${next}`);
  });
  await check("API-18", "테스트 회원 로그인 → 내 정보", async () => {
    await user.get(`/api/dev/login/${TEST_MEMBER}`);
    const r = await user.get("/api/auth/me");
    expect(r.json.member?.id === TEST_MEMBER, JSON.stringify(r.json));
  });
  await check("API-19", "관리자 API는 관리자 로그인 없이 401", async () => {
    const a = await guest.req("POST", "/api/admin/jobs/weekly");
    const b = await user.req("POST", "/api/admin/jobs/weekly");
    expect(a.status === 401 && b.status === 401, `${a.status} / ${b.status}`);
  });
  await check("API-20", "관리자 로그인: 틀린 비밀번호 → 실패", async () => {
    const r = await new Client().req("POST", "/api/admin/auth/login", { id: "wrong", password: "wrong-password" });
    expect(r.status === 401 || r.status === 400, `상태 ${r.status}`);
  });

  console.log("\n④ 가게 상세 · 사진");
  await check("API-21", "상세: 메뉴(대표 먼저) · 평균 별점 · 별점 현황 · 랭킹", async () => {
    const r = await guest.get(`/api/stores/${SEED_STORE}`);
    const d = r.json;
    const menus = d.menus ?? [];
    expect(r.status === 200 && menus.length === 4, `메뉴 ${menus.length}`);
    expect(menus[0].is_main && menus[1].is_main && !menus[2].is_main, "대표 메뉴 순서");
    expect(menus.every((m: any) => String(m.name).startsWith("(예시)_")), "예시 표시");
    expect(Number(d.avg_rating) === 4.6 && d.review_count === 10, `${d.avg_rating} · ${d.review_count}`);
    const dist = d.rating_dist ?? {};
    expect(Object.values(dist).reduce((a: number, b) => a + Number(b), 0) === 10, "별점 현황 합");
    expect(d.rank_in_category === 1, `랭킹 ${d.rank_in_category}`);
  });
  await check("API-22", "없는 가게 → 404", async () => {
    const r = await guest.get("/api/stores/MA0000000000000000");
    expect(r.status === 404, `상태 ${r.status}`);
  });
  await check("API-23", "없는 사진 → 404", async () => {
    const r = await guest.get("/api/photos/999999999");
    expect(r.status === 404, `상태 ${r.status}`);
  });

  console.log("\n⑤ 리뷰");
  let reviewId = 0;
  let photoIds: number[] = [];
  await check("API-24", "가게 리뷰 목록 정렬 (최신 · 높은 별점 · 낮은 별점)", async () => {
    const latest = await guest.get(`/api/stores/${SEED_STORE}/reviews`);
    const high = await guest.get(`/api/stores/${SEED_STORE}/reviews?sort=high`);
    const low = await guest.get(`/api/stores/${SEED_STORE}/reviews?sort=low`);
    expect(isSorted(latest.json.items.map((x: any) => Date.parse(x.created_at)), "desc"), "최신순");
    expect(isSorted(high.json.items.map((x: any) => x.rating), "desc"), "높은 별점 순");
    expect(isSorted(low.json.items.map((x: any) => x.rating), "asc"), "낮은 별점 순");
    const bad = await guest.get(`/api/stores/${SEED_STORE}/reviews?sort=xxx`);
    expect(bad.status === 400, "잘못된 정렬");
  });
  await check("API-25", "비회원 리뷰 쓰기 → 401", async () => {
    const r = await guest.req("POST", `/api/stores/${TEST_STORE}/reviews`, { rating: 5, content: "시험" });
    expect(r.status === 401, `상태 ${r.status}`);
  });
  await check("API-26", "잘못된 리뷰 → 400 (별점 0 · 6 · 빈 내용 · 501자)", async () => {
    const cases = [
      { rating: 0, content: "시험" },
      { rating: 6, content: "시험" },
      { rating: 3.5, content: "시험" },
      { rating: 5, content: "   " },
      { rating: 5, content: "가".repeat(501) },
    ];
    for (const c of cases) {
      const r = await user.req("POST", `/api/stores/${TEST_STORE}/reviews`, c);
      expect(r.status === 400, `${JSON.stringify(c).slice(0, 30)} → ${r.status}`);
    }
  });
  await check("API-27", "사진 6장 → 거절", async () => {
    const r = await user.req("POST", `/api/stores/${TEST_STORE}/reviews`, await photoForm({ rating: "5", content: "시험" }, 6));
    expect(r.status === 400, `상태 ${r.status}`);
  });
  await check("API-28", "리뷰 쓰기 (사진 2장) → 리뷰 수 바로 +1", async () => {
    const before = await statsOf(TEST_STORE);
    const r = await user.req("POST", `/api/stores/${TEST_STORE}/reviews`, await photoForm({ rating: "4", content: "API 시험 리뷰 (곧 지워요)" }, 2));
    expect(r.status === 201 && r.json.photoCount === 2, `상태 ${r.status}`);
    reviewId = r.json.id;
    const after = await statsOf(TEST_STORE);
    expect(after.review === before.review + 1, `리뷰 수 ${before.review} → ${after.review}`);
    const mine = await user.get(`/api/reviews/${reviewId}`);
    photoIds = mine.json.photoIds;
    expect(photoIds.length === 2, "사진 번호");
    const img = await fetch(`${BASE}/api/photos/${photoIds[0]}`);
    expect(img.status === 200 && img.headers.get("content-type") === "image/jpeg", "사진이 JPEG로 저장");
  });
  await check("API-29", "내 리뷰 목록에 보임 · 목록의 is_mine", async () => {
    const r = await user.get(`/api/reviews/mine?area=${AREA}`);
    expect(r.json.items.some((x: any) => x.id === reviewId), "내 리뷰에 없음");
    const list = await user.get(`/api/stores/${TEST_STORE}/reviews`);
    expect(list.json.items.find((x: any) => x.id === reviewId)?.is_mine == 1, "is_mine");
  });
  await check("API-30", "다른 사람 리뷰 고치기 · 지우기 → 404", async () => {
    const [[other]] = await db.query<RowDataPacket[]>("SELECT id FROM reviews WHERE store_id = ? LIMIT 1", [SEED_STORE]);
    const a = await user.req("PUT", `/api/reviews/${other.id}`, { rating: 1, content: "남의 리뷰" });
    const b = await user.req("DELETE", `/api/reviews/${other.id}`);
    expect(a.status === 404 && b.status === 404, `${a.status} / ${b.status}`);
  });
  await check("API-31", "리뷰 수정: 사진 1장 남기고 1장 추가, 빠진 사진은 삭제", async () => {
    const form = await photoForm({ rating: "5", content: "API 시험 리뷰 (수정)", keepPhotoIds: String(photoIds[0]) }, 1);
    const r = await user.req("PUT", `/api/reviews/${reviewId}`, form);
    expect(r.status === 200 && r.json.photoCount === 2, `상태 ${r.status} · ${JSON.stringify(r.json)}`);
    const mine = await user.get(`/api/reviews/${reviewId}`);
    expect(mine.json.rating === 5 && mine.json.photoIds.includes(photoIds[0]) && !mine.json.photoIds.includes(photoIds[1]), "수정 결과");
    const [gone] = await db.query<RowDataPacket[]>("SELECT id FROM photos WHERE id = ?", [photoIds[1]]);
    expect(gone.length === 0, "뺀 사진이 남아 있어요");
    photoIds = mine.json.photoIds;
  });
  await check("API-32", "리뷰 삭제 → 리뷰 수 -1 · 사진도 삭제", async () => {
    const before = await statsOf(TEST_STORE);
    const r = await user.req("DELETE", `/api/reviews/${reviewId}`);
    expect(r.status === 200, `상태 ${r.status}`);
    const after = await statsOf(TEST_STORE);
    expect(after.review === before.review - 1, `리뷰 수 ${before.review} → ${after.review}`);
    const [left] = await db.query<RowDataPacket[]>("SELECT id FROM photos WHERE id IN (?)", [photoIds]);
    expect(left.length === 0, "사진이 남아 있어요");
    reviewId = 0;
  });

  console.log("\n⑥ 찜 · 최근 본 가게 · 최근 위치");
  await check("API-33", "비회원 찜 → 401", async () => {
    const r = await guest.req("PUT", `/api/favorites/${TEST_STORE}`);
    expect(r.status === 401, `상태 ${r.status}`);
  });
  await check("API-34", "찜하기 두 번 → 찜 수는 1만 늘어요 · 내 찜 목록", async () => {
    const before = await statsOf(TEST_STORE);
    await user.req("PUT", `/api/favorites/${TEST_STORE}`);
    await user.req("PUT", `/api/favorites/${TEST_STORE}`);
    const after = await statsOf(TEST_STORE);
    expect(after.favorite === before.favorite + 1, `찜 수 ${before.favorite} → ${after.favorite}`);
    const list = await user.get(`/api/favorites?area=${AREA}`);
    expect(list.json.items.some((s: any) => s.id === TEST_STORE), "찜 목록에 없음");
    const detail = await user.get(`/api/stores/${TEST_STORE}`);
    expect(detail.json.is_favorite == 1, "상세의 찜 여부");
  });
  await check("API-35", "찜 목록 필터 (open · closed · 잘못된 값 400)", async () => {
    const open = await user.get(`/api/favorites?area=${AREA}&status=open`);
    const closed = await user.get(`/api/favorites?area=${AREA}&status=closed`);
    const bad = await user.get(`/api/favorites?status=xxx`);
    expect(open.status === 200 && closed.status === 200 && bad.status === 400, `${open.status}/${closed.status}/${bad.status}`);
    expect(open.json.items.length + closed.json.items.length === open.json.total, "합계");
  });
  await check("API-36", "찜 취소 두 번 → 찜 수 0 아래로 안 내려감", async () => {
    const before = await statsOf(TEST_STORE);
    await user.req("DELETE", `/api/favorites/${TEST_STORE}`);
    await user.req("DELETE", `/api/favorites/${TEST_STORE}`);
    const after = await statsOf(TEST_STORE);
    expect(after.favorite === Math.max(before.favorite - 1, 0), `찜 수 ${before.favorite} → ${after.favorite}`);
  });
  await check("API-37", "상세를 보면 최근 본 가게에 기록 · 개별 삭제", async () => {
    await user.get(`/api/stores/${TEST_STORE}`);
    const list = await user.get(`/api/recent-views?area=${AREA}`);
    expect(list.json.items[0]?.id === TEST_STORE, `맨 앞 ${list.json.items[0]?.name}`);
    const del = await user.req("DELETE", `/api/recent-views/${TEST_STORE}`);
    const again = await user.get(`/api/recent-views?area=${AREA}`);
    expect(del.status === 200 && !again.json.items.some((s: any) => s.id === TEST_STORE), "삭제 안 됨");
  });
  await check("API-38", "동 이름 검색 · 좌표로 동 찾기", async () => {
    const q = await guest.get(`/api/regions?q=${encodeURIComponent("범어")}`);
    expect(q.json.items.some((a: any) => a.name.includes("범어1동")), "범어1동 없음");
    const near = await guest.get("/api/regions/near?lat=35.8597&lng=128.6285");
    expect(near.status === 200 && String(near.json.name).includes("범어"), `${near.json.name}`);
    return `좌표 → ${near.json.name}`;
  });
  await check("API-39", "최근 위치: 넣기 · 같은 지역은 맨 앞 하나 · 개별 · 전체 삭제", async () => {
    const before = await user.get("/api/recent-locations");
    const keep = before.json.items; // 원래 기록 (끝나고 되돌리기)
    await user.req("POST", "/api/recent-locations", { adongCd: AREA });
    await user.req("POST", "/api/recent-locations", { adongCd: DEFAULT_AREA });
    await user.req("POST", "/api/recent-locations", { adongCd: AREA });
    const list = await user.get("/api/recent-locations");
    const codes = list.json.items.map((x: any) => x.code);
    expect(codes[0] === AREA && codes.filter((c: string) => c === AREA).length === 1, `순서 ${codes.slice(0, 3)}`);
    const bad = await user.req("POST", "/api/recent-locations", { adongCd: "12" });
    expect(bad.status === 400 || bad.status === 404, `잘못된 코드 ${bad.status}`);
    await user.req("DELETE", `/api/recent-locations/${list.json.items[0].id}`);
    await user.req("DELETE", "/api/recent-locations");
    const empty = await user.get("/api/recent-locations");
    expect(empty.json.items.length === 0, "전체 삭제");
    for (const item of [...keep].reverse()) await user.req("POST", "/api/recent-locations", { adongCd: item.code });
  });

  console.log("\n⑦ 마이페이지 · 최근 검색어");
  await check("API-40", "최근 검색어: 회원 검색 기록 · 개별 · 전체 삭제", async () => {
    await user.get(`/api/stores?area=${AREA}&q=${encodeURIComponent("양꼬치")}`);
    const r = await user.get("/api/search/recent");
    expect(r.json.items.some((x: any) => (x.keyword ?? x) === "양꼬치"), "최근 검색어에 없음");
    const del = await user.req("DELETE", `/api/search/recent/${encodeURIComponent("양꼬치")}`);
    const again = await user.get("/api/search/recent");
    expect(del.status === 200 && !again.json.items.some((x: any) => (x.keyword ?? x) === "양꼬치"), "개별 삭제");
    const all = await user.req("DELETE", "/api/search/recent");
    expect(all.status === 200, "전체 삭제");
    const [[still]] = await db.query<RowDataPacket[]>("SELECT COUNT(*) n FROM search_logs WHERE keyword = '양꼬치' AND id > ?", [logMax.m]);
    expect(Number(still.n) === 1, "인기 검색어 집계용 기록은 남아야 해요");
  });
  await check("API-41", "마이페이지 요약 (리뷰 · 찜 · 최근 본 가게 수)", async () => {
    const r = await user.get("/api/mypage");
    expect(r.status === 200 && typeof r.json.review_count === "number" && typeof r.json.favorite_count === "number", "모양");
    return `리뷰 ${r.json.review_count} · 찜 ${r.json.favorite_count} · 최근 ${r.json.recent_view_count}`;
  });
  await check("API-42", "닉네임 규칙 (1자 · 11자 · 특수문자 → 400, 올바른 값 → 저장)", async () => {
    for (const bad of ["가", "가나다라마바사아자차카", "보리!", "  "]) {
      const r = await user.req("PATCH", "/api/mypage/nickname", { nickname: bad });
      expect(r.status === 400, `"${bad}" → ${r.status}`);
    }
    const ok = await user.req("PATCH", "/api/mypage/nickname", { nickname: "시험닉네임1" });
    expect(ok.status === 200, `저장 ${ok.status}`);
    await user.req("PATCH", "/api/mypage/nickname", { nickname: orig.nickname });
  });
  await check("API-43", "기본 지역 바꾸기 (없는 지역 거절)", async () => {
    const bad = await user.req("PUT", "/api/mypage/area", { adongCd: "99999999" });
    const ok = await user.req("PUT", "/api/mypage/area", { adongCd: AREA });
    expect((bad.status === 400 || bad.status === 404) && ok.status === 200, `${bad.status} / ${ok.status}`);
    await db.query("UPDATE members SET default_adong_cd = ? WHERE id = ?", [orig.default_adong_cd, TEST_MEMBER]);
  });
  await check("API-44", "프로필 사진 바꾸기 · 지우기", async () => {
    const form = new FormData();
    form.append("photo", new Blob([new Uint8Array(await png("#27ae60"))], { type: "image/png" }), "p.png");
    const up = await user.req("PUT", "/api/mypage/photo", form);
    expect(up.status === 200 && up.json.photoId, `올리기 ${up.status}`);
    const del = await user.req("DELETE", "/api/mypage/photo");
    expect(del.status === 200, `지우기 ${del.status}`);
    const [left] = await db.query<RowDataPacket[]>("SELECT id FROM photos WHERE id = ?", [up.json.photoId]);
    expect(left.length === 0, "사진이 남아 있어요");
  });
  await check("API-45", "로그아웃 → 내 정보 null · 마이페이지 401", async () => {
    const temp = new Client();
    await temp.get(`/api/dev/login/${TEST_MEMBER}`);
    await temp.req("POST", "/api/auth/logout");
    const me = await temp.get("/api/auth/me");
    const my = await temp.get("/api/mypage");
    expect(me.json.member === null && my.status === 401, `${JSON.stringify(me.json)} / ${my.status}`);
  });
  await check("API-46", "회원 탈퇴: 리뷰 · 찜 · 사진 삭제, 가게 숫자 줄이기, 로그아웃", async () => {
    await db.query("DELETE FROM members WHERE social_type = 'google' AND social_id = 'dev-test-withdraw'");
    const [ins]: any = await db.query(
      "INSERT INTO members (social_type, social_id, nickname) VALUES ('google', 'dev-test-withdraw', '탈퇴시험')"
    );
    const temp = new Client();
    await temp.get(`/api/dev/login/${ins.insertId}`);
    const before = await statsOf(TEST_STORE);
    await temp.req("PUT", `/api/favorites/${TEST_STORE}`);
    const rv = await temp.req("POST", `/api/stores/${TEST_STORE}/reviews`, await photoForm({ rating: "3", content: "탈퇴 시험" }, 1));
    const [[ph]] = await db.query<RowDataPacket[]>("SELECT photo_id FROM review_photos WHERE review_id = ?", [rv.json.id]);
    const del = await temp.req("DELETE", "/api/mypage");
    expect(del.status === 200, `탈퇴 ${del.status}`);
    const after = await statsOf(TEST_STORE);
    expect(after.review === before.review && after.favorite === before.favorite, "가게 숫자가 돌아오지 않았어요");
    const [m] = await db.query<RowDataPacket[]>("SELECT id FROM members WHERE id = ?", [ins.insertId]);
    const [r] = await db.query<RowDataPacket[]>("SELECT id FROM reviews WHERE member_id = ?", [ins.insertId]);
    const [p] = await db.query<RowDataPacket[]>("SELECT id FROM photos WHERE id = ?", [ph.photo_id]);
    expect(m.length === 0 && r.length === 0 && p.length === 0, "남은 데이터가 있어요");
    const me = await temp.get("/api/auth/me");
    expect(me.json.member === null, "로그아웃 안 됨");
  });
}

let logStart = 0;
async function cleanup() {
  if (logStart) await db.query("DELETE FROM search_logs WHERE id > ?", [logStart]); // 시험 검색 기록
  // 혹시 중간에 멈췄을 때 남은 시험 데이터 정리
  await db.query("DELETE FROM reviews WHERE member_id = ? AND content LIKE 'API 시험 리뷰%'", [TEST_MEMBER]);
  await db.query("DELETE FROM favorites WHERE member_id = ? AND store_id = ?", [TEST_MEMBER, TEST_STORE]);
  await db.query("DELETE FROM recent_views WHERE member_id = ? AND store_id = ?", [TEST_MEMBER, TEST_STORE]);
  await db.query("DELETE FROM members WHERE social_type = 'google' AND social_id = 'dev-test-withdraw'");
  await db.query(
    `UPDATE store_stats s SET review_count = (SELECT COUNT(*) FROM reviews r WHERE r.store_id = s.store_id),
            favorite_count = (SELECT COUNT(*) FROM favorites f WHERE f.store_id = s.store_id)
      WHERE s.store_id = ?`,
    [TEST_STORE]
  );
}

main()
  .catch((err) => console.error("테스트를 끝까지 하지 못했어요:", err))
  .finally(async () => {
    await cleanup().catch((err) => console.error("정리 실패:", err));
    const passed = results.filter((r) => r.ok).length;
    console.log(`\n결과: ${passed} / ${results.length} 통과 (${results.length ? Math.round((passed / results.length) * 100) : 0}%)`);
    if (process.argv.includes("--json")) console.log(JSON.stringify(results));
    process.exit(results.every((r) => r.ok) ? 0 : 1);
  });
