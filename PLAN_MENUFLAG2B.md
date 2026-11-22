---
intent: MENUFLAG2B — MENUFLAG2(fd171cf) 시험 두 파일이 시험 환경에 localStorage 가 없어 실패하므로 메모리 저장소를 꽂는다. 미리 불러오기 목록을 AdminApp 과 맞추고, PDTREND1C 전체 시험에서 나온 KST 규칙 위반(partnerDashboardSeries.ts 29줄)을 금지 패턴 없이 고친다
risk: low
owns:
  - "customer-home/client/src/components/admin/AdminNavAccordion.rp1.test.tsx"
  - "customer-home/client/src/lib/navOpenStore.test.ts"
  - "customer-home/server/db/partnerDashboardSeries.ts"
  - "customer-home/server/db/partnerDashboardSeries.test.ts"
  - "customer-home/client/src/lib/adminPreload.ts"
  - "customer-home/client/src/pages/AdminHomeRoute.tsx"
tests_checked: "클로드가 11-22 레인 HEAD fd171cf 에서 확인: navOpenStore.test.ts 4건과 AdminNavAccordion.rp1.test.tsx 8건이 TypeError Cannot read properties of undefined reading clear 로 실패한다(시험 환경의 전역 localStorage 가 undefined). 이 저장소의 다른 시험(fx1.notificationContrast.test.tsx 67줄, useReferralAttribution.store.test.ts 48줄)도 메모리 저장소 객체를 직접 꽂아 쓴다. KST 쪽은 server/kstGuard.test.ts 45줄이 db/partnerDashboardSeries.ts 29줄 한 건만 위반으로 보고하고, kstYmd 를 쓰는 곳은 그 파일과 partnerDashboardSeries.test.ts 3줄 import 54줄 단언뿐이다. 또 server/adminLoading.test.ts 48-65줄이 client/src/lib/adminPreload.ts 의 import 목록과 AdminApp.tsx 의 lazy 화면 목록이 같기를 요구하는데 MENUFLAG2 가 AdminApp.tsx 18줄을 AdminHomeRoute 로 바꿔 adminPreload.ts 10줄 AdminDashboard 와 어긋난다."
owns_source: "클로드가 직접 읽음: AdminNavAccordion.rp1.test.tsx(4줄 vitest import, 10줄 describe, 11-13줄 afterEach, 15-17줄 beforeEach localStorage.clear), navOpenStore.test.ts(2줄 vitest import, 6줄 beforeEach, 30-35줄 저장소 막힘 시험의 Storage.prototype 감시), partnerDashboardSeries.ts 125줄(4줄 KST_OFFSET_MS import, 28-30줄 kstYmd), partnerDashboardSeries.test.ts 89줄(3줄 import, 54줄 kstYmd 단언, 89줄 파일 끝), adminPreload.ts(10줄 AdminDashboard 미리 불러오기), AdminHomeRoute.tsx 38줄(3줄 lazyWithReload import, 12줄 AdminDashboard lazy)"
verify: cd customer-home && npx tsc --noEmit && npx vitest run client/src/lib/navOpenStore.test.ts client/src/components/admin/AdminNavAccordion.rp1.test.tsx server/kstGuard.test.ts server/db/partnerDashboardSeries.test.ts server/adminLoading.test.ts client/src/AdminApp.remount.test.tsx
attempt: 2
prior_failure:
  - "MENUFLAG2 시험이 jsdom 의 localStorage 가 있다고 가정했지만 이 저장소 시험 환경에서는 전역 localStorage 가 undefined 라 beforeEach 의 localStorage.clear 에서 12건이 모두 터졌다"
open:
  - none
---

# MENUFLAG2B — 시험 메모리 저장소 + kstYmd 보정

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`, 경로는 `customer-home/` 기준. BOM 없는 UTF-8. 화면·서버 동작 코드는 `partnerDashboardSeries.ts` 의 kstYmd 한 함수만 바꾼다.

## 할 일

### 1. `client/src/lib/navOpenStore.test.ts`

**1-a.** 6줄 `  beforeEach(() => localStorage.clear());` 를 아래로 바꾼다:

```ts
  beforeEach(() => {
    const store = new Map<string, string>();
    const mem = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
    };
    Object.defineProperty(globalThis, "localStorage", { value: mem, configurable: true, writable: true });
  });
