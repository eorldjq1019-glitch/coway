---
intent: MENUFLAG1 — 개발자 기능 스위치 화면에서 관리자 사이드바 메뉴를 묶음째(전체 스위치)와 메뉴 하나씩(카드 스위치) 끄고 켤 수 있게 한다. 사장님 11-22 "메뉴 목록별 목록 세부별 끌수있는건 어디다 처박아두셨을까", "안만들었으면 빨리쫌 만들지"
risk: low
owns:
  - "customer-home/shared/adminMenuFlags.ts"
  - "customer-home/shared/adminMenuFlags.test.ts"
  - "customer-home/client/src/lib/adminMenuFlags.sync.test.ts"
  - "customer-home/shared/adminNavFlags.ts"
  - "customer-home/shared/adminNavFlags.test.ts"
  - "customer-home/shared/featureFlagWiring.ts"
  - "customer-home/shared/featureFlagWiring.test.ts"
  - "customer-home/server/db/featureFlags.ts"
  - "customer-home/server/db/featureFlagsExtra.ts"
  - "customer-home/server/featureFlags.menu.test.ts"
  - "customer-home/client/src/lib/featureFlagLabels.ts"
  - "customer-home/client/src/lib/featureFlagGroups.ts"
  - "customer-home/client/src/lib/featureFlagGroups.test.ts"
  - "customer-home/client/src/components/admin/AdminNavAccordion.tsx"
  - "customer-home/scripts/admin-qa/scenarios/flag-toggles.mjs"
  - "customer-home/_prod_batches/ADMIN_FULL_QA_20260918/expected.json"
