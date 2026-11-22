---
intent: MENUFLAG2 — 기능 스위치에서 첫 화면 "오늘 지점 현황"도 끌 수 있게 하고(끄면 그 사람에게 보이는 첫 메뉴로 보냄), 왼쪽 메뉴 묶음(업무·고객 사이트·장팀장렌탈·운영 설정·개발자)을 펼치거나 접은 상태를 브라우저에 기억한다(사장님 11-22 "오늘지점현황은 못꺼? 지금 장팀장렌탈밖에 못써서", "목록들 펼쳐놓을지 닫아놓을지 설정할수도있게" → 왼쪽 메뉴 묶음)
risk: medium
owns:
  - "customer-home/shared/adminMenuFlags.ts"
  - "customer-home/shared/adminMenuFlags.test.ts"
  - "customer-home/shared/adminNavFlags.test.ts"
  - "customer-home/server/featureFlags.menu.test.ts"
  - "customer-home/client/src/lib/adminMenuFlags.sync.test.ts"
  - "customer-home/client/src/lib/adminNavVisibility.ts"
  - "customer-home/client/src/lib/adminNavVisibility.test.ts"
  - "customer-home/client/src/lib/navOpenStore.ts"
  - "customer-home/client/src/lib/navOpenStore.test.ts"
  - "customer-home/client/src/components/admin/AdminNavAccordion.tsx"
  - "customer-home/client/src/components/admin/AdminNavAccordion.rp1.test.tsx"
  - "customer-home/client/src/pages/AdminHomeRoute.tsx"
  - "customer-home/client/src/AdminApp.tsx"
  - "customer-home/scripts/admin-qa/scenarios/flag-toggles.mjs"
