-- =====================================================================
-- 한끼지도 (hankki-jido) DB 표 만들기 · MariaDB 10.11
-- HeidiSQL에서 hankki-jido DB를 선택한 뒤 이 파일 전체를 실행(F9)하세요.
-- 다시 실행하면 기존 표와 데이터가 모두 지워지고 새로 만들어져요.
--
-- 임시로 정한 것 (확정 전, 바뀔 수 있음)
--  · 리뷰 날짜: 작성일(created_at)은 자동 저장, 방문일(visited_at)은 선택 칸
--  · 필터 칩: 혼밥 · 단체석 · 주차 칸을 미리 만들어 둠 (1만원 이하는 메뉴 가격으로 계산)
--  · 표 이름: DB를 따로 만들어서 접두사 없이 씀
-- =====================================================================

USE `hankki-jido`;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS search_logs, recent_locations, recent_views, favorites,
  review_photos, reviews, menus, store_photos, store_stats, google_places, stores, members,
  photo_chunks, photos;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- 사진 (DB 조각 저장 · Furever 방식)
-- 사진 1장 = photos 1줄 + photo_chunks 여러 줄(256KB씩)
-- 화면에서는 /api/photos/:id 주소로 불러와요
-- ---------------------------------------------------------------------
CREATE TABLE photos (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  mime_type   VARCHAR(50)  NOT NULL,              -- image/jpeg 등
  byte_size   INT UNSIGNED NOT NULL,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE photo_chunks (
  photo_id  INT UNSIGNED      NOT NULL,
  seq       SMALLINT UNSIGNED NOT NULL,           -- 조각 순서 0, 1, 2 ...
  data      MEDIUMBLOB        NOT NULL,           -- 조각 하나 최대 256KB
  PRIMARY KEY (photo_id, seq),
  CONSTRAINT fk_chunk_photo FOREIGN KEY (photo_id) REFERENCES photos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 회원 (소셜 로그인)
-- ---------------------------------------------------------------------
CREATE TABLE members (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  social_type       ENUM('kakao','naver','google') NOT NULL,
  social_id         VARCHAR(100) NOT NULL,          -- 소셜 서비스가 주는 고유 id
  nickname          VARCHAR(10)  NOT NULL,          -- 한글·영문·숫자 2~10자
  email             VARCHAR(255) NULL,              -- 연결된 계정 표시용
  profile_photo_id  INT UNSIGNED NULL,
  default_adong_cd  CHAR(8)      NULL,              -- 기본 지역 (행정동 코드) · 매주 월요일 랭킹 계산 대상
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_social (social_type, social_id),
  CONSTRAINT fk_member_photo FOREIGN KEY (profile_photo_id) REFERENCES photos(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 가게 정보는 저장하지 않아요 (기술 의사결정 기록 014)
-- 가게 이름 · 주소 · 좌표 · 카테고리는 상권정보 API에서 지역별로 받아오고,
-- 아래 표들의 store_id는 상권정보 API의 상가업소번호(예: MA0101...)예요.
--
-- store_stats: 우리 서비스에서 생긴 가게별 숫자
--   리뷰 수 · 찜 수: 즉시 반영
--   평균 별점 · 별점 현황 · 랭킹: 기본 지역은 매주 월요일 0시에 저장, 그 밖의 지역은 열 때 계산
--   adong_cd(행정동 코드) · category는 순위 계산에만 쓰고 화면에는 보내지 않아요
-- ---------------------------------------------------------------------
CREATE TABLE store_stats (
  store_id          VARCHAR(20)  NOT NULL,
  adong_cd          CHAR(8)      NOT NULL,
  category          VARCHAR(20)  NOT NULL,
  avg_rating        DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  rating_dist       JSON         NULL,             -- 별점별 개수 {"5":..,"4":..}
  rank_in_category  INT UNSIGNED NULL,             -- 지역·카테고리 순위
  rated_at          DATETIME     NULL,
  review_count      INT UNSIGNED NOT NULL DEFAULT 0,
  favorite_count    INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (store_id),
  KEY idx_adong_category (adong_cd, category),
  CONSTRAINT chk_stats_dist_json CHECK (rating_dist IS NULL OR JSON_VALID(rating_dist))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- google_places: 상권정보 가게 ↔ 구글 장소 ID 연결
--   사진 · 영업시간 · 이름은 구글 약관상 저장 금지 → 열 때마다 받아요
--   줄이 없으면 아직 안 찾은 가게, place_id = '' 이면 구글에서 못 찾은 가게
-- ---------------------------------------------------------------------
CREATE TABLE google_places (
  store_id   VARCHAR(20)  NOT NULL,
  place_id   VARCHAR(255) NOT NULL DEFAULT '',
  found_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (store_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- (보류) 관리자 가게 등록용 표 · 지금 화면에서는 쓰지 않아요
-- location: POINT(경도 위도) 순서 · 거리 계산은 ST_Distance_Sphere
-- ---------------------------------------------------------------------
CREATE TABLE stores (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name               VARCHAR(100) NOT NULL,
  category           VARCHAR(20)  NOT NULL,         -- 한식, 중식, 카페·디저트 ...
  sub_category       VARCHAR(30)  NULL,             -- 국밥, 라멘 ...
  address            VARCHAR(255) NOT NULL,
  area               VARCHAR(30)  NULL,             -- 지역(동네), 예: 동성로 · 랭킹 단위
  location           POINT        NOT NULL,
  phone              VARCHAR(20)  NULL,
  hours              JSON         NULL,             -- 요일별 영업시간 · 브레이크 · 휴무
  parking_info       VARCHAR(100) NULL,             -- 예: 가게 앞 3대
  waiting_info       VARCHAR(100) NULL,             -- 예: 점심 평균 10분
  is_solo_friendly   TINYINT(1)   NOT NULL DEFAULT 0, -- 필터: 혼밥
  has_group_seats    TINYINT(1)   NOT NULL DEFAULT 0, -- 필터: 단체석
  has_parking        TINYINT(1)   NOT NULL DEFAULT 0, -- 필터: 주차 가능
  avg_rating         DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  rating_dist        JSON         NULL,             -- 별점별 개수 {"5":..,"4":..}
  rank_in_category   INT UNSIGNED NULL,             -- 지역·카테고리 순위 (가게칭호)
  rated_at           DATETIME     NULL,             -- 마지막 주 1회 갱신 시각
  review_count       INT UNSIGNED NOT NULL DEFAULT 0,
  favorite_count     INT UNSIGNED NOT NULL DEFAULT 0,
  created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  SPATIAL INDEX sp_location (location),
  KEY idx_category (category),
  KEY idx_name (name),
   KEY idx_area_category (area, category),
  CONSTRAINT chk_hours_json CHECK (hours IS NULL OR JSON_VALID(hours)),
  CONSTRAINT chk_dist_json  CHECK (rating_dist IS NULL OR JSON_VALID(rating_dist))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE store_photos (
  id          INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  store_id    VARCHAR(20)       NOT NULL,          -- 상가업소번호
  photo_id    INT UNSIGNED      NOT NULL,
  sort_order  SMALLINT UNSIGNED NOT NULL DEFAULT 0,   -- 0 = 대표 사진
  PRIMARY KEY (id),
  KEY idx_store (store_id, sort_order),
  CONSTRAINT fk_sp_photo FOREIGN KEY (photo_id) REFERENCES photos(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE menus (
  id           INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  store_id     VARCHAR(20)       NOT NULL,           -- 상가업소번호
  name         VARCHAR(100)      NOT NULL,
  price        INT UNSIGNED      NOT NULL,
  description  VARCHAR(255)      NULL,                -- 예: 고기 + 순대, 2인 기준
  photo_id     INT UNSIGNED      NULL,
  is_main      TINYINT(1)        NOT NULL DEFAULT 0,  -- 대표 메뉴
  sort_order   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_store (store_id, sort_order),
  CONSTRAINT fk_menu_photo FOREIGN KEY (photo_id) REFERENCES photos(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 리뷰 (사진 최대 5장은 서버에서 검사)
-- ---------------------------------------------------------------------
CREATE TABLE reviews (
  id          INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  member_id   INT UNSIGNED     NOT NULL,
  store_id    VARCHAR(20)      NOT NULL,              -- 상가업소번호
  rating      TINYINT UNSIGNED NOT NULL,
  content     VARCHAR(500)     NOT NULL,
  visited_at  DATE             NULL,                  -- 방문일 (선택 · 임시)
  created_at  DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME         NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_store_created (store_id, created_at),
  KEY idx_member (member_id, created_at),
  CONSTRAINT chk_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_review_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE review_photos (
  id          INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  review_id   INT UNSIGNED     NOT NULL,
  photo_id    INT UNSIGNED     NOT NULL,
  sort_order  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_review (review_id, sort_order),
  CONSTRAINT fk_rp_review FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_photo  FOREIGN KEY (photo_id)  REFERENCES photos(id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 찜 · 최근 본 가게 · 최근 위치 · 검색 기록
-- ---------------------------------------------------------------------
CREATE TABLE favorites (
  member_id   INT UNSIGNED NOT NULL,
  store_id    VARCHAR(20)  NOT NULL,              -- 상가업소번호
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (member_id, store_id),
  KEY idx_store (store_id),
  CONSTRAINT fk_fav_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE recent_views (
  member_id   INT UNSIGNED NOT NULL,
  store_id    VARCHAR(20)  NOT NULL,              -- 상가업소번호
  viewed_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,  -- 다시 보면 시간만 갱신
  PRIMARY KEY (member_id, store_id),
  KEY idx_member_viewed (member_id, viewed_at),
  CONSTRAINT fk_rv_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE recent_locations (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  member_id   INT UNSIGNED NOT NULL,
  name        VARCHAR(100) NOT NULL,                -- 예: 대구 중구 성내1동
  adong_cd    CHAR(8)      NULL,                    -- 행정동 코드 (위치 변경 팝업에서 고른 지역)
  location    POINT        NULL,                    -- 현재 위치로 골랐을 때만 좌표
  set_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_member_set (member_id, set_at),
  CONSTRAINT fk_rl_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE search_logs (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  keyword      VARCHAR(100) NOT NULL,
  member_id    INT UNSIGNED NULL,                   -- 비로그인은 비움
  searched_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_searched (searched_at, keyword),
  KEY idx_member (member_id, searched_at),
  CONSTRAINT fk_sl_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 로그인 세션 표(sessions)는 서버의 express-mysql-session이 처음 실행할 때 자동으로 만들어요.
