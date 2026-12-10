import type { Request, Response, NextFunction } from "express";

// 관리자 API 앞에 붙여요 (관리자 로그인을 안 했으면 401)
export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.session.isAdmin) {
    res.status(401).json({ message: "관리자 로그인이 필요해요" });
    return;
  }
  next();
}