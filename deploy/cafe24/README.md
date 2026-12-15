# 한끼지도 화면 (카페24) 올리기 안내

> 이 폴더를 받은 사람과 AI가 읽고 그대로 따라 하는 문서예요. 위에서부터 순서대로 해요.
> 원본은 GitHub 저장소 `deploy/cafe24/README.md`이고, `node deploy/make.mjs`가 이 폴더를 만들 때 같이 복사해요.
> **NAS 서버(`2_NAS_서버/README.md`)를 먼저 켜 두고** 이 문서를 시작해요.
> 사이트 주소: `https://도메인/hankki-jido/` (카페24 `www/hankki-jido/` 폴더)

## 이 폴더는 무엇인가요

- 한끼지도(맛집 지도 웹)의 **화면**이에요. React로 만든 빌드 결과라 PHP · Node 설치 없이 파일만 올리면 돼요.
- `/api/...` 요청만 `proxy.php`가 NAS 서버로 넘겨요.
  ```
  브라우저 → 카페24(이 폴더) ── /api/... ──▶ proxy.php ──▶ NAS 서버(:4002)
  ```

| 파일 | 내용 |
| --- | --- |
| `index.html` · `assets/` | 화면 (npm run build 결과). `assets/` 파일 이름의 글자는 빌드마다 바뀌어요 |
| `category/` · `icon/` · `logo/` · `detail/` · `store/` · `review/` · `favicon.png` | 그림 |
| `proxy.php` | `/api` 요청을 NAS 서버로 넘기고 답을 돌려줘요 (쿠키 · 카카오 로그인 이동 · 사진 포함) |
| `.htaccess` | `/api` → proxy.php, `/store/…` 같은 화면 주소로 바로 들어와도 열리게, 캐시, README 숨기기 |
| `.user.ini` | 사진 올리기를 그대로 넘기는 PHP 설정 (`enable_post_data_reading = Off`) · 올리기 크기 |
| `README.md` | 이 문서. 올려도 `.htaccess`가 인터넷에서 못 열게 막아요 |

## 꼭 지킬 것 (AI 포함)

- 이 폴더에는 키 · 비밀번호가 없어요. `.env` 같은 키 파일을 여기에 넣거나 올리지 않아요.
- `assets/`의 JS · CSS를 직접 고치지 않아요. 고칠 일은 개발 PC 저장소에서 고치고 다시 빌드해요.
- `proxy.php`에서 바꾸는 건 맨 위 `API_BASE` 한 줄뿐이에요.

## 1. NAS 주소 넣기

`proxy.php` 맨 위:

```php
const API_BASE = 'http://NAS주소를-넣어-주세요:4002';
```

→ NAS 서버에 밖에서 닿는 주소로 바꿔요 (끝에 `/` 없이). 예: `http://123.45.67.89:4002`, `http://mynas.example.com:4002`
- 먼저 NAS 밖(휴대폰 LTE 등)에서 `그주소/api/health`가 `{"ok":true}`인지 확인 (`2_NAS_서버/README.md` 6번).

## 2. 카페24에 올리기

- FTP(FileZilla 등)로 카페24 웹 폴더(`www`) 안에 **이 `hankki-jido` 폴더를 폴더째** 올려요 → `www/hankki-jido/index.html`이 되게.
- 사이트 주소는 `https://도메인/hankki-jido/` 예요. 이 폴더 이름(`/hankki-jido/`) 기준으로 빌드돼 있어서 **폴더 이름을 바꾸면 안 열려요**.
  - 맨 위(`www` 바로 안)에 올리려면 개발 PC에서 `DEPLOY_BASE=/ node deploy/make.mjs`로 다시 만들어요.
- 점으로 시작하는 `.htaccess` · `.user.ini`도 꼭 같이. FileZilla는 **서버 → 숨김 파일 강제 표시**를 켜요.
- 예전에 올린 파일이 있으면 `assets/`는 지우고 새로 올려요 (이름이 바뀌어서 옛 파일이 쌓여요).

## 3. HTTPS 켜기

1. 카페24 관리 화면에서 SSL 인증서(무료 SSL 등) 신청 · 적용
2. `.htaccess`의 아래 두 줄 앞 `#`을 지워서 http로 들어와도 https로 보내기
   ```
   # RewriteCond %{HTTPS} !=on
   # RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
   ```
- HTTPS가 있어야 휴대폰에서 "현재 위치"가 돼요.

## 4. 카카오 디벨로퍼스 (사람이 직접)