tests_checked: "클로드가 11-22 레인 HEAD 89737de 에서 확인. 메뉴 스위치 목록 MENU_FLAG_DEFS 를 세거나 비교하는 시험은 shared/adminMenuFlags.test.ts 6-7줄(24개)·10-14줄(첫 화면 키 없음), client/src/lib/adminMenuFlags.sync.test.ts 6줄(EXCLUDED), server/featureFlags.menu.test.ts 6줄(24개) 셋뿐이다. shared/featureFlagWiring.test.ts 는 menu_ 접두어만 보므로 그대로 통과한다. 서버 기본값 server/db/featureFlagsExtra.ts 5줄은 MENU_FLAG_DEFS 를 그대로 펼치므로 고칠 필요 없다. AdminNavAccordion 을 그리는 시험은 AdminNavAccordion.rp1.test.tsx, adminNav.test.tsx, px3.test.tsx, AdminShell.roleLabel.test.tsx, AdminShellIntegration.test.tsx 다섯이고 그룹 머리를 누르는 것은 rp1 하나다. AdminApp.tsx 원문을 읽는 검사는 client/src/lib/adminNav.test.ts 76줄 정규식(path=ADMIN_BASE 인식), client/src/lib/adminAppRoutes.test.ts, AdminOpsDashboard.test.tsx 237-259줄, rd1.operationsMoved.test.tsx 124줄, scripts/check-rbac-parity.mjs 54-79줄(같은 줄의 menuId 로 직급을 읽음 — 첫 화면 줄에 menuId 글자가 남아야 한다)이다. 관리자 QA 시나리오 flag-toggles.mjs 89-97줄 partnerNavCount 는 장팀장렌탈 머리를 무조건 눌러서, 펼침 기억이 생기면 이미 열린 묶음을 닫아 0개로 센다. 관리자 TSX 한글 리터럴 래칫 check-i18n 은 현재 2081/2081 이라 TSX 에 한글을 새로 넣으면 실패한다. 도움말 원본 해시(adminHelp screens sourceFiles)는 이번에 고치는 파일을 하나도 담지 않는다."
owns_source: "클로드가 11-22 레인 HEAD 89737de 에서 직접 읽음: shared/adminMenuFlags.ts(1-2줄 머리 주석, 23줄 MENU_FLAG_DEFS 시작, 24줄 menu_inbox), shared/adminNavFlags.ts(isNavVisible 은 menuFlagKeyOf 로 주소의 키를 찾음), client/src/lib/adminNavGroups.ts(40-47줄 today 묶음, 42줄 오늘 지점 현황 href ADMIN_BASE menuId dashboard, 49 showroom, 57 partners, 66 operations, 80 super_admin, 86줄 기능 스위치 항목), AdminNavAccordion.tsx 197줄(1-17줄 import, 19줄 다시 내보내기, 54-60줄 flagRecord, 61-62줄 userRank, 66-72줄 openGroups 초기값, 74-78줄 NAVOPEN1, 80-82줄 toggleGroup, 87-105줄 filteredGroups), AdminApp.tsx 156줄(18줄 AdminDashboard lazy, 46-47줄 AdminProtected·AdminFeatureOffNotice lazy, 63줄 첫 화면 Route, 113-114줄 subPath·featureOff, 136줄 꺼짐 안내 분기), client/src/pages/AdminShell.tsx 39줄 trpc.admin.me·47줄 role, client/src/pages/AdminRoleGate.tsx 118-131줄(menuId 없으면 minRole 만 봄), client/src/contexts/FlagContext.tsx(모르는 키는 켜짐), flag-toggles.mjs 217줄(20-29줄 fail·url·gotoAdmin, 89-97줄 partnerNavCount, 191-216줄 flags.menuItem.offOn)"
verify: cd customer-home && npx tsc --noEmit && npx vitest run shared/adminMenuFlags.test.ts shared/adminNavFlags.test.ts server/featureFlags.menu.test.ts client/src/lib/adminMenuFlags.sync.test.ts client/src/lib/adminNavVisibility.test.ts client/src/lib/navOpenStore.test.ts client/src/components/admin/AdminNavAccordion.rp1.test.tsx client/src/components/admin/adminNav.test.tsx client/src/components/admin/px3.test.tsx client/src/pages/AdminShell.roleLabel.test.tsx client/src/pages/AdminShellIntegration.test.tsx client/src/lib/adminNav.test.ts client/src/lib/adminAppRoutes.test.ts client/src/pages/rd1.operationsMoved.test.tsx client/src/AdminApp.remount.test.tsx client/src/lib/adminPolling.test.ts client/src/lib/adminHelp/screensContent.test.ts client/src/pages/AdminOpsDashboard.test.tsx server/adminLoading.test.ts && npx vitest run scripts/check-rbac-parity.test.mjs scripts/check-admin-qa.test.mjs && node scripts/check-rbac-parity.mjs && node scripts/check-i18n.mjs && node scripts/check-admin-help.mjs && node --check scripts/admin-qa/scenarios/flag-toggles.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# MENUFLAG2 — 첫 화면 스위치 + 왼쪽 메뉴 묶음 펼침 기억

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`. 아래 경로는 `customer-home/` 기준. 모든 파일은 BOM 없는 UTF-8, `.ts`·`.tsx` 는 200줄 이하.

**한글 규칙**: `.tsx` 파일(AdminHomeRoute.tsx·AdminNavAccordion.tsx·AdminApp.tsx)에는 한글 글자를 새로 넣지 않는다(주석 포함). 시험 파일(`*.test.ts`·`*.test.tsx`)과 `.ts`·`.mjs` 에는 한글을 써도 된다.

**바꾸지 않는 것(금지)**: `shared/adminNavFlags.ts`, `client/src/lib/adminNavGroups.ts`, `server/` 아래 시험 아닌 파일, `AdminRoleGate.tsx`, `AdminFeatureOffNotice.tsx`, `AdminDashboard.tsx` 는 열어보기만 하고 고치지 않는다. 기존 시험의 단언을 지우거나 느슨하게 바꾸지 않는다 — 이 계약이 아래에 적은 숫자·이름 바꿈(24→25, 첫 화면 키, EXCLUDED)만 허용한다. 서버 API 를 스위치로 막지 않는다(메뉴 스위치는 화면만 숨긴다).

## 할 일

### 1. 실패하는 시험 먼저

**1-a. `shared/adminMenuFlags.test.ts`**
- 5줄 시험 이름 `"키는 menu_ 로 시작하고 24개이며 겹치지 않는다"` → `"키는 menu_ 로 시작하고 25개이며 겹치지 않는다"`.
- 6줄 `toHaveLength(24)` → `toHaveLength(25)`, 7줄 `.toBe(24)` → `.toBe(25)`.
- 10줄 시험 이름 → `"주소로 키를 찾고, 첫 화면은 menu_dashboard, 기능 스위치 화면은 키가 없다"`.
- 13줄 `expect(menuFlagKeyOf("/")).toBeUndefined();` → `expect(menuFlagKeyOf("/")).toBe("menu_dashboard");`
- 14줄(기능 스위치 화면 undefined)은 그대로 둔다.

**1-b. `client/src/lib/adminMenuFlags.sync.test.ts`** 6줄 → `const EXCLUDED = ["/developer/features"];`

**1-c. `server/featureFlags.menu.test.ts`** 5줄 시험 이름의 `24개` → `25개`, 6줄 `toHaveLength(24)` → `toHaveLength(25)`.

**1-d. `shared/adminNavFlags.test.ts`** 62줄(MENUFLAG1 시험을 닫는 `});`) 바로 뒤, 63줄 describe 를 닫는 `});` 앞에 넣는다:

```ts
  it("MENUFLAG2: menu_dashboard 꺼짐 → 첫 화면만 숨김", () => {
    expect(isNavVisible("/", { menu_dashboard: false })).toBe(false);
    expect(isNavVisible("/", { menu_dashboard: true })).toBe(true);
    expect(isNavVisible("/inbox", { menu_dashboard: false })).toBe(true);
  });
