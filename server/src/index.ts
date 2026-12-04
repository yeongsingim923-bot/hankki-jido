import express from "express"; 
import cors from "cors";
import { db } from "./db";
import { storesRouter } from "./routes/stores";  

const app = express();           // 1. 서버 본체
app.use(cors());                 // 2. 다른 주소 요청 허용
app.use(express.json());         //    JSON 읽기

app.get("/api/health", async (_req, res) => {   // 3. 연결 확인용 주소
  await db.query("SELECT 1");                   //    DB에 간단히 말 걸어보기
  res.json({ ok: true });
});

app.use("/api/stores", storesRouter);

import { adminRouter } from "./routes/admin";
app.use("/api/admin", adminRouter);

const PORT = Number(process.env.PORT ?? 3000);
app.listen(PORT, () => console.log(`서버 실행: http://localhost:${PORT}`));  // 4. 영업 시작