tests_checked: "클로드가 11-22 레인 HEAD 72086e8 에서 확인: 사이드바 숨김은 shared/adminNavFlags.ts:27 isNavVisible 하나를 AdminNavAccordion.tsx:101(사이드바)·AdminApp.tsx:112(주소 차단 → AdminFeatureOffNotice '지금은 꺼져 있는 기능입니다') 두 곳이 부른다. AdminNavAccordion.tsx:55 는 NAV_FLAG_MAP 값만 FlagContext 에서 읽으므로 새 키도 읽게 고친다. 스위치 목록은 server/db/featureFlags.ts DEFAULT_FLAGS(…EXTRA_FLAGS 를 :89 에서 펼침)이고 setFeatureFlag(:157)는 DEFAULT_FLAGS 에 없는 키를 거부하므로 EXTRA_FLAGS 에 넣으면 toggle·setMany 가 바로 받는다. Firestore 문서는 끈 키만 생기므로 읽기 예산은 그대로다. publicFlags 는 비상 셧다운 때 isEmergencyExempt 가 아닌 키를 모두 false 로 내려 개발자 사이드바 메뉴가 다 사라지므로 메뉴 키를 면제한다. 화면 구역은 client/src/lib/featureFlagGroups.ts groupFlagsByCategory 가 category 로 묶고 FLAGBULK1 DevFlagGroupSection 이 묶음마다 '전체' 스위치를 그린다 — 메뉴 키 category 를 MENU_<사이드바 묶음 id> 로 주면 묶음 전체 스위치=목록별 끄기, 카드=메뉴 하나 끄기가 된다. 개수를 고정한 곳: expected.json flag-toggles 목록(scripts/check-admin-qa.mjs:29 가 판정), DEFAULT_FLAGS 길이를 고정한 시험은 없음(featureFlags.test.ts:122 toBeGreaterThan(0)). AdminNavAccordion 을 import 하는 시험: client/src/components/admin/adminNav.test.tsx, AdminNavAccordion.rp1.test.tsx, client/src/lib/adminHelp/screensContent.test.ts"
owns_source: "클로드가 11-22 레인 HEAD 72086e8 에서 직접 읽음: shared/adminNavFlags.ts(:27 `export function isNavVisible(href: string, flags: Record<string, boolean>): boolean {`, :28 `  const flagKey = NAV_FLAG_MAP[href];`), shared/featureFlagWiring.ts(:1 `export type FlagWiring = \"server\" | \"menu\" | \"client\" | \"none\";`, :27-28 flagWiringOf, :31-33 isEmergencyExempt), server/db/featureFlags.ts(:12 `  category: \"SHOWROOM\" | \"COMMERCE\" | \"AI_CTI\" | \"PARTNERS\" | \"SYSTEM\";`), server/db/featureFlagsExtra.ts(:1 `import type { FeatureFlag } from \"./featureFlags.js\";`, :3 `export const EXTRA_FLAGS: FeatureFlag[] = [`, 마지막 항목 key agent_confirm_sms, :75 `];`), client/src/lib/featureFlagLabels.ts(:22-25 formatFlagCategory), client/src/lib/featureFlagGroups.ts(:4 FLAG_CATEGORY_ORDER), client/src/components/admin/AdminNavAccordion.tsx(:5 `import { isNavVisible, NAV_FLAG_MAP } from \"@shared/adminNavFlags\";`, :55 `    for (const key of Object.values(NAV_FLAG_MAP)) {`), client/src/lib/adminNavGroups.ts(NAV_GROUPS 5묶음 25메뉴), scripts/admin-qa/scenarios/flag-toggles.mjs(:89 partnerNavCount, :176 `    id: \"flags.partnerDocUpload.offOn\",`, :191 `];`), _prod_batches/ADMIN_FULL_QA_20260918/expected.json(:167 `   \"flags.partnerDocUpload.offOn\"`)"
verify: cd customer-home && npx tsc --noEmit && npx vitest run shared/adminMenuFlags.test.ts shared/adminNavFlags.test.ts && npx vitest run shared/featureFlagWiring.test.ts server/featureFlags.menu.test.ts && npx vitest run client/src/lib/adminMenuFlags.sync.test.ts client/src/lib/featureFlagGroups.test.ts && npx vitest run client/src/lib/featureFlagLabels.test.ts scripts/check-admin-qa.test.mjs && npx vitest run client/src/components/admin/adminNav.test.tsx client/src/components/admin/AdminNavAccordion.rp1.test.tsx && npx vitest run client/src/lib/adminHelp/screensContent.test.ts && node --check scripts/admin-qa/scenarios/flag-toggles.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# MENUFLAG1 — 사이드바 메뉴를 기능 스위치로 묶음·하나씩 끄기

작업 폴더: 레인 루트 `A:/lanes/coway-menuflag1`. 경로는 `customer-home/` 기준. BOM 없는 UTF-8. 아래 자리만 바꾼다.

## 할 일

1. **새 파일 `shared/adminMenuFlags.ts`** — 아래 내용 그대로 만든다(배열 순서·글자 그대로):