- 한끼지도 앱 → 카카오 로그인 → Redirect URI: `https://도메인/hankki-jido/api/auth/kakao/callback`
- 앱 → 플랫폼 → Web 사이트 도메인: `https://도메인`
- 지도 키를 쓰는 앱(지금은 furever 앱 JavaScript 키를 임시 사용)에도 같은 도메인 → 안 하면 길찾기 팝업 지도가 안 떠요
- NAS `.env`의 `KAKAO_REDIRECT_URI`도 같은 주소인지 확인

## 5. 올린 뒤 확인 (순서대로)

```sh
curl -s https://도메인/hankki-jido/api/health                                   # {"ok":true}  ← proxy.php → NAS 연결
curl -s -o /dev/null -w "%{http_code}\n" https://도메인/hankki-jido/store/아무거나  # 200 (.htaccess 화면 주소)
curl -s -o /dev/null -w "%{http_code}\n" https://도메인/hankki-jido/README.md       # 403 (문서 숨김)
curl -s -o /dev/null -w "%{http_code}\n" https://도메인/hankki-jido/api/dev/login/1 # 404 (개발용 로그인 꺼짐)
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" https://도메인/hankki-jido/api/auth/kakao   # 302 https://kauth.kakao.com/...
```

브라우저에서 (사람이):
- [ ] 메인 · 목록 · 가게 상세가 나오고, 상세에서 새로고침해도 나옴
- [ ] 카카오 로그인 → 보던 화면으로 돌아옴 → 새로고침해도 로그인 유지
- [ ] 찜하기 · 리뷰 쓰기
- [ ] **리뷰에 사진 2장 이상** → 전부 저장되는지 (`.user.ini`가 적용됐는지 보는 항목)
- [ ] 마이페이지 프로필 사진 바꾸기
- [ ] 휴대폰: 위치 권한 팝업 → 내 동네 TOP 8
- [ ] 길찾기 팝업 지도
- [ ] 크롬 시크릿 창에서 Lighthouse (모바일) · 휴대폰 사파리

## 6. 문제가 생기면

| 증상 | 원인 · 할 일 |
| --- | --- |
| `/api/health`가 502 "서버에 연결하지 못했어요" | `API_BASE` 주소 · 포트, NAS 서버가 켜져 있는지, 포트 포워딩 · 방화벽. 카페24에서 외부 4002번 접속이 막혔으면 NAS 쪽 포트를 80/443/8080 등으로 바꿔 보기 |
| `/api/health`가 404 또는 화면 HTML이 나옴 | `.htaccess`가 안 올라갔거나 적용 안 됨 (숨김 파일), `proxy.php`가 `www/hankki-jido/` 안에 있는지 |
| 상세에서 새로고침하면 404 | `.htaccess` 누락 |
| 화면이 하얗게 나오고 그림 · 글씨가 없음 | 폴더 이름이 `hankki-jido`가 아니거나 `www` 바로 안이 아님 (빌드한 폴더 이름과 같아야 해요) |
| 로그인했는데 새로고침하면 풀림 | 쿠키가 안 넘어옴: proxy.php의 Set-Cookie 전달 확인, http/https 섞어 쓰는지 |
| 카카오 로그인 후 오류 · "redirect_uri mismatch" | 카카오 Redirect URI와 NAS `.env`의 `KAKAO_REDIRECT_URI`가 같은지 |
| 리뷰 사진이 여러 장 중 1장만 저장 | 카페24가 `.user.ini`를 안 받아 줌 → 카페24 PHP 설정에서 `enable_post_data_reading` 확인, 안 되면 개발자에게 알리기 (화면 · 서버 쪽 수정 필요) |
| 사진 올리면 "너무 커요" · 413 | `.user.ini`의 `post_max_size` · `upload_max_filesize`, 카페24 상품의 업로드 한도 |
| 지도가 안 뜸 | 카카오 지도 키 앱에 도메인 등록 |
| 화면이 옛날 모양 | 브라우저 캐시: 강력 새로고침(Ctrl+Shift+R). `index.html`은 캐시 안 하게 돼 있어요 |

- PHP 7.1 이상 · curl 확장이 필요해요 (카페24 기본). `proxy.php` 오류는 카페24 PHP 오류 기록(error_log)에 `hankki proxy:`로 남아요.

## 7. 업데이트할 때

1. 개발 PC 저장소에서 `node deploy/make.mjs` → 새 `hankki-jido` 폴더 (예전 `proxy.php`의 NAS 주소는 자동으로 이어 써요)
2. 카페24 `www/hankki-jido/`의 `index.html` · `assets/`를 새 것으로 바꿔요 (`assets/`는 지우고 새로). 그림 폴더는 바뀐 것만.
3. `.htaccess`를 HTTPS 줄 `#` 지운 채로 쓰고 있으면, 새 `.htaccess`로 덮어쓸 때 다시 지워요.