```

**1-e. 새 파일 `client/src/lib/adminNavVisibility.test.ts`** — 그대로 만든다:

```ts
import { describe, expect, it } from "vitest";
import { MENU_FLAG_KEYS } from "@shared/adminMenuFlags";
import { adminPath } from "./adminPath";
import { buildNavFlagRecord, firstVisibleNavHref, visibleNavGroups } from "./adminNavVisibility";

const allOff = Object.fromEntries(MENU_FLAG_KEYS.map((k) => [k, false]));
const todayOff = { menu_dashboard: false, menu_inbox: false, menu_customers: false, menu_insights: false };
const showroomOff = { menu_store_site: false, menu_products: false, menu_growth: false };

describe("MENUFLAG2 adminNavVisibility", () => {
  it("buildNavFlagRecord: 메뉴 키와 기능 키를 모두 담는다", () => {
    const rec = buildNavFlagRecord((k) => k !== "menu_inbox");
    expect(rec.menu_inbox).toBe(false);
    expect(rec.menu_dashboard).toBe(true);
    expect(rec.partner_recruiting).toBe(true);
  });

  it("visibleNavGroups: 개발자 묶음은 super_admin 에게만", () => {
    expect(visibleNavGroups("president", undefined, {}).map((g) => g.id)).toEqual(["today", "showroom", "partners", "operations"]);
    expect(visibleNavGroups("super_admin", undefined, {}).map((g) => g.id)).toContain("super_admin");
  });

  it("visibleNavGroups: 꺼진 메뉴는 빠지고 빈 묶음은 사라진다", () => {
    const ids = visibleNavGroups("president", undefined, { ...todayOff }).map((g) => g.id);
    expect(ids).not.toContain("today");
  });

  it("firstVisibleNavHref: 첫 화면만 꺼지면 내 상담 목록", () => {
    expect(firstVisibleNavHref("president", undefined, { menu_dashboard: false })).toBe(adminPath("/inbox"));
  });

  it("firstVisibleNavHref: 업무 묶음이 다 꺼지면 다음 묶음 첫 메뉴", () => {
    expect(firstVisibleNavHref("president", undefined, { ...todayOff })).toBe(adminPath("/store-site"));
    expect(firstVisibleNavHref("president", undefined, { ...todayOff, ...showroomOff })).toBe(adminPath("/partner-dashboard"));
  });

  it("firstVisibleNavHref: 직급이 못 보는 묶음은 건너뛴다", () => {
    expect(firstVisibleNavHref("agent", undefined, { ...todayOff })).toBe(adminPath("/partner-dashboard"));
  });

  it("firstVisibleNavHref: 직급별 메뉴 권한(menuGrants)을 따른다", () => {
    expect(firstVisibleNavHref("agent", { partnerLeads: true }, { menu_dashboard: false })).toBe(adminPath("/partner-leads"));
  });

  it("firstVisibleNavHref: 다 꺼지면 super_admin 은 기능 스위치 화면, 그 밖은 null", () => {
    expect(firstVisibleNavHref("super_admin", undefined, allOff)).toBe(adminPath("/developer/features"));
    expect(firstVisibleNavHref("president", undefined, allOff)).toBeNull();
  });

  it("firstVisibleNavHref: 첫 화면이 켜져 있어도 첫 화면 주소는 돌려주지 않는다", () => {
    expect(firstVisibleNavHref("president", undefined, {})).toBe(adminPath("/inbox"));
  });
});
```

**1-f. 새 파일 `client/src/lib/navOpenStore.test.ts`** — 그대로 만든다:

```ts
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NAV_OPEN_KEY, readNavOpen, writeNavOpen } from "./navOpenStore";