```ts
// MENUFLAG1: 관리자 사이드바 메뉴를 개발자 기능 스위치에서 묶음째·하나씩 끄고 켠다(사장님 11-22).
// 첫 화면("/")과 기능 스위치 화면("/developer/features")은 끄면 되돌릴 길이 막혀 넣지 않는다.
export interface MenuFlagDef {
  key: string;
  path: string;
  label: string;
  group: string;
}

export const MENU_FLAG_GROUP_LABELS: Record<string, string> = {
  today: "업무",
  showroom: "고객 사이트",
  partners: "장팀장렌탈",
  operations: "운영 설정",
  super_admin: "개발자",
};

export const MENU_FLAG_DEFS: readonly MenuFlagDef[] = [
  { key: "menu_inbox", path: "/inbox", label: "내 상담 목록", group: "today" },
  { key: "menu_customers", path: "/customers", label: "상담 관리", group: "today" },
  { key: "menu_insights", path: "/insights", label: "상담 성과 분석", group: "today" },
  { key: "menu_store_site", path: "/store-site", label: "고객 사이트 관리", group: "showroom" },
  { key: "menu_products", path: "/products", label: "제품 관리", group: "showroom" },
  { key: "menu_growth", path: "/growth", label: "고객 혜택·추천 설정", group: "showroom" },
  { key: "menu_partner_dashboard", path: "/partner-dashboard", label: "장팀장렌탈 현황", group: "partners" },
  { key: "menu_partner_leads", path: "/partner-leads", label: "장팀장렌탈 지원자", group: "partners" },
  { key: "menu_partner_referrals", path: "/partner-referrals", label: "추천인 실적·정산", group: "partners" },
  { key: "menu_partner_hub", path: "/partner-hub", label: "장팀장렌탈 운영", group: "partners" },
  { key: "menu_overview", path: "/overview", label: "전체 지점 현황", group: "operations" },
  { key: "menu_branches", path: "/branches", label: "지점·조직 관리", group: "operations" },
  { key: "menu_approvals", path: "/approvals", label: "직원 승인·권한·2단계 인증", group: "operations" },
  { key: "menu_role_permissions", path: "/role-permissions", label: "직급별 메뉴 권한", group: "operations" },
  { key: "menu_system", path: "/system", label: "고객 문구·운영 기준", group: "operations" },
  { key: "menu_pricing_rules", path: "/pricing-rules", label: "가격 규칙", group: "operations" },
  { key: "menu_legal", path: "/legal", label: "약관 관리", group: "operations" },
  { key: "menu_marketing_consents", path: "/marketing-consents", label: "마케팅 수신 동의자", group: "operations" },
  { key: "menu_audit_logs", path: "/audit-logs", label: "감사 로그", group: "operations" },
  { key: "menu_developer_integrations", path: "/developer/integrations", label: "연동·API", group: "super_admin" },
  { key: "menu_developer_seo", path: "/developer/seo", label: "검색·SEO", group: "super_admin" },
  { key: "menu_developer_home", path: "/developer/home", label: "개발자 홈", group: "super_admin" },
  { key: "menu_developer_safety", path: "/developer/safety", label: "운영 규칙·안전", group: "super_admin" },
  { key: "menu_developer_monitoring", path: "/developer/monitoring", label: "모니터링·기록", group: "super_admin" },
];

export const MENU_FLAG_KEYS: readonly string[] = MENU_FLAG_DEFS.map((d) => d.key);
const KEY_BY_PATH = new Map(MENU_FLAG_DEFS.map((d) => [d.path, d.key] as const));

export function menuFlagKeyOf(path: string): string | undefined {
  return KEY_BY_PATH.get(path);
}

export function isMenuFlagKey(key: string): boolean {
  return MENU_FLAG_KEYS.includes(key);
}

export function menuFlagCategoryOf(group: string): `MENU_${string}` {
  return `MENU_${group}`;
}

export function menuFlagCategoryLabel(category: string): string | undefined {
  if (!category.startsWith("MENU_")) return undefined;
  const label = MENU_FLAG_GROUP_LABELS[category.slice(5)];
  return label ? `메뉴 · ${label}` : undefined;
}

export function menuFlagDescription(def: MenuFlagDef): string {
  return `관리자 사이드바의 '${def.label}' 메뉴를 모든 직급에게 숨기고, ${def.path} 주소로 들어오면 꺼진 기능 안내를 보여 줍니다. 서버 자료 요청은 막지 않습니다.`;
}

export const MENU_FLAG_DISABLED_MESSAGE = "이 메뉴는 개발자 기능 스위치에서 꺼져 있습니다.";
```

2. **새 시험 `shared/adminMenuFlags.test.ts`** — 아래 내용 그대로:

