import { formatFlagCategory } from "./featureFlagLabels";

// 기능 스위치 화면의 구역 순서(FLAGGROUP1, 사장님 11-21 "목록별로 안 나오면 어디껀지도 모르잖아").
export const FLAG_CATEGORY_ORDER: readonly string[] = ["COMMERCE", "AI_CTI", "PARTNERS", "SHOWROOM", "SYSTEM", "MENU_today", "MENU_showroom", "MENU_partners", "MENU_operations", "MENU_super_admin"];
const OTHER = "OTHER";

export interface FlagGroup<T> {
  category: string;
  label: string;
  flags: T[];
}

export function groupFlagsByCategory<T extends { category?: string | null }>(flags: readonly T[]): FlagGroup<T>[] {
  const byCategory = new Map<string, T[]>();
  for (const flag of flags) {
    const key = flag.category || OTHER;
    const list = byCategory.get(key) ?? [];
    list.push(flag);
    byCategory.set(key, list);
  }
  const known = FLAG_CATEGORY_ORDER.filter((c) => byCategory.has(c));
  const unknown = Array.from(byCategory.keys()).filter((c) => c !== OTHER && !FLAG_CATEGORY_ORDER.includes(c)).sort();
  const order = byCategory.has(OTHER) ? [...known, ...unknown, OTHER] : [...known, ...unknown];
  return order.map((category) => ({
    category,
    label: category === OTHER ? "기타" : formatFlagCategory(category),
    flags: byCategory.get(category) ?? [],
  }));
}

export interface GroupToggleConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  keys: string[];
}

// 묶음 전체 스위치 확인 문구(FLAGBULK1). 바뀔 항목이 없으면 null.
export function groupToggleConfirm<T extends { key: string; name: string; isEnabled: boolean }>(
  label: string,
  flags: readonly T[],
  nextOn: boolean,
): GroupToggleConfirm | null {
  const targets = flags.filter((f) => f.isEnabled !== nextOn);
  if (targets.length === 0) return null;
  const verb = nextOn ? "켜" : "꺼";
  return {
    title: `${label} 스위치를 모두 ${nextOn ? "켤" : "끌"}까요?`,
    description: `${verb}질 항목 ${targets.length}개: ${targets.map((f) => f.name).join(", ")}. 바로 모든 사용자에게 적용됩니다.`,
    confirmLabel: nextOn ? "모두 켜기" : "모두 끄기",
    keys: targets.map((f) => f.key),
  };
}