describe("MENUFLAG2 navOpenStore", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("저장한 것이 없으면 빈 객체", () => {
    expect(readNavOpen()).toEqual({});
  });

  it("묶음마다 펼침 여부를 저장하고 읽는다", () => {
    writeNavOpen("partners", true);
    writeNavOpen("today", false);
    expect(readNavOpen()).toEqual({ partners: true, today: false });
    writeNavOpen("partners", false);
    expect(readNavOpen()).toEqual({ partners: false, today: false });
  });

  it("깨진 값·배열·참거짓 아닌 값은 버린다", () => {
    localStorage.setItem(NAV_OPEN_KEY, "{broken");
    expect(readNavOpen()).toEqual({});
    localStorage.setItem(NAV_OPEN_KEY, "[true]");
    expect(readNavOpen()).toEqual({});
    localStorage.setItem(NAV_OPEN_KEY, JSON.stringify({ a: true, b: "yes", c: 1 }));
    expect(readNavOpen()).toEqual({ a: true });
  });

  it("저장소가 막혀도 오류를 내지 않는다", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(readNavOpen()).toEqual({});
    expect(() => writeNavOpen("today", true)).not.toThrow();
  });
});
```

**1-g. `client/src/components/admin/AdminNavAccordion.rp1.test.tsx`**
- 4줄 import 를 `import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";` 로 바꾼다.
- 11-13줄 `afterEach(() => { cleanup(); });` 블록 바로 뒤에 넣는다:

```tsx
  beforeEach(() => {
    localStorage.clear();
  });
```

- 파일 맨 끝 describe 를 닫는 `});`(162줄) 바로 앞, NAVOPEN1 "다른 그룹 화면으로 옮기면" 시험이 끝난 뒤에 넣는다:

```tsx
  it("MENUFLAG2: 묶음을 펼치거나 접은 상태가 다시 열어도 남는다", () => {
    const view = () => (
      <AdminNavAccordion currentPath={adminPath("/partner-dashboard")} userRole="president" onNavigate={vi.fn()} />
    );
    renderWithFlag(view());
    expect(screen.queryByText("제품 관리")).toBeNull();
    expect(screen.getByText("내 상담 목록")).toBeDefined();
    fireEvent.click(screen.getByText("고객 사이트"));
    fireEvent.click(screen.getByText("업무"));
    cleanup();
    renderWithFlag(view());
    expect(screen.getByText("제품 관리")).toBeDefined();
    expect(screen.queryByText("내 상담 목록")).toBeNull();
  });

  it("MENUFLAG2: 저장한 것이 없으면 예전처럼 업무와 지금 화면 묶음만 펼친다", () => {
    renderWithFlag(
      <AdminNavAccordion currentPath={adminPath("/partner-dashboard")} userRole="president" onNavigate={vi.fn()} />
    );
    expect(screen.getByText("내 상담 목록")).toBeDefined();
    expect(screen.getByText("장팀장렌탈 지원자")).toBeDefined();
    expect(screen.queryByText("제품 관리")).toBeNull();
    expect(screen.queryByText("가격 규칙")).toBeNull();
  });
```

