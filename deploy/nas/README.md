# 한끼지도 서버 (NAS) 실행 안내

> 이 폴더를 받은 사람과 AI가 읽고 그대로 따라 하는 문서예요. 위에서부터 순서대로 해요.
> 원본은 GitHub 저장소 `deploy/nas/README.md`이고, `node deploy/make.mjs`가 이 폴더를 만들 때 같이 복사해요.

## 이 폴더는 무엇인가요

- 한끼지도(맛집 지도 웹)의 **API 서버**예요. Node.js + Express, 4002번 포트.
- 화면은 카페24에 따로 올라가 있고, 카페24의 `proxy.php`가 `/api/...` 요청을 이 서버로 넘겨요.
  ```
  브라우저 → 카페24(화면 + proxy.php) → 이 서버(NAS:4002) → MariaDB(NAS)
  ```
- 가게 정보는 공공데이터 상권정보 API에서 받아 오고, DB에는 우리 데이터(회원 · 리뷰 · 찜 · 사진 등)만 있어요.

| 파일 | 내용 |
| --- | --- |
| `dist/` | 서버 코드 (TypeScript를 JS로 바꾼 것). 시작 파일 `dist/index.js` |
| `data/regions.json` | 전국 행정동 목록 (동 이름 검색 · 현재 위치 → 동) |
| `package.json` · `package-lock.json` | 설치할 패키지 목록 |
| `sql/` | DB 표 만들기 · 바꾸기 기록. **DB는 이미 만들어져 있어서 다시 실행하지 않아요** |
| `.env.example` | 설정 이름 견본 (값 없음) |
| `.env` | 실제 설정 (이 폴더에서 직접 만들어요. 처음 받았을 때는 없어요) |

## 꼭 지킬 것 (AI 포함)

- `.env`의 값(비밀번호 · 키)을 화면 · 채팅 · 로그에 출력하지 않아요. 값이 맞는지는 "비어 있는지"만 확인해요.
- `.env`를 Git이나 카페24에 올리지 않아요.
- DB는 개발 PC와 **같은 DB**예요. 표를 지우거나(DROP · DELETE · TRUNCATE) `sql/` 파일을 다시 실행하지 않아요. 필요하면 먼저 사람에게 물어봐요.
- 이 폴더의 `dist/`를 직접 고치지 않아요. 코드를 고칠 일은 개발 PC의 저장소에서 고치고 `node deploy/make.mjs`로 다시 만들어요.

## 1. 준비 확인

```sh
node -v     # v20.9 이상이어야 해요 (사진 처리 sharp가 요구). 개발 PC는 v26
npm -v
```

- Node가 없거나 낮으면: 시놀로지는 패키지 센터의 Node.js, 그 외에는 nvm 등으로 20 이상 설치.

## 2. 설정 파일 만들기

```sh
cp .env.example .env
```

`.env`를 열어 값을 채워요. 값은 개발 PC의 `server/.env`와 같고(사람에게 받기), 다음 줄만 배포용으로 바꿔요.

| 이름 | 배포용 값 |
| --- | --- |
| `NODE_ENV` | `production` (꼭. 개발용 임시 로그인 `/api/dev`가 꺼져요) |
| `PORT` | `4002` (proxy.php의 주소와 같게) |
| `DB_HOST` | 이 서버가 DB와 같은 NAS에 있으면 보통 `localhost` 또는 `127.0.0.1` |
| `KAKAO_REDIRECT_URI` | `https://카페24도메인/hankki-jido/api/auth/kakao/callback` (카페24 주소가 정해지기 전에는 **비워 둬도 서버는 열려요** · 아래 참고) |
| `SESSION_SECRET` | 긴 임의 문자열 (개발 PC와 달라도 돼요) |

빈 칸이 없는지만 확인 (값은 출력하지 않기):

```sh
grep -E '^[A-Z_]+=$' .env || echo "빈 칸 없음"
```

> **카카오 로그인 · 관리자 설정 없이도 서버는 열려요.** `KAKAO_REDIRECT_URI` · `ADMIN_ID` · `ADMIN_PASSWORD_HASH`가 비어 있어도 서버는 켜지고, 가게 목록 · 검색 · 상세는 돼요.
> 안 되는 건 **카카오 로그인 버튼**(누르면 로그인 화면으로 돌아오고 기록에 `.env에 KAKAO_REDIRECT_URI을 넣어 주세요`)과 **관리자 로그인**뿐이에요.
> 그래서 순서는 NAS 서버 켜기 → 카페24 올리기 → 카페24 주소가 정해지면 `KAKAO_REDIRECT_URI`를 넣고 `pm2 restart hankki-jido` → 카카오 디벨로퍼스에 같은 주소 등록.
> 위 빈 칸 확인에서 이 세 줄이 나오는 건 괜찮아요. 서버가 꼭 필요로 하는 건 `SESSION_SECRET`과 DB · 상권정보 키예요.

