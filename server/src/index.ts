import express from "express";
import cors from "cors";
import multer from "multer";
import { db } from "./db";
import { storesRouter } from "./routes/stores";
import { adminRouter } from "./routes/admin";
import { adminAuthRouter } from "./routes/adminAuth";
import { searchRouter } from "./routes/search";
import { authRouter } from "./routes/auth";
import { devRouter } from "./routes/dev";
import { favoritesRouter } from "./routes/favorites";
import { recentViewsRouter } from "./routes/recentViews";
import { recentLocationsRouter } from "./routes/recentLocations";
import { regionsRouter } from "./routes/regions";
import { reviewsRouter } from "./routes/reviews";
import { startWeeklyJob } from "./jobs/weekly";
import { mypageRouter } from "./routes/mypage";
import { photosRouter } from "./routes/photos";
import { sessionMiddleware } from "./session";

const app = express();           // 1. 서버 본체
app.use(cors());                 // 2. 다른 주소 요청 허용
app.use(express.json());         //    JSON 읽기
app.use(sessionMiddleware);      //    로그인 상태(세션) 읽기

app.get("/api/health", async (_req, res) => {   // 3. 연결 확인용 주소
  await db.query("SELECT 1");                   //    DB에 간단히 말 걸어보기
  res.json({ ok: true });
});

app.use("/api/stores", storesRouter);
app.use("/api/admin/auth", adminAuthRouter); // 관리자 로그인 (관리자 보호보다 먼저)
app.use("/api/admin", adminRouter);
app.use("/api/search", searchRouter);
app.use("/api/auth", authRouter);
app.use("/api/favorites", favoritesRouter);
app.use("/api/recent-views", recentViewsRouter);
app.use("/api/recent-locations", recentLocationsRouter);
app.use("/api/regions", regionsRouter);
app.use("/api/mypage", mypageRouter);
app.use("/api/photos", photosRouter);
app.use("/api", reviewsRouter);
// 개발용 임시 로그인: 배포 서버(NODE_ENV=production)에서는 켜지 않아요 (내 PC 개발 · scripts/apiTest.ts에서만)
if (process.env.NODE_ENV !== "production") app.use("/api/dev", devRouter);
// 사진 올리기 오류(너무 큼 · 너무 많음)를 서버 오류(500) 대신 알아보기 쉬운 문구로 (주소 연결들보다 아래에 두기)
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "사진은 한 장에 10MB까지 올릴 수 있어요" : "사진 개수를 확인해 주세요";
    res.status(400).json({ message });
    return;
  }
  next(err);
});

const PORT = Number(process.env.PORT ?? 3000);
app.listen(PORT, () => console.log(`서버 실행: http://localhost:${PORT}`));  // 4. 영업 시작
startWeeklyJob(); // 5. 주 1회 계산 예약 (매주 월요일 0시)