### 2. `shared/adminMenuFlags.ts` — 첫 화면 스위치 추가

- 1-2줄 머리 주석을 아래 두 줄로 바꾼다:

```ts
// MENUFLAG1: 관리자 사이드바 메뉴를 개발자 기능 스위치에서 묶음째·하나씩 끄고 켠다(사장님 11-22).
// 기능 스위치 화면("/developer/features")은 끄면 되돌릴 길이 막혀 넣지 않는다. 첫 화면("/")은 끄면 보이는 첫 메뉴로 보낸다(MENUFLAG2).
```

- 24줄 `{ key: "menu_inbox", ... }` 바로 앞(MENU_FLAG_DEFS 배열의 첫 원소)에 한 줄 넣는다:

```ts
  { key: "menu_dashboard", path: "/", label: "오늘 지점 현황", group: "today" },
```

다른 줄은 바꾸지 않는다.

### 3. 새 파일 `client/src/lib/adminNavVisibility.ts`

AdminNavAccordion.tsx 87-105줄의 직급·권한·스위치 거르기를 그대로 옮긴 순수 함수다. 그대로 만든다:

```ts
import { normalizeRole } from "@shared/roles";
import { isNavVisible, NAV_FLAG_MAP } from "@shared/adminNavFlags";
import { MENU_FLAG_KEYS } from "@shared/adminMenuFlags";
import { ADMIN_BASE } from "./adminPath";
import { NAV_GROUPS, ROLE_RANK, type NavGroup, type NavItem } from "./adminNavGroups";

// MENUFLAG2: 사이드바와 첫 화면 이동이 같은 규칙으로 "이 사람에게 보이는 메뉴"를 고른다.
export type VisibleNavGroup = NavGroup & { visibleItems: NavItem[] };

export function buildNavFlagRecord(isEnabled: (key: string) => boolean): Record<string, boolean> {
  const rec: Record<string, boolean> = {};
  for (const key of [...Object.values(NAV_FLAG_MAP), ...MENU_FLAG_KEYS]) rec[key] = isEnabled(key);
  return rec;
}

export function visibleNavGroups(
  userRole: string,
  menuGrants: Record<string, boolean> | undefined,
  flags: Record<string, boolean>,
): VisibleNavGroup[] {
  const userRank = ROLE_RANK[normalizeRole(userRole)] ?? 0;
  return NAV_GROUPS.map((group) => {
    if (group.id === "super_admin" && userRank < (ROLE_RANK.super_admin ?? 5)) {
      return { ...group, visibleItems: [] };
    }
    const visibleItems = group.items
      .filter((item) => {
        if (menuGrants && typeof menuGrants === "object" && item.menuId) return menuGrants[item.menuId] === true;
        return userRank >= (ROLE_RANK[item.minRole] ?? 0);
      })
      .filter((item) => isNavVisible(item.href.slice(ADMIN_BASE.length) || "/", flags));
    return { ...group, visibleItems };
  }).filter((g) => g.visibleItems.length > 0);
}

export function firstVisibleNavHref(
  userRole: string,
  menuGrants: Record<string, boolean> | undefined,
  flags: Record<string, boolean>,
): string | null {
  for (const group of visibleNavGroups(userRole, menuGrants, flags)) {
    const item = group.visibleItems.find((i) => i.href !== ADMIN_BASE);
    if (item) return item.href;
  }
  return null;
}
```

