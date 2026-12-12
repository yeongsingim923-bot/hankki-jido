-- 구글 장소 ID 연결 표 (기술 의사결정 기록 012 · 014)
--   상권정보 가게(상가업소번호) ↔ 구글 장소 ID 만 저장해요. 사진 · 영업시간 · 이름은 구글 약관상 저장 금지
--   줄이 없으면 아직 안 찾은 가게, place_id = '' 이면 구글에서 못 찾은 가게
--   누군가 가게를 화면에서 볼 때 한 줄씩 생겨요 (미리 채우지 않음)
CREATE TABLE IF NOT EXISTS google_places (
  store_id   VARCHAR(20)  NOT NULL,
  place_id   VARCHAR(255) NOT NULL DEFAULT '',
  found_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (store_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
