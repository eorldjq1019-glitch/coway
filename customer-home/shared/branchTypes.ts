import { z } from "zod";

/** 조직 계층. 기존 organizationUnits.unitType 값과 호환된다. */
export const BRANCH_TIERS = ["headquarters", "branch", "agency"] as const;
export type BranchTier = (typeof BRANCH_TIERS)[number];

export const TIER_LABELS: Record<BranchTier, string> = {
  headquarters: "본사",
  branch: "지점",
  agency: "대리점",
};

export const branchSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  tier: z.enum(BRANCH_TIERS),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,24}$/),
  parentId: z.string().nullable(),
  active: z.boolean(),
  unitType: z.string().optional(),
});
export type Branch = z.infer<typeof branchSchema>;

/** 기존 unitType 값을 BranchTier로 매핑한다 */
export function mapUnitTypeToTier(unitType: string): BranchTier {
  if (unitType === "headquarters") return "headquarters";
  if (unitType === "branch") return "branch";
  return "agency"; // "partner" | "dealer" -> "agency"
}

/** OrganizationUnit 형태의 레코드를 Branch 객체로 변환한다 */
export function toBranch(unit: {
  id: string;
  name: string;
  unitType: string;
  code: string;
  parentId?: string | null;
  active?: number | boolean;
}): Branch {
  return {
    id: unit.id,
    name: unit.name,
    tier: mapUnitTypeToTier(unit.unitType),
    unitType: unit.unitType,
    code: unit.code,
    parentId: unit.parentId ?? null,
    active: typeof unit.active === "boolean" ? unit.active : unit.active === 1 || unit.active === undefined,
  };
}

export type BranchTreeNode = Branch & { children: BranchTreeNode[] };

/** 조직도 트리로 만든다. parentId가 없는 것이 뿌리. */
export function buildBranchTree(branches: Branch[]): BranchTreeNode[] {
  const map = new Map<string, BranchTreeNode>();
  for (const b of branches) {
    map.set(b.id, { ...b, children: [] });
  }
  const roots: BranchTreeNode[] = [];
  for (const b of branches) {
    const node = map.get(b.id);
    if (!node) continue;
    if (b.parentId && map.has(b.parentId)) {
      map.get(b.parentId)?.children.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

/**
 * parentId 지정이 순환을 만드는지 검사한다.
 * 자기 자신이나 자기 자손을 부모로 지정하면 false.
 */
export function isValidParent(
  branches: Branch[],
  childId: string,
  nextParentId: string | null,
): boolean {
  if (nextParentId === null) return true;
  if (childId === nextParentId) return false;

  const branchMap = new Map(branches.map((b) => [b.id, b]));
  if (!branchMap.has(nextParentId)) return false;

  let currentId: string | null = nextParentId;
  const visited = new Set<string>();

  while (currentId) {
    if (currentId === childId) return false;
    if (visited.has(currentId)) break;
    visited.add(currentId);
    const parent = branchMap.get(currentId);
    currentId = parent?.parentId ?? null;
  }

  return true;
}

export const BRANCH_UI_LABELS = {
  all: "전체 지점",
  emptyHint: "(지점을 먼저 등록하세요)",
  unregistered: "지점 데이터가 등록되지 않았습니다",
  rootParent: "(최상위 / 없음)",
};

/**
 * 단위 표시 이름.
 * unitType(또는 tier)이 "headquarters"이고 이름에 "본사"가 없으면 "${name} (본사)", 아니면 name.
 */
export function unitDisplayName(unit: {
  name: string;
  unitType?: string | null;
  tier?: string | null;
}): string {
  const isHq = unit.unitType === "headquarters" || unit.tier === "headquarters";
  if (isHq && !unit.name.includes("본사")) {
    return `${unit.name} (본사)`;
  }
  return unit.name;
}
