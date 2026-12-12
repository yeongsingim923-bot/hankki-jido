-- 최근 위치에 행정동 코드 추가 (위치 변경 팝업: 지역 단위로 고르기, 기술 의사결정 기록 014)
--   동 이름으로 고르면 좌표가 없어서 location은 비워 둘 수 있게 바꿔요
ALTER TABLE recent_locations
  ADD COLUMN adong_cd CHAR(8) NULL AFTER name,
  MODIFY location POINT NULL;
