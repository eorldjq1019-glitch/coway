export function canonicalJsonStringify(val: unknown): string {
  if (val === undefined) {
    return "__undefined__";
  }
  if (val === null || typeof val !== "object") {
    return JSON.stringify(val) ?? "null";
  }
  if (Array.isArray(val)) {
    return `[${val.map((item) => canonicalJsonStringify(item)).join(",")}]`;
  }
  const obj = val as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  const entries: string[] = [];
  for (const k of sortedKeys) {
    if (obj[k] !== undefined) {
      entries.push(`${JSON.stringify(k)}:${canonicalJsonStringify(obj[k])}`);
    }
  }
  return `{${entries.join(",")}}`;
}

const FIELD_NAMES: Record<string, string> = {
  name: "제품명",
  model: "모델 설명",
  category: "카테고리",
  image: "이미지",
  priceTable: "가격표",
  rentalPlans: "약정 요금",
  plan3: "약정 요금",
  plan5: "약정 요금",
  plan7: "약정 요금",
  plan9: "약정 요금",
  visible: "공개 여부",
  size: "크기",
  dimensions: "크기",
  sizeScale: "크기 배율",
  spec1: "스펙",
  spec2: "스펙",
  specs: "스펙",
  specsTable: "스펙",
  description: "설명",
  tags: "태그",
  i18n: "언어별 정보",
  variants: "색상",
  detailImages: "상세 이미지",
  promotions: "프로모션",
  sortOrder: "정렬 순서",
  positions: "배치 위치",
  desktopLeft: "배치 위치",
  desktopTop: "배치 위치",
  tabletLeft: "배치 위치",
  tabletTop: "배치 위치",
  mobileLeft: "배치 위치",
  mobileTop: "배치 위치",
  sceneId: "장면",
  sceneImages: "장면",
  powerConsumption: "전력",
  powerValue: "전력",
  powerUnit: "전력",
  installationConditions: "설치 조건",
  monthlyFee: "기본 월 요금",
  badge: "뱃지",
  placementLabel: "배치 라벨",
  manufacturerModelNumber: "제조사 모델번호",
  id: "제품 ID",
  expectedVersion: "버전",
};

export function diffProductForm(
  initial: unknown,
  current: unknown
): string[] {
  const init = (initial && typeof initial === "object") ? (initial as Record<string, unknown>) : {};
  const curr = (current && typeof current === "object") ? (current as Record<string, unknown>) : {};

  const allKeys = Array.from(new Set([...Object.keys(init), ...Object.keys(curr)]));
  const changes: string[] = [];

  for (const key of allKeys) {
    const initVal = init[key];
    const currVal = curr[key];
    if (canonicalJsonStringify(initVal) !== canonicalJsonStringify(currVal)) {
      const label = FIELD_NAMES[key] ?? `기타 설정(${key})`;
      if (!changes.includes(label)) {
        changes.push(label);
      }
    }
  }

  return changes;
}
