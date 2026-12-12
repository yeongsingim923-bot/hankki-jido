import "dotenv/config";

// 카카오 로그인 (REST API 방식)
//   ① 화면 → /api/auth/kakao → 카카오 로그인 화면
//   ② 카카오 → /api/auth/kakao/callback?code=... (리다이렉트 URI)
//   ③ 서버가 code로 토큰을 받고, 토큰으로 회원 정보(번호 · 닉네임 · 프로필 사진)를 받아요
//   키는 server/.env: KAKAO_REST_API_KEY · KAKAO_CLIENT_SECRET · KAKAO_REDIRECT_URI · KAKAO_ADMIN_KEY

export class KakaoError extends Error {}

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new KakaoError(`.env에 ${name}을 넣어 주세요`);
  return value;
};

// 카카오 로그인 화면 주소 (state: 다른 사이트가 우리 콜백을 흉내 내지 못하게 하는 1회용 값)
export function kakaoLoginUrl(state: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: env("KAKAO_REST_API_KEY"),
    redirect_uri: env("KAKAO_REDIRECT_URI"),
    state,
  });
  return `https://kauth.kakao.com/oauth/authorize?${params}`;
}

export type KakaoProfile = {
  id: string;
  nickname: string | null;
  email: string | null;
  profileImage: string | null; // 기본 이미지면 null
};

// code → 토큰 → 회원 정보
export async function readKakaoProfile(code: string): Promise<KakaoProfile> {
  const tokenRes = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: env("KAKAO_REST_API_KEY"),
      client_secret: env("KAKAO_CLIENT_SECRET"),
      redirect_uri: env("KAKAO_REDIRECT_URI"),
      code,
    }),
  });
  const token = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !token.access_token) {
    throw new KakaoError(`카카오 토큰 받기 실패: ${tokenRes.status} ${token.error_code ?? ""}`);
  }

  const meRes = await fetch("https://kapi.kakao.com/v2/user/me?secure_resource=true", { // 사진 주소를 https로 받기
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  const me = await meRes.json().catch(() => ({}));
  if (!meRes.ok || !me.id) throw new KakaoError(`카카오 회원 정보 받기 실패: ${meRes.status}`);

  const account = me.kakao_account ?? {};
  const profile = account.profile ?? {};
  return {
    id: String(me.id),
    nickname: profile.nickname ?? me.properties?.nickname ?? null,
    email: account.email && account.is_email_valid !== false ? account.email : null,
    profileImage: profile.is_default_image ? null : profile.profile_image_url ?? null,
  };
}

// 탈퇴할 때 카카오와 연결 끊기 (Admin 키 · 회원번호로, 토큰 없이)
export async function unlinkKakao(kakaoId: string): Promise<void> {
  const res = await fetch("https://kapi.kakao.com/v1/user/unlink", {
    method: "POST",
    headers: {
      Authorization: `KakaoAK ${env("KAKAO_ADMIN_KEY")}`,
      "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
    },
    body: new URLSearchParams({ target_id_type: "user_id", target_id: kakaoId }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new KakaoError(`카카오 연결 끊기 실패: ${res.status} ${data.code ?? ""}`);
  }
}

// 카카오 닉네임을 우리 규칙(한글 · 영문 · 숫자 2~10자)에 맞게 다듬어요
//   맞지 않는 글자는 빼고, 10자로 자르고, 2자보다 짧으면 "한끼" + 숫자 4개
export function toNickname(raw: string | null): string {
  const cleaned = (raw ?? "").replace(/[^가-힣a-zA-Z0-9]/g, "").slice(0, 10);
  if (cleaned.length >= 2) return cleaned;
  return `한끼${Math.floor(1000 + Math.random() * 9000)}`;
}
