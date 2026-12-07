import type { Request, Response, NextFunction } from "express";

// 로그인한 회원만 쓸 수 있는 API 앞에 붙여요 (찜 · 리뷰 · 최근 본 가게 등)
export function requireLogin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.memberId) {
    res.status(401).json({ message: "로그인이 필요해요" });
    return;
  }
  next();
}