```ts
import { describe, expect, it } from "vitest";
import { MENU_FLAG_DEFS, MENU_FLAG_KEYS, isMenuFlagKey, menuFlagCategoryLabel, menuFlagKeyOf } from "./adminMenuFlags";

describe("MENUFLAG1 adminMenuFlags", () => {
  it("키는 menu_ 로 시작하고 24개이며 겹치지 않는다", () => {
    expect(MENU_FLAG_DEFS).toHaveLength(24);
    expect(new Set(MENU_FLAG_KEYS).size).toBe(24);
    for (const k of MENU_FLAG_KEYS) expect(k).toMatch(/^menu_[a-z_]+$/);
  });
  it("주소로 키를 찾고, 첫 화면과 기능 스위치 화면은 키가 없다", () => {
    expect(menuFlagKeyOf("/partner-dashboard")).toBe("menu_partner_dashboard");
    expect(menuFlagKeyOf("/inbox")).toBe("menu_inbox");
    expect(menuFlagKeyOf("/")).toBeUndefined();
    expect(menuFlagKeyOf("/developer/features")).toBeUndefined();
  });
  it("분류 이름표", () => {
    expect(menuFlagCategoryLabel("MENU_partners")).toBe("메뉴 · 장팀장렌탈");
    expect(menuFlagCategoryLabel("MENU_super_admin")).toBe("메뉴 · 개발자");
    expect(menuFlagCategoryLabel("SYSTEM")).toBeUndefined();
    expect(menuFlagCategoryLabel("MENU_nope")).toBeUndefined();
  });
  it("메뉴 키 판별", () => {
    expect(isMenuFlagKey("menu_inbox")).toBe(true);
    expect(isMenuFlagKey("partner_recruiting")).toBe(false);
  });
});
```

3. **새 시험 `client/src/lib/adminMenuFlags.sync.test.ts`** — 사이드바 목록과 스위치 목록이 어긋나면 실패한다. 아래 내용 그대로:

```ts
import { describe, expect, it } from "vitest";
import { NAV_GROUPS } from "./adminNavGroups";
import { ADMIN_BASE } from "./adminPath";
import { MENU_FLAG_DEFS } from "@shared/adminMenuFlags";

const EXCLUDED = ["/", "/developer/features"];

describe("MENUFLAG1 사이드바와 메뉴 스위치 목록 정렬", () => {
  it("사이드바 메뉴마다 스위치가 하나씩 있고 주소·이름·묶음·순서가 같다", () => {
    const navItems = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ path: i.href.slice(ADMIN_BASE.length) || "/", label: i.label, group: g.id })));
    const expected = navItems.filter((i) => !EXCLUDED.includes(i.path));
    expect(MENU_FLAG_DEFS.map((d) => ({ path: d.path, label: d.label, group: d.group }))).toEqual(expected);
  });
});
```

4. **`shared/adminNavFlags.ts`** — 맨 위 주석 블록(`/**` … `*/`, :1-5) 바로 **뒤** 빈 줄 자리에 `import { menuFlagKeyOf } from "./adminMenuFlags.js";` 한 줄을 넣는다. 그리고 `isNavVisible` 함수(:27) 안 첫 줄 `  const flagKey = NAV_FLAG_MAP[href];`(:28) 바로 **앞**에 다음 두 줄을 넣는다:
```ts
  const menuKey = menuFlagKeyOf(href);
  if (menuKey && flags[menuKey] === false) return false;
```
나머지 줄(NAV_FLAG_MAP 내용, 주석, 아래 세 줄)은 그대로 둔다.

5. **`shared/adminNavFlags.test.ts`** — 마지막 시험 `it("FLAGGATE1: ai_callcenter 꺼짐 → /callcenter 만 숨김", …)` 의 닫는 `  });` 바로 **뒤**, 파일 끝 `});` **앞**에 아래 시험을 넣는다:
```ts
  it("MENUFLAG1: 메뉴 스위치가 꺼지면 그 메뉴만 숨김", () => {
    expect(isNavVisible("/inbox", { menu_inbox: false })).toBe(false);
    expect(isNavVisible("/inbox", { menu_inbox: true })).toBe(true);
    expect(isNavVisible("/inbox", {})).toBe(true);
    expect(isNavVisible("/customers", { menu_inbox: false })).toBe(true);
    expect(isNavVisible("/", { menu_inbox: false })).toBe(true);
    expect(isNavVisible("/partner-dashboard", { partner_recruiting: true, menu_partner_dashboard: false })).toBe(false);
    expect(isNavVisible("/partner-leads", { partner_recruiting: true, menu_partner_dashboard: false })).toBe(true);
  });
```