`normalizeRole` 의 반환값으로 `ROLE_RANK` 를 찾는 방식은 AdminNavAccordion.tsx 61-62줄과 같다. tsc 가 `ROLE_RANK[normalizeRole(userRole)]` 의 키 타입을 거부하면 61-62줄과 똑같이 `const normalized = normalizeRole(userRole);` 을 따로 두고 `ROLE_RANK[normalized]` 로 쓴다(61-62줄이 지금 tsc 를 통과하는 형태다).

### 4. 새 파일 `client/src/lib/navOpenStore.ts`

그대로 만든다:

```ts
// MENUFLAG2: 왼쪽 메뉴 묶음을 펼치거나 접은 상태를 이 브라우저에 기억한다. 저장소가 막히면 기억 없이 기본값으로 돈다.
export const NAV_OPEN_KEY = "coway-admin-nav-open";

export function readNavOpen(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(NAV_OPEN_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, v]) => typeof v === "boolean")) as Record<string, boolean>;
  } catch {
    return {};
  }
}

export function writeNavOpen(groupId: string, open: boolean): void {
  try {
    localStorage.setItem(NAV_OPEN_KEY, JSON.stringify({ ...readNavOpen(), [groupId]: open }));
  } catch {
    // 저장소가 막힌 브라우저: 기억하지 않는다
  }
}
```

### 5. `client/src/components/admin/AdminNavAccordion.tsx`

- import 정리(1-17줄):
  - 4줄 `import { normalizeRole } from "@shared/roles";` 삭제.
  - 5줄 `import { isNavVisible, NAV_FLAG_MAP } from "@shared/adminNavFlags";` 삭제.
  - 6줄 `import { MENU_FLAG_KEYS } from "@shared/adminMenuFlags";` 삭제.
  - 15줄 `} from "@/lib/adminNavGroups";` 다음 줄에 두 줄 추가:
    `import { buildNavFlagRecord, visibleNavGroups } from "@/lib/adminNavVisibility";`
    `import { readNavOpen, writeNavOpen } from "@/lib/navOpenStore";`
  - 9-15줄 adminNavGroups import 와 19줄 다시 내보내기는 그대로 둔다(ROLE_RANK·NAV_GROUPS 를 다른 파일이 이 파일에서 가져간다).
- 54-60줄 flagRecord 를 아래로 바꾼다:

```tsx
  const flagRecord = useMemo(() => buildNavFlagRecord(isFlagEnabled), [isFlagEnabled]);
```

- 61-62줄(`const normalized = ...`, `const userRank = ...`) 삭제.
- 66-72줄 openGroups 초기값을 아래로 바꾼다(저장값이 있으면 저장값, 없으면 예전 기본값):

```tsx
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const saved = readNavOpen();
    const init: Record<string, boolean> = {};
    for (const g of NAV_GROUPS) {
      init[g.id] = saved[g.id] ?? (g.id === "today" || g.items.some((i) => i.href === effectivePath));
    }
    return init;
  });
```

- 74-78줄 NAVOPEN1 useEffect 는 그대로 둔다(화면을 옮기면 그 화면 묶음을 펼친다 — 저장하지 않는다).
- 80-82줄 toggleGroup 을 아래로 바꾼다(사용자가 누른 것만 저장):

```tsx
  const toggleGroup = (id: string) => {
    const next = !openGroups[id];
    writeNavOpen(id, next);
    setOpenGroups((prev) => ({ ...prev, [id]: next }));
  };
```

- 87-105줄 filteredGroups 를 아래로 바꾼다:

```tsx
  const filteredGroups = visibleNavGroups(userRole, menuGrants, flagRecord)
    .map((group) => ({
      ...group,
      visibleItems: isSearching ? group.visibleItems.filter((item) => matchesNavSearch(item, search)) : group.visibleItems,
    }))
    .filter((g) => g.visibleItems.length > 0);
```