## 3. 설치

```sh
npm ci --omit=dev
```

- `node_modules`는 복사해 오지 말고 여기서 설치해요. 사진 처리 패키지(sharp)가 NAS의 운영체제 · CPU에 맞는 파일로 설치돼야 해요.
- sharp 설치가 실패하면: `npm install --omit=dev --include=optional sharp` 다시 시도. CPU가 ARM이면 Node 버전이 20 이상인지 다시 확인.

## 4. 한 번 켜 보기

```sh
NODE_ENV=production node dist/index.js
```

`서버 실행: http://localhost:4002`이 나오면 성공. 다른 터미널에서:

```sh
curl -s localhost:4002/api/health                      # {"ok":true}
curl -s -o /dev/null -w "%{http_code}\n" localhost:4002/api/dev/login/1   # 404 (개발용 로그인 꺼짐)
curl -s "localhost:4002/api/regions?q=%EC%83%81%EB%8C%80%EB%8F%99" | head -c 200   # 상대동 목록
curl -s "localhost:4002/api/stores?area=47111525&sort=rank" | head -c 200        # 포항 상대동 가게
```

확인했으면 Ctrl+C로 끄고 5번으로.

| 증상 | 확인할 것 |
| --- | --- |
| `.env에 SESSION_SECRET을 넣어 주세요` | `.env`가 이 폴더에 있는지, 이 폴더에서 실행했는지 (`.env`는 지금 폴더에서 읽어요) |
| DB 연결 오류 (ECONNREFUSED · Access denied) | `DB_HOST` · `DB_PORT` · 계정. NAS 안에서는 `localhost`, MariaDB가 그 계정의 접속을 허용하는지 |
| `/api/stores`가 502 | 상권정보 API 키(`DATA_GO_KR_KEY`), NAS에서 인터넷이 되는지 |
| 카카오 로그인만 안 되고 기록에 `.env에 KAKAO_REDIRECT_URI을 넣어 주세요` | 정상이에요 (서버 고장 아님). 카페24 주소가 정해지면 넣고 다시 켜요 |
| 포트 사용 중 (EADDRINUSE) | 이미 켜진 서버가 있는지 (`pm2 list`), 다른 프로그램이 4002번을 쓰는지 |

## 5. 계속 켜 두기 (꺼져도 다시 켜지게)

예전 프로젝트(Furever · Goin)를 NAS에서 켜 둔 방법이 있으면 그 방법을 그대로 써요. 없으면 pm2:

```sh
npm install -g pm2
NODE_ENV=production pm2 start dist/index.js --name hankki-jido
pm2 save
pm2 startup          # NAS를 껐다 켜도 다시 켜지게 (나오는 명령을 그대로 실행)
pm2 logs hankki-jido # 기록 보기
```

- 시놀로지에서 `pm2 startup`이 안 되면: 제어판 → 작업 스케줄러 → 부팅 시 트리거된 작업 → `cd 이폴더 && NODE_ENV=production pm2 resurrect`.

## 6. 카페24에서 닿게 하기

- 카페24 서버가 이 NAS의 4002번에 접속할 수 있어야 해요: 공유기 포트 포워딩(외부 포트 → NAS 4002), NAS 방화벽에서 4002번 허용.
- 확인: NAS 밖(휴대폰 LTE 등)에서 `http://NAS공인주소:4002/api/health` → `{"ok":true}`
- 이 주소를 카페24 `proxy.php` 맨 위 `API_BASE`에 넣어요 (`hankki-jido/README.md`).

## 7. 업데이트할 때

1. 개발 PC 저장소에서 `node deploy/make.mjs` → 새 `2_NAS_서버` 생성
2. 이 폴더의 `dist/` · `data/` · `package.json` · `package-lock.json`만 새 것으로 바꿔요 (`.env` · `node_modules`는 그대로)
3. `package-lock.json`이 바뀌었으면 `npm ci --omit=dev`
4. `pm2 restart hankki-jido` → 4번의 curl 확인

## 알아 둘 것

- 주 1회 계산(평균 별점 · 랭킹)이 매주 월요일 0시(한국 시간)에 돌아요. 서버를 켤 때 7일 넘게 안 했으면 바로 한 번 계산해요.
- 개발 PC의 서버도 같은 DB를 쓰니, 둘 다 켜져 있으면 계산이 두 번 돌 수 있어요 (결과는 같아서 문제는 없어요).
- 동네 가게 목록은 서버 메모리에 6시간 기억해요. 처음 여는 동네는 1~4초, 그 뒤로 0.2초쯤.
- 로그인은 쿠키 `hankki.sid` + DB의 `sessions` 표. 서버를 다시 켜도 로그인이 유지돼요.
