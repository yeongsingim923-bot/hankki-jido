-- =====================================================================
-- 2026-12-12 가게 정보를 DB에 저장하지 않고 상권정보 API에서 받아오기 (기술 의사결정 기록 014)
--
-- · 가게 번호(store_id)가 우리 DB 번호(숫자)에서 상권정보 API의 상가업소번호(글자, 예: MA0101...)로 바뀌어요
-- · 리뷰 · 찜 · 최근 본 가게 · 메뉴 · 가게 사진은 stores 표와의 연결(외래키)을 끊고 상가업소번호만 저장해요
-- · store_stats: 우리 서비스에서 생긴 가게별 숫자 (리뷰 수 · 찜 수 · 평균 별점 · 랭킹)
--     지역(adong_cd) · 카테고리는 순위 계산에만 쓰고 화면에는 보내지 않아요
-- · members.default_adong_cd: 로그인 회원의 기본 지역 (행정동 코드) → 매주 월요일 계산 대상
-- · stores 표는 관리자 가게 등록(보류)에서만 쓰여서 남겨 둬요
--
-- 실행 전 상태: 가게 관련 표가 모두 비어 있어야 해요 (12-12에 가게 데이터를 지움)
-- =====================================================================

USE `hankki-jido`;

ALTER TABLE reviews      DROP FOREIGN KEY fk_review_store;
ALTER TABLE favorites    DROP FOREIGN KEY fk_fav_store;
ALTER TABLE recent_views DROP FOREIGN KEY fk_rv_store;
ALTER TABLE menus        DROP FOREIGN KEY fk_menu_store;
ALTER TABLE store_photos DROP FOREIGN KEY fk_sp_store;

ALTER TABLE reviews      MODIFY store_id VARCHAR(20) NOT NULL;
ALTER TABLE favorites    MODIFY store_id VARCHAR(20) NOT NULL;
ALTER TABLE recent_views MODIFY store_id VARCHAR(20) NOT NULL;
ALTER TABLE menus        MODIFY store_id VARCHAR(20) NOT NULL;
ALTER TABLE store_photos MODIFY store_id VARCHAR(20) NOT NULL;

CREATE TABLE store_stats (
  store_id          VARCHAR(20)  NOT NULL,             -- 상가업소번호
  adong_cd          CHAR(8)      NOT NULL,             -- 행정동 코드 (순위 계산용, 화면에 안 보냄)
  category          VARCHAR(20)  NOT NULL,             -- 앱 카테고리 (순위 계산용)
  avg_rating        DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  rating_dist       JSON         NULL,
  rank_in_category  INT UNSIGNED NULL,
  rated_at          DATETIME     NULL,                 -- 마지막으로 평균 별점 · 랭킹을 저장한 시각
  review_count      INT UNSIGNED NOT NULL DEFAULT 0,
  favorite_count    INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (store_id),
  KEY idx_adong_category (adong_cd, category),
  CONSTRAINT chk_stats_dist_json CHECK (rating_dist IS NULL OR JSON_VALID(rating_dist))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE members ADD COLUMN default_adong_cd CHAR(8) NULL AFTER profile_photo_id;
