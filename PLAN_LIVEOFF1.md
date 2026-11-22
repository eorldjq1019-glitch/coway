---
intent: LIVEOFF1 — 운영 실주행 QA(live.mjs)가 운영에서 꺼 둔 메뉴 화면의 안내("지금은 꺼져 있는 기능입니다")를 로딩 미완료·관리자 화면 없음으로 오판해 화면마다 90초씩 기다리고 위반으로 적는다. 이 안내를 "꺼진 기능" 방문으로 알아보게 해, 꺼진 화면은 준비 완료로 보고 관리자 화면·역할 라벨·다크 검사만 건너뛴다(로그인 화면 감지는 그대로)
risk: medium
bundle: "배포 직전 운영 실주행에서만 드러난 QA 도구 결함이라 MENUFLAG2 묶음의 마지막 보정으로 단독 처리"
owns:
  - "customer-home/scripts/admin-qa/live.mjs"
  - "customer-home/scripts/admin-qa/live-visit.mjs"
  - "customer-home/scripts/admin-qa/live-featureoff.test.mjs"
tests_checked: "클로드가 11-22 레인 HEAD 64b3665 에서 확인: live.mjs 45-55줄 waitForPageReady 는 본문이 200자 넘고 '화면을 준비하고 있습니다'가 없을 때만 true 라, 꺼진 메뉴 안내(client/src/components/admin/AdminFeatureOffNotice.tsx 7줄 제목, 짧은 본문)에서 90초 동안 false 를 낸다. 운영 실주행에서 대표 inbox·customers·insights·growth·store-site 캡처가 모두 이 안내 화면이었다. live-visit.mjs 35줄 evaluateVisitViolations 는 shell 이 없으면 auth_failed, 51줄은 다크 미적용이면 theme_not_applied 를 낸다. 이 두 파일을 import 하는 것은 live.mjs·scripts/admin-qa/live.test.mjs·scripts/check-admin-live.mjs 뿐이고 check-admin-live.mjs 는 역할마다 shell 이 참인 방문이 하나 이상인지 보는 규칙을 그대로 둔다(장팀장렌탈 메뉴는 켜져 있어 증거가 남는다). vitest 환경은 node(vitest.config.ts 16줄)."
owns_source: "클로드가 직접 읽음: live.mjs 190줄(8줄 live-visit import, 45-55줄 waitForPageReady, 57-71줄 collectVisitDataWithRetry 의 for 조건, 130-134줄 visit 객체), live-visit.mjs 62줄(1-7줄 QA_ROLE_LABELS, 9-28줄 collectVisitDataInBrowser — page.evaluate 로 브라우저에 직렬화되므로 바깥 상수를 못 쓴다, 30-62줄 evaluateVisitViolations, 35줄 auth 조건, 51줄 다크 조건), live.test.mjs 1-9줄 import 형식"
verify: cd customer-home && npx vitest run scripts/admin-qa/live-featureoff.test.mjs scripts/admin-qa/live.test.mjs scripts/check-admin-live.test.mjs
attempt: 1
prior_failure:
  - none
open:
  - none
---

# LIVEOFF1 — 운영 실주행 QA가 꺼진 메뉴 안내를 정상 상태로 알아보기

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`, 경로는 `customer-home/` 기준. BOM 없는 UTF-8.

## 할 일 (순서대로)

### 1. 실패하는 시험 먼저 — 새 파일 `scripts/admin-qa/live-featureoff.test.mjs`

```js
import { describe, it, expect, vi, afterEach } from "vitest";
import { waitForPageReady, collectVisitDataWithRetry } from "./live.mjs";
import { evaluateVisitViolations, collectVisitDataInBrowser, FEATURE_OFF_TEXT } from "./live-visit.mjs";

const OFF_BODY = "지금은 꺼져 있는 기능입니다\n개발자 화면에서 이 기능을 꺼 두었습니다. 켜려면 개발자에게 요청하세요.\n관리자 첫 화면으로";

function fakePage(text) {
  const calls = { wait: 0 };
  return {
    calls,
    locator: () => ({ innerText: async () => text }),
    waitForTimeout: async () => { calls.wait++; },
  };
}

