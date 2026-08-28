export type ObjectionTab = "price" | "term" | "family" | "care";

export interface ObjectionScriptItem {
  title: string;
  script: string;
  point: string;
}

export const OBJECTION_SCRIPTS: Record<ObjectionTab, ObjectionScriptItem> = {
  price: {
    title: "가격 부담 / 비싸다",
    script: "고객님, 제휴카드 결합하시면 하루 약 500원대로 편의점 생수 1병 값도 안 되는 비용에 100도 끓는물과 얼음까지 무제한 이용하실 수 있습니다.",
    point: "월 렌탈료 ➡️ 하루 500원대 일일 체감가(PAD)로 즉시 전환",
  },
  term: {
    title: "3년 약정 부담",
    script: "36개월 의무사용기간이 끝나면 위약금 0원으로 소유권이 이전되며, 만기 시점에 최신형 신제품으로 무상 업그레이드 혜택도 받으실 수 있습니다.",
    point: "약정 만기 시 0원 소유권 이전 및 신제품 업그레이드 보장 강조",
  },
  family: {
    title: "남편/가족 상의",
    script: "가족분들과 편하게 보실 수 있도록 [100도 온수 팩트 비교표]와 [4단 투명 영수증]을 고객님 휴대폰 문자로 지금 바로 1초 만에 보내드릴게요.",
    point: "1초 문자 전송으로 고객의 비교 탐색 수고를 덜어주고 통화 주도권 유지",
  },
  care: {
    title: "자가 vs 방문 고민",
    script: "1인 직장인이시면 방문 약속 스트레스 없는 자가관리(월 -3,000원 할인)를, 아이가 있으시면 4개월 고온살균 하트서비스를 가장 만족해하십니다.",
    point: "고객 주거 형태(1인가구 vs 아이가구) 맞춤 추천으로 결정 장애 해소",
  },
};

export function getObjectionScript(tab: ObjectionTab): ObjectionScriptItem {
  return OBJECTION_SCRIPTS[tab];
}
