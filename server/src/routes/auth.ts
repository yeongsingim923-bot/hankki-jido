import { Router } from "express";
import crypto from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../db";
import { kakaoLoginUrl, readKakaoProfile, toNickname, type KakaoProfile } from "../utils/kakao";
import { savePhoto } from "../utils/photos";

export const authRouter = Router();

// ① 지금 로그인한 회원: GET /api/auth/me
//   로그인 안 했으면 { member: null } (헤더에서 로그인 전 / 후를 나눌 때 써요)
authRouter.get("/me", async (req, res) => {
  const memberId = req.session.memberId;
  if (!memberId) {
    res.json({ member: null });
    return;
  }

  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT id, nickname, email, social_type, profile_photo_id FROM members WHERE id = ?`,
    [memberId]
  );
  if (!rows[0]) {
    // 회원이 지워졌으면 세션도 정리해요
    req.session.destroy(() => res.json({ member: null }));
    return;
  }
  res.json({ member: rows[0] });
});

// ② 로그아웃: POST /api/auth/logout
authRouter.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("hankki.sid");
    res.json({ ok: true });
  });
});

// ③ 카카오 로그인 시작: GET /api/auth/kakao?next=/store/MA0101...
//   화면에서 이 주소로 이동하면(링크) 카카오 로그인 화면으로 보내요
//   next: 로그인한 뒤 돌아갈 화면 (우리 사이트 안의 주소만)
authRouter.get("/kakao", (req, res) => {
  const state = crypto.randomBytes(16).toString("hex");
  req.session.kakaoState = state;
  req.session.loginNext = safeNext(req.query.next);
  req.session.save((err) => {
    if (err) {
      res.redirect("/login?error=kakao");
      return;
    }
    try {
      res.redirect(kakaoLoginUrl(state));
    } catch (e) {
      console.error(e);
      res.redirect("/login?error=kakao");
    }
  });
});

// ④ 카카오가 돌려보내는 주소: GET /api/auth/kakao/callback?code=...&state=...
//   처음 로그인하면 회원가입(카카오 닉네임 · 프로필 사진 복사), 아니면 로그인
//   끝나면 로그인 전에 보던 화면으로, 실패하면 /login?error=kakao
authRouter.get("/kakao/callback", async (req, res) => {
  const next = req.session.loginNext ?? "/";
  const expected = req.session.kakaoState;
  delete req.session.kakaoState;
  delete req.session.loginNext;

  // 카카오 화면에서 "취소"를 누르면 error=access_denied로 와요 → 보던 화면으로
  if (req.query.error) {
    res.redirect(next);
    return;
  }
  const code = typeof req.query.code === "string" ? req.query.code : "";
  if (!code || !expected || req.query.state !== expected) {
    res.redirect("/login?error=kakao");
    return;
  }

  let memberId: number;
  let joined = false;
  try {
    const profile = await readKakaoProfile(code);
    ({ id: memberId, created: joined } = await findOrCreateMember(profile));
  } catch (err) {
    console.error(err);
    res.redirect("/login?error=kakao");
    return;
  }

  // 로그인할 때마다 세션을 새로 만들어요 (예전 세션을 이어 쓰지 않게)
  req.session.regenerate((err) => {
    if (err) {
      res.redirect("/login?error=kakao");
      return;
    }
    req.session.memberId = memberId;
    // 처음 가입이면 주소 끝에 #welcome → 화면에서 "가입이 완료됐어요" 팝업 (서버에는 안 보내지는 부분이라 주소가 그대로예요)
    req.session.save(() => res.redirect(joined ? `${next}#welcome` : next));
  });
});

// 돌아갈 주소는 "/"로 시작하는 우리 사이트 주소만 (다른 사이트로 빼돌리지 못하게)
function safeNext(value: unknown): string {
  const next = typeof value === "string" ? value : "";
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  if (next.startsWith("/login") || next.startsWith("/api/")) return "/";
  return next;
}

// 카카오 회원번호로 우리 회원 찾기 · 없으면 만들기 (첫 로그인 = 회원가입)
async function findOrCreateMember(profile: KakaoProfile): Promise<{ id: number; created: boolean }> {
  const [found] = await db.query<RowDataPacket[]>(
    "SELECT id, email FROM members WHERE social_type = 'kakao' AND social_id = ?",
    [profile.id]
  );
  if (found[0]) {
    // 예전에 이메일을 못 받았는데 이번에 받았으면 채워 둬요
    if (!found[0].email && profile.email) {
      await db.query("UPDATE members SET email = ? WHERE id = ?", [profile.email, found[0].id]);
    }
    return { id: found[0].id, created: false };
  }

  const photoId = await copyProfilePhoto(profile.profileImage);
  try {
    const [result] = await db.query<ResultSetHeader>(
      `INSERT INTO members (social_type, social_id, nickname, email, profile_photo_id)
       VALUES ('kakao', ?, ?, ?, ?)`,
      [profile.id, toNickname(profile.nickname), profile.email, photoId]
    );
    return { id: result.insertId, created: true };
  } catch (err) {
    // 같은 사람이 동시에 두 번 로그인해서 이미 만들어졌으면 그 회원으로
    if (photoId) await db.query("DELETE FROM photos WHERE id = ?", [photoId]);
    if ((err as { code?: string }).code === "ER_DUP_ENTRY") {
      const [again] = await db.query<RowDataPacket[]>(
        "SELECT id FROM members WHERE social_type = 'kakao' AND social_id = ?",
        [profile.id]
      );
      if (again[0]) return { id: again[0].id, created: false };
    }
    throw err;
  }
}

// 카카오 프로필 사진을 받아서 우리 사진으로 저장 (실패하면 기본 이미지로, 가입은 계속)
async function copyProfilePhoto(url: string | null): Promise<number | null> {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!/(^|\.)kakaocdn\.net$/.test(parsed.hostname)) return null; // 카카오 사진 서버만
    parsed.protocol = "https:";
    const res = await fetch(parsed, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return await savePhoto(Buffer.from(await res.arrayBuffer()));
  } catch (err) {
    console.error("카카오 프로필 사진 저장 실패", err);
    return null;
  }
}