- 그 아래 JSX(107줄부터)는 바꾸지 않는다. `useContext`·`useMemo`·`useEffect`·`useState` import 는 그대로 쓰인다.

### 6. 새 파일 `client/src/pages/AdminHomeRoute.tsx` + `client/src/AdminApp.tsx`

**6-a. 새 파일** — 그대로 만든다(한글 없음):

```tsx
import { useContext } from "react";
import { Redirect } from "wouter";
import { lazyWithReload as lazy } from "@/lib/lazyWithReload";
import { FlagContext } from "@/contexts/FlagContext";
import { trpc } from "@/lib/trpc";
import { menuFlagKeyOf } from "@shared/adminMenuFlags";
import { buildNavFlagRecord, firstVisibleNavHref } from "@/lib/adminNavVisibility";
import { AdminLoadingScreen } from "@/components/admin/AdminLoadingScreen";
import { AdminFeatureOffNotice } from "@/components/admin/AdminFeatureOffNotice";
import { AdminProtected } from "./AdminAuth";

const AdminDashboard = lazy(() => import("./AdminDashboard"));
const HOME_FLAG = menuFlagKeyOf("/") ?? "menu_dashboard";

// MENUFLAG2: home screen switched off -> go to the first menu this user can see
function FirstMenuRedirect() {
  const isFlagEnabled = useContext(FlagContext);
  const me = trpc.admin.me.useQuery();
  if (me.isLoading) return <AdminLoadingScreen />;
  const href = firstVisibleNavHref(me.data?.role ?? "agent", me.data?.menuGrants, buildNavFlagRecord(isFlagEnabled));
  return href ? <Redirect to={href} replace /> : <AdminFeatureOffNotice />;
}

export default function AdminHomeRoute({ menuId }: { menuId: string }) {
  const isFlagEnabled = useContext(FlagContext);
  if (isFlagEnabled(HOME_FLAG)) {
    return (
      <AdminProtected menuId={menuId}>
        <AdminDashboard />
      </AdminProtected>
    );
  }
  return (
    <AdminProtected>
      <FirstMenuRedirect />
    </AdminProtected>
  );
}
```

tsc 가 `me.data?.menuGrants` 타입(서버 server/routers/admin.ts 58줄 menuGrantsForRole 반환)을 `Record<string, boolean> | undefined` 에 못 넣는다고 하면, AdminShell.tsx 94줄이 같은 값을 `menuGrants` 속성(타입 `Record<string, boolean> | undefined`)에 그대로 넘기고 있으니 그 줄과 같은 방식으로 넘긴다 — `as any` 는 쓰지 않는다.

**6-b. `client/src/AdminApp.tsx`**
- 18줄 `const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));` 을 `const AdminHomeRoute = lazy(() => import("./pages/AdminHomeRoute"));` 로 바꾼다(AdminDashboard 는 이 파일에서 63줄에만 쓰인다).
- 63줄을 아래 한 줄로 바꾼다(`path={ADMIN_BASE}` 와 `menuId="dashboard"` 가 같은 줄에 있어야 scripts/check-rbac-parity.mjs 가 직급을 읽는다):

```tsx
        <Route path={ADMIN_BASE}><AdminHomeRoute menuId="dashboard" /></Route>
```

- 136줄 `{featureOff ? <Suspense ...` 의 조건 `featureOff` 를 `featureOff && subPath !== "/"` 로 바꾼다. 나머지 글자는 그대로. (첫 화면이 꺼졌을 때는 꺼짐 안내 대신 Router 가 AdminHomeRoute 로 보내 이동시킨다.)
- 다른 줄은 바꾸지 않는다.

### 7. `scripts/admin-qa/scenarios/flag-toggles.mjs`

**7-a.** 92-94줄

```js
  if ((await header.count()) === 0) return 0;
  await header.first().click();
  await page.waitForTimeout(300);
```

을 아래로 바꾼다(이미 펼쳐져 있으면 누르지 않는다 — 펼침 기억 때문):

