export type FlagWiring = "server" | "menu" | "none";

export const FLAG_WIRING: Record<string, FlagWiring> = {
  excel_data_export: "server",
  payout_settlement: "server",
  partner_doc_upload: "server",
  rrn_collection: "server",
  sms_send: "server",
  ai_callcenter: "menu",
  partner_recruiting: "menu",
  showroom_3d: "none",
  online_quote: "none",
  consultation_lock: "server",
  filter_autodelivery: "none",
};

export const FLAG_WIRING_LABEL: Record<FlagWiring, string> = {
  server: "서버에서 실제 차단",
  menu: "관리자 메뉴 표시만 바뀜",
  none: "연결 안 됨 — 켜고 꺼도 바뀌는 것 없음",
};

export function flagWiringOf(key: string): FlagWiring {
  return FLAG_WIRING[key] ?? "none";
}
