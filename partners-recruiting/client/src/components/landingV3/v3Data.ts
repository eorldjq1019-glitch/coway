/**
 * /v3 정수기 렌탈 랜딩 데이터 — tkcnco3436-ai/jang `coway-landing-sample` 브랜치 coway/index.html 그대로.
 * 제품·가격: goodlife.cowaymall.co.kr 카테고리별 베스트 › 정수기 (2026-11-19 확인값)
 * 사은품: goodlife.cowaymall.co.kr/content/eventGift (BEST 사은품 12종)
 * 견적 선택지: goodlife.cowaymall.co.kr find_what_want_script.js 와 같은 선택지·메모 문장
 */
export const V3_IMG = "/landing/v3";
export const V3_PHONE = "010-7706-8935";

export interface V3Product {
  rank: string; img: string; name: string; tag: string; hash: string[];
  rows: [string, string, string?][]; card?: string;
}

export const V3_PRODUCTS: V3Product[] = [
  { rank: "BEST 01", img: "p1", name: "아이콘 정수기 2", tag: "프로모션 진행중", hash: ["냉/온/정수"], rows: [["렌탈", "월 29,900원", "strike"], ["프로모션", "월 25,900원 ~"], ["일시불 구매", "1,140,000원"]], card: "월 10,900원 ~" },
  { rank: "BEST 02", img: "p2", name: "아이콘 정수기3", tag: "프로모션 진행중", hash: ["냉/온/정수"], rows: [["렌탈", "월 30,900원", "strike"], ["프로모션", "월 26,900원 ~"], ["일시불 구매", "1,190,000원"]], card: "월 11,900원 ~" },
  { rank: "BEST 03", img: "p3", name: "아이콘 얼음정수기 스탠다드", tag: "프로모션 진행중", hash: ["얼음", "냉/온/정수"], rows: [["렌탈", "월 46,900원", "strike"], ["프로모션", "월 41,900원 ~"], ["일시불 구매", "2,290,000원"]], card: "월 26,900원 ~" },
  { rank: "BEST 04", img: "p4", name: "아이콘 얼음정수기 미니", tag: "프로모션 진행중", hash: ["얼음", "냉/온/정수"], rows: [["렌탈", "월 46,900원", "strike"], ["프로모션", "월 40,900원 ~"], ["일시불 구매", "2,320,000원"]], card: "월 25,900원 ~" },
  { rank: "BEST 05", img: "p5", name: "아이콘 프로 정수기", tag: "프로모션 진행중", hash: ["냉/온/정수"], rows: [["렌탈", "월 34,900원", "strike"], ["프로모션", "월 29,900원 ~"], ["일시불 구매", "1,400,000원"]], card: "월 14,900원 ~" },
];

export const V3_GIFTS: [string, string][] = [
  ["g01", "스와브 차렵이불"], ["g02", "로얄그래프톤 곰솥 28cm"], ["g03", "레비오사 무선청소기"], ["g04", "행남자기 그릇 세트"],
  ["g05", "에브리빙 스마트 휴지통"], ["g06", "앤루시 전동 다지기"], ["g07", "콕스타 파스타 냄비"], ["g08", "기라로쉬 극세사 담요"],
  ["g09", "바라다 디너세트 12p"], ["g10", "스타벅스 기프트세트"], ["g11", "테팔 모닝 토스터"], ["g12", "디라이프 헤어드라이기"],
];

export const V3_FAQ: [string, string][] = [
  ["전화는 언제 오나요?", "신청한 시간 기준으로 최대한 빠른 시간 내에 연락드립니다. 상담 운영 시간은 아침 9시~저녁 6시까지 운영되며 해당 시간 이후 신청 시 다음날 연락드립니다."],
  ["의무 사용 기간이 있나요?", "제품별로 3년~7년 약정을 선택할 수 있습니다. 약정 기간에 따라 월 렌탈료와 사은품 규모가 달라집니다."],
  ["중도 해지하면 위약금이 얼마인가요?", "위약금은 14일 이후에 발생됩니다. 해당 기간 행사에 따라 위약금이 계산됩니다."],
  ["필터 교체는 어떻게 되나요?", "코웨이 코디가 정기 방문해 필터를 교체하고 위생 점검을 진행합니다. 렌탈료에 포함된 서비스입니다."],
];

interface FinderOpt { two: string[] | null; three: string[]; text3?: string; k2?: string; k3: string }

export const V3_FINDER: Record<string, FinderOpt> = {
  "정수기": { two: ["냉수/온수/정수", "냉수/정수", "정수전용", "얼음/탄산"], three: ["디자인이 세련된", "컴팩트 사이즈의", "IOT기능이 있는", "살균 기능이 있는", "전기료가 절약되는"], text3: "기능의", k2: "기능", k3: "형태" },
  "공기청정기": { two: ["안방", "거실", "원룸", "아이방", "자동차"], three: ["강력한 청정 기능의", "디자인이 세련된", "에너지효율이 좋은", "IOT 기능이 있는", "반려동물털도 걸러주는", "제습/가습 기능도 있는"], text3: "에 놓을", k2: "위치", k3: "기능" },
  "매트리스": { two: null, three: ["혼자 쓸 수 있는", "커플을 위한", "더 깨끗한 탑퍼&커버 교체형의", "각도 조절이 가능한"], k3: "용도" },
  "룰루비데": { two: null, three: ["리모콘이 있는", "살균 기능이 있는", "전기가 절약되는", "어린이도 사용 가능한", "다양한 세정이 가능한"], k3: "기능" },
  "안마의자/베드": { two: null, three: ["심플한 디자인의", "다양한 안마 기능이 탑재된", "누워서 사용하는 베드형태의"], k3: "기능" },
  "전기레인지": { two: null, three: ["디자인이 세련된 인덕션", "하이라이트만 있는", "인덕션과 하이라이트가 결합된"], k3: "기능" },
};

export const V3_THREE_BY_TWO: Record<string, string[]> = {
  "정수전용": ["데스크탑 형태의", "스탠드 형태의", "빌트인 형태의"],
  "얼음/탄산": ["데스크탑 형태의", "스탠드 형태의"],
};

export interface FinderState { one: string; two: string; three: string }

export function finderThreeList(f: FinderState): string[] {
  if (!f.one) return [];
  if (f.two && V3_THREE_BY_TWO[f.two]) return V3_THREE_BY_TWO[f.two];
  return V3_FINDER[f.one].three;
}

export function finderMemo(f: FinderState): string {
  if (!f.one) return "";
  const o = V3_FINDER[f.one];
  const parts = [`필요제품 : ${f.one}`];
  if (o.two && f.two) parts.push(`${o.k2} : ${f.two}`);
  if (f.three) parts.push(`${o.k3} : ${f.three}`);
  return parts.join(", ");
}

/** 견적 찾기 1단계 → 상담 모달 관심상품 체크 (원본 매핑 그대로) */
export function finderInterest(one: string): string {
  const map: Record<string, string> = { "정수기": "정수기", "공기청정기": "청정기", "룰루비데": "비데", "매트리스": "침대" };
  return map[one] || (one ? "기타" : "");
}

export const V3_INTERESTS = ["정수기", "청정기", "비데", "침대", "기타"];