```js
  if ((await header.count()) === 0) return 0;
  if ((await header.first().getAttribute("aria-expanded")) !== "true") {
    await header.first().click();
    await page.waitForTimeout(300);
  }
```

그 위 86-88줄 주석 아래에 한 줄 덧붙인다: `// MENUFLAG2: 묶음 펼침을 브라우저가 기억하므로 이미 펼쳐져 있으면 누르지 않는다.`

**7-b.** 맨 끝 시나리오 `flags.menuItem.offOn` 객체를 닫는 `},`(215줄) 뒤, 배열을 닫는 `];`(216줄) 앞에 넣는다:

```js
  {
    id: "flags.menuDashboard.offOn",
    mode: "ui",
    page: `${ADMIN_BASE}`,
    run: (ctx) => withFlag(ctx, "menu_dashboard",
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const landed = new URL(page.url()).pathname.replace(/\/+$/, "");
        if (landed !== `${ADMIN_BASE}/inbox`) fail(`첫 화면 꺼짐인데 ${landed} 에 있음(기대 ${ADMIN_BASE}/inbox)`);
        if (await bodyHas(page, OFF_TEXT)) fail("첫 화면 꺼짐인데 꺼짐 안내가 나옴(보이는 첫 메뉴로 가야 함)");
        return { landed };
      },
      async () => {
        const { page, base } = ctx;
        await gotoAdmin(page, base, "/");
        const landed = new URL(page.url()).pathname.replace(/\/+$/, "");
        if (landed !== ADMIN_BASE) fail(`첫 화면 켜짐인데 ${landed} 로 옮겨짐`);
        if (!(await bodyHas(page, "오늘 지점 현황"))) fail("첫 화면 켜짐인데 오늘 지점 현황이 안 보임");
        return { landed };
      }, "president"),
  },
```

`withFlag`·`gotoAdmin`·`bodyHas`·`fail`·`OFF_TEXT`·`ADMIN_BASE` 는 이 파일에 이미 있다(새로 만들지 않는다).

### 8. 확인과 커밋

- `customer-home` 폴더에서 프론트매터 verify 명령을 포그라운드로 끝까지 돌려 exit 0 을 본다.
- 줄 수: `AdminNavAccordion.tsx`·`adminNavVisibility.ts`·`navOpenStore.ts`·`AdminHomeRoute.tsx`·`AdminApp.tsx` 모두 200줄 이하.
- owns 14개 파일만 스테이징해 커밋한다. 이 계약 파일(PLAN.md·PLAN_MENUFLAG2.md)은 커밋하지 않는다.

git commit -m "feat(admin): MENUFLAG2 첫 화면 스위치 + 왼쪽 메뉴 묶음 펼침 기억"

## 보고

`REPORT_MENUFLAG2.md` 는 만들지 않는다. 끝나면 verify 마지막 출력 20줄과 커밋 해시만 답한다.

## 금지(마지막 확인)

- `client/src/AdminApp.remount.test.tsx:52`·`:64` 는 `./pages/AdminDashboard`·`./pages/AdminAuth` 를 목으로 바꾼다. AdminHomeRoute.tsx 는 이 두 파일을 같은 경로(`./AdminDashboard`·`./AdminAuth`)로 가져와야 목이 걸린다 — 다른 경로나 재수출 파일로 가져오는 것은 금지.
- `client/src/lib/adminPolling.test.ts:103` 은 AdminNavAccordion.tsx 에 `useQuery`·`useFeatureFlags` 글자가 없어야 통과한다 — 아코디언에 trpc 호출을 넣는 것은 금지(첫 화면 이동의 `trpc.admin.me` 는 AdminHomeRoute.tsx 에만).
- `scripts/check-rbac-parity.mjs:59` 는 `path={ADMIN_BASE}` 줄의 `menuId="dashboard"` 로 직급을 읽는다 — AdminApp.tsx 63줄에서 menuId 글자를 빼거나 다른 줄로 옮기는 것은 금지.
- 시험을 skip 하거나 단언을 지우는 것, `as any` 로 타입을 덮는 것은 금지.