describe("LIVEOFF1 꺼진 메뉴 안내 화면", () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it("안내 문구 상수", () => {
    expect(FEATURE_OFF_TEXT).toBe("지금은 꺼져 있는 기능입니다");
  });

  it("waitForPageReady: 꺼진 안내는 기다리지 않고 준비 완료", async () => {
    const page = fakePage(OFF_BODY);
    expect(await waitForPageReady(page, 90)).toBe(true);
    expect(page.calls.wait).toBe(0);
  });

  it("waitForPageReady: 준비 중 문구만 있으면 여전히 false", async () => {
    const page = fakePage("화면을 준비하고 있습니다");
    expect(await waitForPageReady(page, 3)).toBe(false);
  });

  it("collectVisitDataInBrowser: 안내 화면이면 featureOff 참, shell 거짓", () => {
    vi.stubGlobal("document", {
      body: { innerText: OFF_BODY },
      querySelector: () => null,
      documentElement: { classList: { contains: () => false } },
    });
    const data = collectVisitDataInBrowser();
    expect(data.featureOff).toBe(true);
    expect(data.shell).toBe(false);
    expect(data.loginScreen).toBe(false);
  });

  it("collectVisitDataWithRetry: 꺼진 화면은 역할 라벨을 기다리지 않는다", async () => {
    let n = 0;
    const page = {
      evaluate: async () => { n++; return { shell: false, loginScreen: false, roleLabel: "", darkApplied: false, featureOff: true }; },
      waitForTimeout: async () => {},
    };
    const data = await collectVisitDataWithRetry(page);
    expect(data.featureOff).toBe(true);
    expect(n).toBe(1);
  });

  it("evaluateVisitViolations: 꺼진 화면은 shell·라벨·다크 위반 0건", () => {
    const v = evaluateVisitViolations({ role: "president", theme: "dark", route: "/inbox", ready: true, shell: false, loginScreen: false, roleLabel: "", darkApplied: false, featureOff: true });
    expect(v).toEqual([]);
  });

  it("evaluateVisitViolations: 꺼진 화면이라도 로그인 화면이 보이면 auth_failed", () => {
    const v = evaluateVisitViolations({ role: "president", theme: "light", route: "/inbox", ready: true, shell: false, loginScreen: true, roleLabel: "", darkApplied: false, featureOff: true });
    expect(v.length).toBe(1);
    expect(v[0].kind).toBe("auth_failed");
  });

  it("evaluateVisitViolations: 켜진 화면에서 shell 이 없으면 예전처럼 auth_failed", () => {
    const v = evaluateVisitViolations({ role: "manager", theme: "light", route: "/inbox", ready: true, shell: false, loginScreen: false, roleLabel: "", darkApplied: false, featureOff: false });
    expect(v.length).toBe(1);
    expect(v[0].kind).toBe("auth_failed");
  });
});
```

### 2. `scripts/admin-qa/live-visit.mjs`

**2-a.** 7줄(QA_ROLE_LABELS 를 닫는 `};`) 바로 아래에 빈 줄 하나와 다음 줄을 넣는다:

```js
export const FEATURE_OFF_TEXT = "지금은 꺼져 있는 기능입니다";
```

**2-b.** collectVisitDataInBrowser 안 `return { shell, loginScreen, roleLabel, darkApplied };` 를 아래 두 줄로 바꾼다. 이 함수는 브라우저로 직렬화되므로 FEATURE_OFF_TEXT 상수를 쓰지 말고 문자열을 그대로 쓴다:

```js
  const featureOff = bodyText.includes("지금은 꺼져 있는 기능입니다");
  return { shell, loginScreen, roleLabel, darkApplied, featureOff };
```

**2-c.** evaluateVisitViolations 첫 줄 `const { role, theme, route, shell, loginScreen, roleLabel, darkApplied } = visit;` 을 `const { role, theme, route, shell, loginScreen, roleLabel, darkApplied, featureOff } = visit;` 로 바꾼다.

**2-d.** 35줄 `if (loginScreen || !shell || (expectedLabel && roleLabel !== expectedLabel)) {` 를 `if (loginScreen || (!featureOff && (!shell || (expectedLabel && roleLabel !== expectedLabel)))) {` 로 바꾼다. 블록 안 reasons 줄은 그대로 둔다.

**2-e.** 51줄 `if (theme === "dark" && !darkApplied) {` 를 `if (theme === "dark" && !darkApplied && !featureOff) {` 로 바꾼다.

### 3. `scripts/admin-qa/live.mjs`

**3-a.** 8줄 `import { collectVisitDataInBrowser, evaluateVisitViolations } from "./live-visit.mjs";` 를 `import { collectVisitDataInBrowser, evaluateVisitViolations, FEATURE_OFF_TEXT } from "./live-visit.mjs";` 로 바꾼다.

**3-b.** waitForPageReady 안 `const text = await page.locator("body").innerText().catch(() => "");` 바로 아래에 다음 줄을 넣는다:

```js
    if (text.includes(FEATURE_OFF_TEXT)) return true;
```

**3-c.** collectVisitDataWithRetry 의 for 조건 `i < maxAttempts && (!visitData.roleLabel || visitData.roleLabel === "확인 중")` 를 `i < maxAttempts && !visitData.featureOff && (!visitData.roleLabel || visitData.roleLabel === "확인 중")` 로 바꾼다.

**3-d.** runLiveMain 의 visit 객체에서 `roleLabel: visitData.roleLabel, darkApplied: visitData.darkApplied,` 줄 바로 아래에 다음 줄을 넣는다:

```js
            featureOff: Boolean(visitData.featureOff),
```

다른 줄은 바꾸지 않는다.

## 커밋

verify 를 포그라운드로 돌려 exit 0 을 본 뒤 owns 세 파일만 커밋한다.

git commit -m "fix(admin-qa): LIVEOFF1 운영 실주행이 꺼진 메뉴 안내를 정상 방문으로 판정"

## 금지

- `customer-home/scripts/check-admin-live.mjs` 의 역할별 shell 증거 규칙·위반 0건 규칙을 고치는 것은 금지(이 파일은 owns 밖).
- `customer-home/scripts/admin-qa/live-visit.mjs:37` 로그인 화면 감지(loginScreen) 를 꺼진 화면에서 건너뛰게 하는 것은 금지.
- `customer-home/scripts/admin-qa/live.test.mjs` 의 기존 시험·단언을 지우거나 바꾸는 것은 금지.
- waitForPageReady 의 90초 대기·200자 기준을 바꾸는 것은 금지.