6. **`shared/featureFlagWiring.ts`** — :1 `export type FlagWiring = …;` 줄 바로 **앞**에 `import { isMenuFlagKey } from "./adminMenuFlags.js";` 와 빈 줄 하나를 넣는다. `flagWiringOf` 안의 `  return FLAG_WIRING[key] ?? "none";` 를 `  return FLAG_WIRING[key] ?? (isMenuFlagKey(key) ? "menu" : "none");` 로 바꾼다. `isEmergencyExempt` 안의 `  return EMERGENCY_EXEMPT_FLAGS.includes(key);` 를 `  return EMERGENCY_EXEMPT_FLAGS.includes(key) || isMenuFlagKey(key);` 로 바꾼다. FLAG_WIRING 표·라벨·EMERGENCY_EXEMPT_FLAGS 배열은 그대로 둔다.

7. **`shared/featureFlagWiring.test.ts`** — :2 `import { FLAG_WIRING_LABEL, flagWiringOf } from "./featureFlagWiring";` 를 `import { FLAG_WIRING_LABEL, flagWiringOf, isEmergencyExempt } from "./featureFlagWiring";` 로 바꾼다. 마지막 시험 `it("ADMTXT1: …", async () => { … });` 의 닫는 `  });` 바로 **뒤**, 파일 끝 `});` **앞**에 아래 시험을 넣는다. 기존 시험 이름·단언은 그대로 둔다.
```ts
  it("MENUFLAG1: 메뉴 키는 menu 연결이고 비상 셧다운에서 면제", () => {
    expect(flagWiringOf("menu_inbox")).toBe("menu");
    expect(flagWiringOf("menu_partner_dashboard")).toBe("menu");
    expect(isEmergencyExempt("menu_inbox")).toBe(true);
    expect(isEmergencyExempt("online_quote")).toBe(true);
    expect(isEmergencyExempt("sms_send")).toBe(false);
  });
```

8. **`server/db/featureFlags.ts`** — :12 줄 `  category: "SHOWROOM" | "COMMERCE" | "AI_CTI" | "PARTNERS" | "SYSTEM";` 를 같은 한 줄로 `` category: "SHOWROOM" | "COMMERCE" | "AI_CTI" | "PARTNERS" | "SYSTEM" | `MENU_${string}`; `` 로 바꾼다(앞 공백 두 칸 유지). 이 파일의 다른 줄은 바꾸지 않는다(줄 수 그대로).

9. **`server/db/featureFlagsExtra.ts`** — :1 `import type { FeatureFlag } from "./featureFlags.js";` 바로 **뒤**에 아래를 넣는다(:3 `export const EXTRA_FLAGS` 보다 앞에 오게):
```ts
import { MENU_FLAG_DEFS, MENU_FLAG_DISABLED_MESSAGE, menuFlagCategoryOf, menuFlagDescription } from "../../shared/adminMenuFlags.js";

// MENUFLAG1: 사이드바 메뉴 스위치(기본 켜짐, 관리자 화면 전용).
export const MENU_FLAGS: FeatureFlag[] = MENU_FLAG_DEFS.map((d) => ({
  key: d.key,
  name: `${d.label} 메뉴`,
  description: menuFlagDescription(d),
  category: menuFlagCategoryOf(d.group),
  isEnabled: true,
  disabledMessage: MENU_FLAG_DISABLED_MESSAGE,
  targetScope: "ADMIN_ONLY",
  updatedBy: "system",
  updatedAt: new Date(),
}));
```
그리고 EXTRA_FLAGS 배열 마지막 항목(key `agent_confirm_sms`)의 닫는 `  },` 바로 **뒤**, 배열 끝 `];` **앞**에 `  ...MENU_FLAGS,` 한 줄을 넣는다. 기존 항목은 그대로 둔다.

