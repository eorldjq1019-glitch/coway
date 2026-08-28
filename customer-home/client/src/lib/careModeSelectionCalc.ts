export function isSingleHousehold(householdType: string): boolean {
  return (
    householdType.includes("1인") ||
    householdType.includes("원룸") ||
    householdType.includes("오피스텔")
  );
}

export function getCareModeRecommendation(householdType: string): string {
  return isSingleHousehold(householdType)
    ? "1인가구 자가관리 추천"
    : "다인가구 방문케어 추천";
}
