// 영업시간 형식 (공통 시간 + 휴무 요일)
//   { "open": "11:00", "close": "21:00", "breakStart": "15:00", "breakEnd": "17:00", "closedDays": ["일"] }
//   - 브레이크가 없으면 breakStart · breakEnd 모두 null
//   - 닫는 시간이 여는 시간보다 이르면 다음 날 새벽에 닫는 것으로 봐요 (예: 18:00 ~ 02:00)
export type Hours = {
  open: string;
  close: string;
  breakStart: string | null;
  breakEnd: string | null;
  closedDays: string[];
};

// 영업 상태: 영업중 · 브레이크 타임 · 30분 안에 오픈 · 영업 종료 (영업시간이 없으면 null)
export type BusinessStatus = "open" | "break" | "soon" | "closed" | null;

const DAYS = ["일", "월", "화", "수", "목", "금", "토"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/; // 00:00 ~ 23:59
const SOON = 30; // 몇 분 전부터 "곧 오픈"으로 볼지

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// 관리자 화면에서 받은 영업시간 검사 (비워 두면 null)
export function readHours(value: any): { hours: Hours | null; error?: undefined } | { error: string } {
  if (value === null || value === undefined || value === "") return { hours: null };
  if (typeof value !== "object") return { error: "영업시간을 확인해 주세요" };

  const open = String(value.open ?? "");
  const close = String(value.close ?? "");
  if (!TIME.test(open) || !TIME.test(close)) return { error: "영업시간을 00:00 형식으로 입력해 주세요" };
  if (open === close) return { error: "여는 시간과 닫는 시간이 같아요" };

  const breakStart = value.breakStart ? String(value.breakStart) : null;
  const breakEnd = value.breakEnd ? String(value.breakEnd) : null;
  if (!breakStart !== !breakEnd) return { error: "브레이크 타임은 시작과 끝을 모두 입력해 주세요" };
  if (breakStart && breakEnd) {
    if (!TIME.test(breakStart) || !TIME.test(breakEnd)) return { error: "브레이크 타임을 00:00 형식으로 입력해 주세요" };
    if (breakStart === breakEnd) return { error: "브레이크 시작과 끝이 같아요" };
  }

  const days: string[] = Array.isArray(value.closedDays) ? value.closedDays : [];
  const closedDays = DAYS.filter((d) => days.includes(d)); // 요일 순서대로, 중복 없이
  if (closedDays.length === 7) return { error: "모든 요일이 휴무예요" };

  return { hours: { open, close, breakStart, breakEnd, closedDays } };
}

// 한국 시간 기준 오늘 요일(0=일)과 지금 몇 분째인지
export function koreaNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Seoul",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { day, min: Number(get("hour")) * 60 + Number(get("minute")) };
}

// 영업시간으로 지금 영업 상태 계산
export function getBusinessStatus(hours: Hours | null, now = new Date()): BusinessStatus {
  if (!hours) return null;
  const { day, min } = koreaNow(now);
  const isClosedDay = (d: number) => hours.closedDays.includes(DAYS[d]);

  const open = toMin(hours.open);
  let close = toMin(hours.close);
  const overnight = close <= open; // 새벽에 닫는 가게
  if (overnight) close += 24 * 60;

  // 지금이 영업시간 안인지 (t = 여는 날 0시부터 몇 분째)
  let t: number | null = null;
  if (!isClosedDay(day) && min >= open && min < close) t = min;
  else if (overnight && !isClosedDay((day + 6) % 7) && min + 24 * 60 < close) t = min + 24 * 60; // 어제 열어서 아직 영업 중

  if (t !== null) {
    if (hours.breakStart && hours.breakEnd) {
      let bs = toMin(hours.breakStart);
      let be = toMin(hours.breakEnd);
      if (bs < open) bs += 24 * 60;
      if (be <= bs) be += 24 * 60;
      if (t >= bs && t < be) return be - t <= SOON ? "soon" : "break";
    }
    return "open";
  }

  // 영업 전: 30분 안에 열면 "곧 오픈"
  if (!isClosedDay(day) && min < open && open - min <= SOON) return "soon";
  return "closed";
}