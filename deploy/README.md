# 한끼지도 배포

화면은 **카페24**(웹 호스팅)에, API 서버는 **NAS**에 올려요. 카페24의 `proxy.php`가 `/api/...` 요청을 NAS 서버로 넘겨요.

```
브라우저 → 카페24 (화면 + proxy.php) ── /api ──▶ NAS (Express :4002) → MariaDB (NAS)
```

## 폴더

| 위치 | 내용 |
| --- | --- |
| `deploy/make.mjs` | 배포 파일 만들기 (화면 빌드 + 서버 빌드 + 아래 설정 파일 복사) |
| `deploy/cafe24/` | 카페24에 같이 올릴 것: `proxy.php` · `.htaccess` · `.user.ini` · `README.md`(올리는 순서) |
| `deploy/nas/` | NAS 서버에 같이 둘 것: `.env.example` · `README.md`(실행 순서) |

## 배포 파일 만들기 (개발 PC)

프로젝트 맨 바깥 폴더에서:

```sh
npm install                 # 처음 한 번 (화면 패키지)
npm install --prefix server # 처음 한 번 (서버 패키지)
node deploy/make.mjs        # → 프로젝트 옆 "배포용" 폴더 (다른 곳: node deploy/make.mjs 폴더경로)
```

만들어지는 것:

```
배포용
├ README.md        ← 이 문서
├ hankki-jido/      ← 카페24 웹 폴더(www) 안에 폴더째 (주소 https://도메인/hankki-jido/). 순서: hankki-jido/README.md
└ 2_NAS_서버/       ← NAS로 폴더째 보내기. 순서: 2_NAS_서버/README.md
```

## 순서

1. **NAS 서버 먼저**: `2_NAS_서버`를 NAS에 보내고 `2_NAS_서버/README.md` 순서대로 (.env 만들기 → 설치 → 켜기 → 계속 켜 두기 → 밖에서 닿게)
2. **카페24**: `hankki-jido/README.md` 순서대로 (proxy.php에 NAS 주소 → 올리기 → HTTPS)
3. **카카오 디벨로퍼스**: 배포 도메인 · 로그인 Redirect URI 등록 (사람이 직접)
4. **확인**: `hankki-jido/README.md` 5번

## 지킬 것

- 키 · 비밀번호는 NAS의 `.env`에만 있어요. Git · 카페24 · 채팅에 올리지 않아요 (`deploy/.gitignore`가 `.env`를 막아요).
- DB는 개발 PC와 NAS 서버가 같이 써요. 표를 지우는 일은 사람에게 먼저 물어봐요.
- 배포 전에 할 일(시연 데이터 지우기 등)은 노션 "B 작업 기준" → "배포 전에 꼭 할 것".
