import { BUSINESS_INFO_DEFAULTS } from "../../shared/businessInfoDefaults.js";

export type SmsTemplateKind = "info" | "ad";

export interface SmsTemplate {
  key: string;
  kind: SmsTemplateKind;
  version: number;
  label: string;
  body: string;
}

export const SMS_TEMPLATES: SmsTemplate[] = [
  {
    key: "consult_followup",
    kind: "info",
    version: 1,
    label: "상담 안내",
    body: "[{company}] 안녕하세요 {name}님, 문의주신 상담 관련하여 안내드립니다. 담당 상담원 {agent}입니다.",
  },
  {
    key: "visit_schedule",
    kind: "info",
    version: 1,
    label: "방문·설치 일정 안내",
    body: "[{company}] {name}님, 요청하신 방문/설치 일정이 {date}로 예정되어 있습니다. 변경이 필요하시면 문의해 주세요.",
  },
  {
    key: "missed_call",
    kind: "info",
    version: 1,
    label: "부재중 연락",
    body: "[{company}] {name}님, 상담 안내차 연락드렸으나 부재중이셔서 문자 남깁니다. 편하신 때에 연락 부탁드립니다.",
  },
  {
    key: "quote_sent",
    kind: "info",
    version: 1,
    label: "견적 안내",
    body: "[{company}] {name}님, 요청하신 견적 및 혜택 정보를 안내해 드렸습니다. 궁금하신 점은 담당 상담원 {agent}에게 문의해 주세요.",
  },
  {
    key: "promo_general",
    kind: "ad",
    version: 1,
    label: "코웨이 렌탈 혜택 안내 (광고)",
    body: "{name}님, {company}입니다. 코웨이 렌탈 혜택 안내를 드립니다. 자세한 내용은 담당 상담원 {agent}에게 문의해 주세요.",
  },
];

export interface TemplateVars {
  name: string;
  date?: string | null;
  agent: string;
  company?: string;
  phone?: string;
}

export function renderTemplate(template: SmsTemplate, vars: TemplateVars): string {
  const companyStr = vars.company || BUSINESS_INFO_DEFAULTS.companyName;
  const dateStr = vars.date ? vars.date : "상담 일정 확정 후";

  let result = template.body;
  result = result.replaceAll("{name}", vars.name);
  result = result.replaceAll("{date}", dateStr);
  result = result.replaceAll("{agent}", vars.agent);
  result = result.replaceAll("{company}", companyStr);
  result = result.replaceAll("{phone}", vars.phone || "");

  if (/\{[a-zA-Z0-9_]+\}/.test(result)) {
    throw new Error("치환되지 않은 템플릿 변수가 존재합니다.");
  }

  return result;
}
