const CATEGORY_MAP: Record<string, string> = {
  "water-purifier": "정수기",
  purifier: "정수기",
  "air-purifier": "공기청정기",
  air: "공기청정기",
  bidet: "비데",
  mattress: "매트리스",
  "massage-chair": "안마의자",
  massage: "안마의자",
  softener: "연수기",
  onebody: "원바디 매트리스",
  style: "의류청정기",
  "food-waste": "음식물처리기",
  induction: "인덕션",
  humidifier: "가습기",
  dehumidifier: "제습기",
  aircon: "에어컨",
  "bed-frame": "침대프레임",
  "massage-bed": "안마베드",
  "purifier-stand": "정수기 받침대",
};

export function categoryLabel(code: string): string {
  if (!code) return "";
  return CATEGORY_MAP[code] || code;
}

export const STAGE_LABEL_MAP: Record<string, string> = {
  new: "신규 접수",
  lead_received: "접수 대기",
  qualified: "적격 확인",
  consulting: "상담 진행",
  quote_sent: "견적 발송",
  installation_review: "설치 사전진단",
  won: "계약 완료",
  lost: "상담 종결",
  on_hold: "보류/재연락",
  "submitted-to-hq": "본사 접수",
  "hq-review": "본사 검토중",
  "hq-transferred": "본사 이관 완료",
  hq_transferred: "본사 이관 완료",
  "contract-sent": "계약서 발송",
  "install-scheduled": "설치 예약됨",
  installed: "설치 완료",
  confirmed: "확정 완료",
  expired: "만료됨",
  contacted: "연락 완료",
  scheduled: "방문 예약",
  completed: "처리 완료",
  cancelled: "취소됨",
  agent_pending_confirmation: "대리접수 대기",
  "remote-request": "원격 요청",
  deleted: "삭제됨",
};
