export type DayOfWeek = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export interface ContactWindow {
  days: DayOfWeek[];
  from: string; // "HH:mm"
  to: string;   // "HH:mm"
}

export interface ContactPreference {
  mode: "call" | "no-call";
  channels: ("sms" | "kakao" | "email" | "portal")[];
  window: ContactWindow;
  note?: string;
}

const DAY_MAP: Record<number, DayOfWeek> = {
  0: "sun",
  1: "mon",
  2: "tue",
  3: "wed",
  4: "thu",
  5: "fri",
  6: "sat",
};

/**
 * 고객의 연락 선호(contactPreference)와 시간창(window)을 기준으로
 * 상담원의 전화 발신 가능 여부를 판정하는 순수 가드 함수
 */
export function canMakePhoneCall(
  pref?: ContactPreference,
  options?: { now?: Date; isManagerOverride?: boolean }
): { allowed: boolean; reason: string } {
  if (options?.isManagerOverride) {
    return { allowed: true, reason: "팀장 권한 강제 허용 (감사로그 기록)" };
  }

  if (!pref) {
    return { allowed: true, reason: "기본 전화 상담 가능" };
  }

  if (pref.mode === "no-call") {
    return {
      allowed: false,
      reason: "전화 금지: 고객이 전화 없는 비대면(문자/포털) 상담을 요청했습니다.",
    };
  }

  const now = options?.now || new Date();
  const currentDay = DAY_MAP[now.getDay()] || "mon";

  if (pref.window && pref.window.days && pref.window.days.length > 0) {
    if (!pref.window.days.includes(currentDay)) {
      return {
        allowed: false,
        reason: `연락 요일 아님: 고객 희망 요일(${pref.window.days.join(", ")})이 아닙니다.`,
      };
    }
  }

  if (pref.window && pref.window.from && pref.window.to) {
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const [fromH, fromM] = pref.window.from.split(":").map(Number);
    const [toH, toM] = pref.window.to.split(":").map(Number);

    const fromMinutes = (fromH || 0) * 60 + (fromM || 0);
    const toMinutes = (toH || 0) * 60 + (toM || 0);

    if (currentMinutes < fromMinutes || currentMinutes > toMinutes) {
      return {
        allowed: false,
        reason: `지금은 연락 시간 아님 (희망 시간: ${pref.window.from} ~ ${pref.window.to})`,
      };
    }
  }

  return { allowed: true, reason: "희망 시간대 내 전화 상담 가능" };
}

export function getContactPreferenceBadge(pref?: ContactPreference): {
  text: string;
  isNoCall: boolean;
} {
  if (!pref || pref.mode === "call") {
    const time = pref?.window ? ` (${pref.window.from}~${pref.window.to})` : "";
    return { text: `전화 상담 가능${time}`, isNoCall: false };
  }

  const channels = pref.channels && pref.channels.length > 0 ? pref.channels.join("/") : "문자/포털";
  return {
    text: `전화 금지 · ${channels.toUpperCase()}만`,
    isNoCall: true,
  };
}
