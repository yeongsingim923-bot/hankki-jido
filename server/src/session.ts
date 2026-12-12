import session from "express-session";
import MySQLStoreFactory from "express-mysql-session";
import "dotenv/config";

// 세션에 넣어 두는 값: 로그인한 회원 번호
declare module "express-session" {
  interface SessionData {
    memberId: number;
    isAdmin: boolean;
    kakaoState: string; // 카카오 로그인 중에만: 1회용 확인 값
    loginNext: string;  // 카카오 로그인 중에만: 로그인 뒤 돌아갈 화면 주소
  }
}

// 세션을 DB에 저장해요 → 서버를 다시 켜도 로그인이 유지돼요
// (처음 실행할 때 sessions 표를 자동으로 만들어요)
const MySQLStore = MySQLStoreFactory(session);
const store = new MySQLStore({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

if (!process.env.SESSION_SECRET) {
  throw new Error(".env에 SESSION_SECRET을 넣어 주세요");
}

export const sessionMiddleware = session({
  name: "hankki.sid", // 쿠키 이름 (임시 이름): 다른 프로젝트와 로그인이 섞이지 않게 따로 지정
  secret: process.env.SESSION_SECRET,
  store,
  resave: false,
  saveUninitialized: false, // 로그인하기 전에는 쿠키를 만들지 않아요
  cookie: {
    httpOnly: true, // 화면의 JS에서 쿠키를 읽을 수 없게
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 24 * 30, // 30일 (임시)
  },
});