10. **새 시험 `server/featureFlags.menu.test.ts`** — 아래 내용 그대로:
```ts
import { describe, expect, it } from "vitest";
import { EXTRA_FLAGS, MENU_FLAGS } from "./db/featureFlagsExtra.js";

describe("MENUFLAG1 메뉴 스위치 기본값", () => {
  it("24개 모두 기본 켜짐·관리자 전용·MENU_ 분류이고 EXTRA_FLAGS 에 들어 있다", () => {
    expect(MENU_FLAGS).toHaveLength(24);
    const extraKeys = EXTRA_FLAGS.map((f) => f.key);
    for (const f of MENU_FLAGS) {
      expect(f.isEnabled).toBe(true);
      expect(f.targetScope).toBe("ADMIN_ONLY");
      expect(f.category.startsWith("MENU_")).toBe(true);
      expect(extraKeys).toContain(f.key);
    }
  });
  it("현황 메뉴 스위치 이름·분류", () => {
    const f = MENU_FLAGS.find((x) => x.key === "menu_partner_dashboard");
    expect(f?.name).toBe("장팀장렌탈 현황 메뉴");
    expect(f?.category).toBe("MENU_partners");
  });
});
```

11. **`client/src/lib/featureFlagLabels.ts`** — 파일 맨 위(:1 `export const FEATURE_FLAG_CATEGORY_LABELS` 앞)에 `import { menuFlagCategoryLabel } from "@shared/adminMenuFlags";` 와 빈 줄 하나를 넣는다. `formatFlagCategory` 안의 `  return FEATURE_FLAG_CATEGORY_LABELS[category] ?? category;` 를 `  return FEATURE_FLAG_CATEGORY_LABELS[category] ?? menuFlagCategoryLabel(category) ?? category;` 로 바꾼다.

12. **`client/src/lib/featureFlagGroups.ts`** — :4 `export const FLAG_CATEGORY_ORDER: readonly string[] = ["COMMERCE", "AI_CTI", "PARTNERS", "SHOWROOM", "SYSTEM"];` 를 `export const FLAG_CATEGORY_ORDER: readonly string[] = ["COMMERCE", "AI_CTI", "PARTNERS", "SHOWROOM", "SYSTEM", "MENU_today", "MENU_showroom", "MENU_partners", "MENU_operations", "MENU_super_admin"];` 로 바꾼다. 다른 줄은 그대로.

13. **`client/src/lib/featureFlagGroups.test.ts`** — `describe("FLAGGROUP1 groupFlagsByCategory", …)` 안 마지막 시험 `it("returns empty array for empty input and preserves total item count", …)` 의 닫는 `  });` 바로 **뒤**(그 describe 의 닫는 `});` **앞**)에 아래 시험을 넣는다. 기존 시험은 그대로 둔다.
```ts
  it("MENUFLAG1: puts menu groups after the five feature groups in sidebar order with 메뉴 labels", () => {
    const groups = groupFlagsByCategory([{ category: "MENU_partners" }, { category: "SYSTEM" }, { category: "MENU_today" }]);
    expect(groups.map((g) => g.category)).toEqual(["SYSTEM", "MENU_today", "MENU_partners"]);
    expect(groups.map((g) => g.label)).toEqual(["시스템", "메뉴 · 업무", "메뉴 · 장팀장렌탈"]);
  });
```

