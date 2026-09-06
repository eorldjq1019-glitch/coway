export type ObjectionTab = "price" | "term" | "family" | "care";

export interface ObjectionScriptItem {
  title: string;
  script: string;
  point: string;
}

export const OBJECTION_SCRIPTS: Record<ObjectionTab, ObjectionScriptItem> = {
  price: {
    title: "가격 부담 / 비싸다",
    script: "고객님, 제휴카드 결합 시 {monthlyFee} 기준 편의점 생수 값에 온수와 얼음까지 무제한 이용하실 수 있습니다.",
    point: "월 렌탈료 체감가 전환 상담 안내",
  },
  term: {
    title: "약정 기간 부담",
    script: "의무사용기간 만료 시 소유권이 이전되며, 만기 시점에 신제품 업그레이드 혜택도 상담해 드립니다.",
    point: "약정 만기 시 소유권 이전 및 업그레이드 안내",
  },
  family: {
    title: "가족 상의",
    script: "가족분들과 상의하실 수 있도록 상세 견적서와 상품 스펙 안내를 휴대폰 문자로 바로 발송해 드리겠습니다.",
    point: "안내 문자 전송으로 비교 지원",
  },
  care: {
    title: "자가 vs 방문 관리",
    script: "방문 일정 조율이 번거로우시면 자가관리를, 정기 살균 케어를 원하시면 방문관리를 추천드립니다.",
    point: "고객 라이프스타일 맞춤 관리 방식 제안",
  },
};

export function getObjectionScript(tab: ObjectionTab): ObjectionScriptItem {
  return OBJECTION_SCRIPTS[tab];
}
