import { Router } from "express";
import { scryptSync, timingSafeEqual } from "crypto";

// 관리자 로그인 (관리자 계정은 .env의 ADMIN_ID · ADMIN_PASSWORD_HASH 하나)
//   index.ts에서 /api/admin 보다 위에 연결해요 → 로그인 주소는 관리자 보호(requireAdmin)를 안 거쳐요
export const adminAuthRouter = Router();

// 아이디 · 비밀번호가 .env 값과 맞는지
function checkAdmin(id: string, password: string) {
  const adminId = process.env.ADMIN_ID;
  const saved = process.env.ADMIN_PASSWORD_HASH; // "salt:hash" (scripts/hashPassword.ts로 만든 값)
  if (!adminId || !saved || id !== adminId) return false;
  const [salt, hash] = saved.split(":");
  if (!salt || !hash) return false;
  const input = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return input.length === expected.length && timingSafeEqual(input, expected);
}

// ① 관리자 로그인: POST /api/admin/auth/login   { id, password }
adminAuthRouter.post("/login", (req, res) => {
  const id = String(req.body?.id ?? "");
  const password = String(req.body?.password ?? "");
  if (!checkAdmin(id, password)) {
    res.status(401).json({ message: "아이디 또는 비밀번호가 맞지 않아요" });
    return;
  }
  // 로그인할 때마다 세션을 새로 만들어요 (회원 로그인 상태는 풀려요)
  req.session.regenerate((err) => {
    if (err) {
      res.status(500).json({ message: "로그인하지 못했어요" });
      return;
    }
    req.session.isAdmin = true;
    res.json({ ok: true });
  });
});

// ② 관리자 로그아웃: POST /api/admin/auth/logout
adminAuthRouter.post("/logout", (req, res) => {
  delete req.session.isAdmin;
  res.json({ ok: true });
});

// ③ 관리자 로그인 상태: GET /api/admin/auth/me → { isAdmin: true/false }
adminAuthRouter.get("/me", (req, res) => {
  res.json({ isAdmin: Boolean(req.session.isAdmin) });
});