import { Router } from "express";
import { StoreApiError } from "../utils/storeApi";
import { regionAt, searchRegions } from "../utils/regions";

// 지역(행정동) 찾기: 위치 변경 팝업용 (로그인 없이 쓸 수 있어요)
export const regionsRouter = Router();

function apiFailed(res: any, err: unknown) {
  if (!(err instanceof StoreApiError)) throw err;
  console.error(err.message);
  res.status(502).json({ message: "지역 정보를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요" });
}

// ① 이름으로 찾기: GET /api/regions?q=성내 → { items: [{ code, name, dong, sigungu, sido }] } (최대 30개)
regionsRouter.get("/", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!q) {
    res.json({ items: [] });
    return;
  }
  try {
    res.json({ items: searchRegions(q) });
  } catch (err) {
    apiFailed(res, err);
  }
});

// ② 좌표 → 지역: GET /api/regions/near?lat=35.869&lng=128.596 → { code, name, ... } (못 찾으면 404)
regionsRouter.get("/near", async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    res.status(400).json({ message: "좌표(lat, lng)를 확인해 주세요" });
    return;
  }
  try {
    const region = await regionAt(lat, lng);
    if (!region) {
      res.status(404).json({ message: "이 위치의 지역을 찾지 못했어요" });
      return;
    }
    res.json(region);
  } catch (err) {
    apiFailed(res, err);
  }
});
