export const HOME_BOTTOM_TEXT = {
  // 제품 추천 리본
  recommendSectionTitle: "지금 많이 보는 제품",
  perMonthPrefix: "월 ",
  perMonthSuffix: "원부터",
  wonSuffix: "원",
  prevCard: "이전 제품",
  nextCard: "다음 제품",
  ribbonCardAria: (current: number, total: number, name: string) =>
    `${current}번째 / ${total}, ${name}`,

  // 우리 집에 맞는 제품 찾기
  finderTitle: "우리 집에 맞는 제품 찾기",
  householdLabel: "가구 인원",
  spaceLabel: "사용 공간",
  needLabel: "주요 고민",
  detailView: "자세히",
  allChipsSelected: "맞춤 추천",
  noProductMatched: "조건에 맞는 제품이 없습니다 — 다른 조합을 골라 보세요.",

  // 가구 인원 칩 라벨
  household1: "1인 가구",
  household2: "2인 가구",
  household3Plus: "3인 이상",

  // 공간 칩 값 및 라벨
  spaceKitchenVal: "주방",
  spaceLivingVal: "거실",
  spaceBathroomVal: "욕실",
  spaceBedroomVal: "침실",

  // 고민 칩 값 및 라벨
  needWaterVal: "물",
  needAirVal: "공기",
  needHygieneVal: "위생",
  needSleepVal: "수면",
  needCookVal: "요리",
  needRestVal: "휴식",

  // 후기 요약
  reviewSummaryPrefix: "최근 공개 후기 ",
  reviewSummaryCount: (n: number) => `${n}건`,
  reviewSummaryAvg: (avg: string) => ` 평균 ★${avg}`,
  reviewSummaryEmpty: "공개된 후기를 확인해보세요.",

  // 조건 포맷팅
  conditionWrap: (text: string) => `(${text})`,
  conditionFormat: (termLabel: string, careLabel: string) => `${termLabel}·${careLabel}`,
  termYears: (years: number) => `${years}년`,
  termMonths: (months: number) => `${months}개월`,
  careVisit: "방문관리",
  careSelf: "자가관리",
};