14. **`client/src/components/admin/AdminNavAccordion.tsx`** — :5 `import { isNavVisible, NAV_FLAG_MAP } from "@shared/adminNavFlags";` 바로 **뒤**에 `import { MENU_FLAG_KEYS } from "@shared/adminMenuFlags";` 한 줄을 넣는다. :55 `    for (const key of Object.values(NAV_FLAG_MAP)) {` 를 `    for (const key of [...Object.values(NAV_FLAG_MAP), ...MENU_FLAG_KEYS]) {` 로 바꾼다. 다른 줄은 그대로.

15. **`scripts/admin-qa/scenarios/flag-toggles.mjs`** — 마지막 시나리오(`    id: "flags.partnerDocUpload.offOn",` 로 시작하는 객체)의 닫는 `  },` 바로 **뒤**, 배열 끝 `];` **앞**에 아래 객체를 넣는다:
```js
  {
    id: "flags.menuItem.offOn",
    mode: "ui",
    page: `${ADMIN_BASE}/partner-dashboard`,
    run: (ctx) => withFlag(ctx, "menu_partner_dashboard",
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const nav = await partnerNavCount(page);
        if (nav !== PARTNER_NAV.length - 1) fail(`현황 메뉴만 꺼졌는데 장팀장렌탈 메뉴가 ${nav}개 보임`);
        await gotoAdmin(page, base, "/partner-dashboard");
        if (!(await bodyHas(page, OFF_TEXT))) fail("/partner-dashboard 꺼짐인데 안내 화면이 안 나옴");
        await gotoAdmin(page, base, "/partner-leads");
        if (await bodyHas(page, OFF_TEXT)) fail("/partner-leads 는 켜짐인데 안내 화면이 나옴");
        return { nav };
      },
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const nav = await partnerNavCount(page);
        if (nav !== PARTNER_NAV.length) fail(`현황 메뉴 켜짐인데 장팀장렌탈 메뉴가 ${nav}개만 보임`);
        await gotoAdmin(page, base, "/partner-dashboard");
        if (await bodyHas(page, OFF_TEXT)) fail("/partner-dashboard 켜짐인데 안내 화면이 나옴");
        return { nav };
      }, "president"),
  },
```

16. **`_prod_batches/ADMIN_FULL_QA_20260918/expected.json`** — :167 줄 `   "flags.partnerDocUpload.offOn"` 끝에 쉼표를 붙이고, 그 바로 **뒤**에 같은 들여쓰기로 `   "flags.menuItem.offOn"` 한 줄을 넣는다. 다른 줄은 그대로.

17. verify 실행 후 커밋(이 줄 그대로):
git commit -m "feat(coway-admin): MENUFLAG1 기능 스위치에서 사이드바 메뉴를 묶음째·하나씩 끄기(메뉴 24개, 첫 화면·기능 스위치 화면 제외)"

## 허용
- 위 16개 파일의 위 자리만 바꾸고, 새 파일 4개(adminMenuFlags.ts, adminMenuFlags.test.ts, adminMenuFlags.sync.test.ts, featureFlags.menu.test.ts)를 위 내용으로 만드는 것. 기존 시험에는 시험을 더하기만 한다.

## 금지
- 기존 시험 이름·단언 삭제·완화, 기존 스위치(DEFAULT_FLAGS·EXTRA_FLAGS 기존 항목) 값 변경, `server/db/featureFlags.ts` 의 :12 밖 수정, AdminApp.tsx·AdminDeveloperConsole.tsx·DevFlagGroupSection.tsx 수정, 첫 화면("/")·"/developer/features" 를 목록에 넣는 것. 기준 자리: `shared/adminNavFlags.ts:28`, `shared/featureFlagWiring.ts:1`, `server/db/featureFlags.ts:12`, `server/db/featureFlagsExtra.ts:1`, `client/src/lib/featureFlagGroups.ts:4`, `client/src/components/admin/AdminNavAccordion.tsx:55`, `scripts/admin-qa/scenarios/flag-toggles.mjs:191`, `_prod_batches/ADMIN_FULL_QA_20260918/expected.json:167`.
