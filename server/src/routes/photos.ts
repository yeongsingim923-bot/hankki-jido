import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { db } from "../db";

export const photosRouter = Router();

// 사진 보기: GET /api/photos/1  → <img src="/api/photos/1"> 로 바로 쓸 수 있어요
//   DB의 조각을 순서대로 이어 붙여서 사진으로 보내요
photosRouter.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  const [photos] = await db.query<RowDataPacket[]>("SELECT mime_type FROM photos WHERE id = ?", [id]);
  if (!photos[0]) {
    res.status(404).json({ message: "사진을 찾을 수 없어요" });
    return;
  }

  const [chunks] = await db.query<RowDataPacket[]>(
    "SELECT data FROM photo_chunks WHERE photo_id = ? ORDER BY seq",
    [id]
  );
  res.set("Content-Type", photos[0].mime_type);
  res.set("Cache-Control", "public, max-age=31536000, immutable"); // 같은 번호의 사진은 바뀌지 않아서 브라우저가 오래 기억해도 돼요
  res.send(Buffer.concat(chunks.map((c) => c.data as Buffer)));
});