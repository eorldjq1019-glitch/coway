export interface RouteHead {
  path: string;
  title: string;
  description: string;
  noindex?: boolean;
}

export const SITE_URL = "https://good.cowaygoodlife.kr";

export const ROUTE_HEADS: RouteHead[] = [
  {
    path: "/",
    title: "장팀장렌탈 | 가전렌탈 세컨드잡",
    description: "약정 끝난 정수기, 소개만 해도 수수료. 가입비·교육비 0원, 출퇴근·의무 실적 없는 장팀장렌탈 가전렌탈 세컨드잡 활동 안내와 상담 신청.",
  },
  {
    path: "/v2",
    title: "장팀장렌탈 | 가전렌탈 세컨드잡",
    description: "약정 끝난 정수기, 소개만 해도 수수료. 가입비·교육비 0원, 출퇴근·의무 실적 없는 장팀장렌탈 가전렌탈 세컨드잡 활동 안내와 상담 신청.",
    noindex: true,
  },
  {
    path: "/v3",
    title: "코웨이 정수기 렌탈 | 장팀장렌탈",
    description: "코웨이 더좋은 공식대리점 장팀장렌탈 — 정수기 렌탈 혜택, 사은품, 맞춤형 견적 상담",
    noindex: true,
  },
  {
    path: "/strength",
    title: "내 일상에 더하는 네 가지 특장점 | 장팀장렌탈",
    description: "나에게 맞는 시간과 방식으로 시작하고, 노력한 만큼 새로운 기회를 만들어 보세요.",
  },
  {
    path: "/tools",
    title: "내 방식으로 준비하는 세컨드잡 활동 도구 | 장팀장렌탈",
    description: "시작 전 확인부터 교육 자료, 일정과 제품 정보까지 한 번에 확인하세요.",
  },
  {
    path: "/apply",
    title: "새로운 가능성, 가볍게 상담부터 시작하세요 | 장팀장렌탈",
    description: "희망 시간에 맞춰 담당자가 연락드리고, 세컨드잡 활동 흐름을 안내해 드립니다.",
  },
  {
    path: "/privacy",
    title: "개인정보처리방침 | 장팀장렌탈",
    description: "장팀장렌탈은 개인정보보호법 및 관계 법령을 준수하며, 상담 및 활동 접수 시 수집된 정보는 안전하게 보관·관리됩니다.",
  },
  {
    path: "/terms",
    title: "이용약관 | 장팀장렌탈",
    description: "장팀장렌탈 및 고객 서비스 이용약관 전문은 코웨이 본사 시스템을 통해 투명하게 공개 및 관리됩니다.",
  },
  {
    path: "/apply/complete",
    title: "상담 신청 완료 | 장팀장렌탈",
    description: "상담 신청이 정상적으로 접수되었습니다. 담당자가 확인 후 연락드립니다.",
    noindex: true,
  },
  {
    path: "/customer",
    title: "세컨드잡 상담 포털 안내 | 장팀장렌탈",
    description: "상담 신청 현황과 맞춤 활동 가이드를 확인하실 수 있습니다.",
    noindex: true,
  },
  {
    path: "/survey",
    title: "상담 경험은 어떠셨나요? | 장팀장렌탈",
    description: "별점을 선택하고, 개선 의견이 있다면 남겨 주세요.",
    noindex: true,
  },
  {
    path: "/404",
    title: "페이지를 찾을 수 없습니다 | 장팀장렌탈",
    description: "요청하신 페이지가 존재하지 않거나 주소가 변경되었을 수 있습니다.",
    noindex: true,
  },
];