```

**1-b.** 31-32줄

```ts
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
```

을 아래로 바꾼다(꽂은 메모리 저장소의 함수를 막는다):

```ts
    vi.spyOn(localStorage, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(localStorage, "setItem").mockImplementation(() => { throw new Error("blocked"); });
```

33-34줄 단언은 그대로 둔다. 다른 시험은 바꾸지 않는다.

### 2. `client/src/components/admin/AdminNavAccordion.rp1.test.tsx`

15-17줄

```tsx
  beforeEach(() => {
    localStorage.clear();
  });
```

을 아래로 바꾼다:

```tsx
  beforeEach(() => {
    const store = new Map<string, string>();
    const mem = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
    };
    Object.defineProperty(globalThis, "localStorage", { value: mem, configurable: true, writable: true });
  });
```

다른 줄은 바꾸지 않는다.

### 3. `server/db/partnerDashboardSeries.test.ts`

89줄(파일 마지막 `});`) 뒤에 붙인다:

```ts

describe("kstYmd", () => {
  it("UTC 시각을 KST 날짜로 바꾼다(자정 경계·연말·윤년 아닌 2월)", () => {
    expect(kstYmd(Date.UTC(2026, 10, 21, 14, 59, 59))).toBe("2026-11-21");
    expect(kstYmd(Date.UTC(2026, 10, 21, 15, 0, 0))).toBe("2026-11-22");
    expect(kstYmd(Date.UTC(2025, 11, 31, 15, 0, 0))).toBe("2026-01-01");
    expect(kstYmd(Date.UTC(2026, 1, 28, 15, 0, 0))).toBe("2026-03-01");
  });
});
```

### 4. `server/db/partnerDashboardSeries.ts` 28-30줄

```ts
export function kstYmd(ms: number): string {
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
}
```

을 아래로 바꾼다:

```ts
// PDTREND1K: KST 로 옮긴 시각의 UTC 연·월·일 = KST 날짜(날마다 수천 번 불려 Intl 포매터 대신 직접 읽는다)
export function kstYmd(ms: number): string {
  const d = new Date(ms + KST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
```

### 5. 미리 불러오기 목록 맞추기

**5-a.** `client/src/lib/adminPreload.ts` 10줄 `    import("../pages/AdminDashboard").catch(() => {});` 를 `    import("../pages/AdminHomeRoute").catch(() => {});` 로 바꾼다. 다른 줄은 그대로.

**5-b.** `client/src/pages/AdminHomeRoute.tsx` — 첫 화면 묶음을 미리 불러올 때 대시보드도 같이 오도록 대시보드를 바로 가져온다.
- 3줄 `import { lazyWithReload as lazy } from "@/lib/lazyWithReload";` 삭제.
- 12줄 `const AdminDashboard = lazy(() => import("./AdminDashboard"));` 를 `import AdminDashboard from "./AdminDashboard";` 로 바꾸고, 이 줄을 10줄 `import { AdminProtected } from "./AdminAuth";` 바로 아래(다른 import 들과 같은 자리)로 옮긴다.
- 그 밖의 줄은 바꾸지 않는다(가져오는 경로 `./AdminDashboard` 는 그대로 — AdminApp.remount.test.tsx 의 목이 이 경로에 걸린다).

### 6. 커밋

verify 를 포그라운드로 돌려 exit 0 을 본 뒤 owns 여섯 파일만 커밋한다.

git commit -m "fix: MENUFLAG2B 시험 메모리 저장소 + kstYmd KST 규칙 보정"

## 금지

- `server/kstGuard.test.ts:20` 정규식·제외 목록을 고치는 것은 금지.
- `partnerDashboardSeries.test.ts:54` 기존 단언, `navOpenStore.test.ts:33`·`:34` 단언, rp1 시험의 기존 단언을 지우거나 바꾸는 것은 금지.
- `server/adminLoading.test.ts:63`·`:65` 비교 단언을 고치는 것은 금지(목록을 맞춘다).
- `client/src/lib/navOpenStore.ts` 를 고치는 것은 금지(동작 코드는 맞다 — 시험 환경만 고친다).
