import express from "express";
import cors from "cors";
import { db } from "./db";
import { storesRouter } from "./routes/stores";
import { adminRouter } from "./routes/admin";
import { searchRouter } from "./routes/search";
import { authRouter } from "./routes/auth";
import { devRouter } from "./routes/dev";
import { favoritesRouter } from "./routes/favorites";
import { recentViewsRouter } from "./routes/recentViews";
import { recentLocationsRouter } from "./routes/recentLocations";
import { reviewsRouter } from "./routes/reviews";
import { startWeeklyJob } from "./jobs/weekly";
import { mypageRouter } from "./routes/mypage";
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
app.use("/api/admin", adminRouter);
app.use("/api/search", searchRouter);
app.use("/api/auth", authRouter);
app.use("/api/favorites", favoritesRouter);
app.use("/api/recent-views", recentViewsRouter);
app.use("/api/recent-locations", recentLocationsRouter);
app.use("/api/mypage", mypageRouter);
app.use("/api", reviewsRouter);
app.use("/api/dev", devRouter);  // 개발용 임시 로그인 (배포 전에 지우기)

const PORT = Number(process.env.PORT ?? 3000);
app.listen(PORT, () => console.log(`서버 실행: http://localhost:${PORT}`));  // 4. 영업 시작
startWeeklyJob(); // 5. 주 1회 계산 예약 (매주 월요일 0시)