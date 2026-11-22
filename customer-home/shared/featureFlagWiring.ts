import { isMenuFlagKey } from "./adminMenuFlags.js";

export type FlagWiring = "server" | "menu" | "client" | "none";

export const FLAG_WIRING: Record<string, FlagWiring> = {
  emergency_killswitch: "server",
  excel_data_export: "server",
  partner_doc_upload: "server",
  partner_link_requires_contract: "server",
  rrn_collection: "server",
  sms_send: "server",
  ai_callcenter: "menu",
  partner_recruiting: "server",
  online_quote: "client",
  consultation_lock: "server",
  partner_code_auto_issue: "server",
  agent_confirm_sms: "server",
};

export const FLAG_WIRING_LABEL: Record<FlagWiring, string> = {
  server: "서버에서 실제 차단",
  menu: "관리자 메뉴 표시만 바뀜",
  client: "고객 화면 표시가 바뀜(서버 차단 아님)",
  none: "연결 안 됨 — 켜고 꺼도 바뀌는 것 없음",
};

export function flagWiringOf(key: string): FlagWiring {
  return FLAG_WIRING[key] ?? (isMenuFlagKey(key) ? "menu" : "none");
}

export const EMERGENCY_EXEMPT_FLAGS: readonly string[] = ["emergency_killswitch", "online_quote"];

export function isEmergencyExempt(key: string): boolean {
  return EMERGENCY_EXEMPT_FLAGS.includes(key) || isMenuFlagKey(key);
}
