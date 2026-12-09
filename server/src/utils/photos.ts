import multer from "multer";
import sharp from "sharp";
import type { ResultSetHeader } from "mysql2";
import { db } from "../db";

// 사진 저장 방식: DB 조각 저장 (Furever 방식)
//   사진 1장 = photos 1줄 + photo_chunks 여러 줄(256KB씩)
const CHUNK_SIZE = 256 * 1024;

// 화면에서 보낸 사진 받기 (서버 폴더에 저장하지 않고 메모리에서 바로 처리)
//   한 장 최대 10MB, 사진 파일만
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith("image/")),
});

// 사진 1장을 줄여서 DB에 조각으로 저장하고, 사진 번호를 돌려줘요
//   긴 변 1280px · JPEG 압축 (기술 설계 기준), 휴대폰 사진의 회전 정보도 반영
export async function savePhoto(original: Buffer): Promise<number> {
  const data = await sharp(original)
    .rotate()
    .flatten({ background: "#ffffff" }) // 투명한 PNG는 흰 배경으로
    .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();

  const conn = await db.getConnection(); // 조각 저장 중에 실패하면 전부 되돌려요
  try {
    await conn.beginTransaction();
    const [result] = await conn.query<ResultSetHeader>(
      "INSERT INTO photos (mime_type, byte_size) VALUES (?, ?)",
      ["image/jpeg", data.length]
    );
    const photoId = result.insertId;
    for (let seq = 0; seq * CHUNK_SIZE < data.length; seq++) {
      await conn.query("INSERT INTO photo_chunks (photo_id, seq, data) VALUES (?, ?, ?)", [
        photoId,
        seq,
        data.subarray(seq * CHUNK_SIZE, (seq + 1) * CHUNK_SIZE),
      ]);
    }
    await conn.commit();
    return photoId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}