---
intent: DEVKEY1 — 사장님 11-26 "코웨이 페이지 들어가면 F12 안 열리게". 세 진입점(고객·관리자·파트너스)은 오른쪽 클릭만 막고 F12·Ctrl+Shift+I/J/C·Ctrl+U(맥 Cmd+Opt+I/J/C·Cmd+Shift+C·Cmd+Opt+U)는 그대로 열린다. 앱마다 단축키 판별 함수를 두고 진입점에서 keydown 캡처로 막아, 단축키를 눌러도 개발자 도구·소스 보기가 열리지 않게 한다(복사·붙여넣기·AltGr 글자 입력은 그대로)
risk: medium
manual: contract-v1
owns:
  - customer-home/client/src/lib/blockDevtoolsKeys.ts
  - customer-home/client/src/lib/blockDevtoolsKeys.test.ts
  - customer-home/client/src/lib/blockDevtoolsKeys.wiring.test.ts
  - customer-home/client/src/main.tsx
  - customer-home/client/src/admin-main.tsx
  - partners-recruiting/client/src/lib/blockDevtoolsKeys.ts
  - partners-recruiting/client/src/lib/blockDevtoolsKeys.test.ts
  - partners-recruiting/client/src/lib/blockDevtoolsKeys.wiring.test.ts
  - partners-recruiting/client/src/main.tsx
  - PLAN.md
  - REPORT_DEVKEY1.md
owns_source: git ls-files customer-home/client/src/main.tsx customer-home/client/src/admin-main.tsx partners-recruiting/client/src/main.tsx
impact_source: grep -rln "addEventListener(\"contextmenu\"" customer-home/client/src partners-recruiting/client/src
tests_checked: grep -rln "admin-main.tsx" customer-home/client/src --include=*.test.tsx
verify: cd customer-home && npx vitest run client/src/lib/blockDevtoolsKeys.test.ts client/src/lib/blockDevtoolsKeys.wiring.test.ts client/src/components/admin/mt1.mobileTable.test.tsx && npx tsc --noEmit && cd ..\partners-recruiting && npx vitest run client/src/lib/blockDevtoolsKeys.test.ts client/src/lib/blockDevtoolsKeys.wiring.test.ts && npx tsc --noEmit
attempt: 1
open:
  - none
---

# DEVKEY1 — 코웨이 세 진입점에서 개발자 도구 단축키 막기

작업 폴더: 레인 루트 `A:/lanes/coway-pdtrend1`. 경로는 레인 루트 기준. BOM 없는 UTF-8, 한글은 파일 편집 도구로(셸 echo 금지). 하네스·시험은 포그라운드로만.

## 할 일 (순서대로)

### 0. 먼저 한 줄로 답하라: 이 작업이 파일 편집 + CLI 만으로 가능한가 yes/no

### 1. 실패하는 시험 먼저 — 진입점 배선 시험 두 개(새 파일)

새 파일 `customer-home/client/src/lib/blockDevtoolsKeys.wiring.test.ts` 를 아래 글자 그대로 만든다:

```ts
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ENTRIES = ["main.tsx", "admin-main.tsx"];

describe("DEVKEY1 진입점 배선", () => {
  for (const name of ENTRIES) {
    it(`${name} 이 installDevtoolsKeyBlock(document) 를 부른다`, () => {
      const src = fs.readFileSync(path.resolve(__dirname, "..", name), "utf-8");
      expect(src, `${name} import 없음`).toContain('import { installDevtoolsKeyBlock } from "./lib/blockDevtoolsKeys";');
      expect(src, `${name} 호출 없음`).toContain("installDevtoolsKeyBlock(document);");
    });
  }
});
```

새 파일 `partners-recruiting/client/src/lib/blockDevtoolsKeys.wiring.test.ts` 를 위와 같은 글자로 만들되 `const ENTRIES = ["main.tsx", "admin-main.tsx"];` 줄만 `const ENTRIES = ["main.tsx"];` 로 쓴다.

### 2. 판별·설치 함수(새 파일 두 개, 글자 같음)

새 파일 `customer-home/client/src/lib/blockDevtoolsKeys.ts` 와 `partners-recruiting/client/src/lib/blockDevtoolsKeys.ts` 를 둘 다 아래 글자 그대로 만든다(앱끼리 import 하지 않는다):

```ts
// DEVKEY1: 개발자 도구·소스 보기 단축키를 막는다(F12, Ctrl+Shift+I/J/C, Ctrl+U, 맥 Cmd+Opt+I/J/C·Cmd+Shift+C·Cmd+Opt+U).
// 브라우저 메뉴로 여는 것은 페이지가 막을 수 없다 — 일반 방문자용 억제이고 보안 장치가 아니다.
type KeyLike = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">;

const PANEL_CODES = new Set(["KeyI", "KeyJ", "KeyC"]);

export function isDevtoolsShortcut(e: KeyLike): boolean {
  if (e.key === "F12") return true;
  if (e.ctrlKey && e.shiftKey && PANEL_CODES.has(e.code)) return true;
  if (e.metaKey && (e.altKey || e.shiftKey) && PANEL_CODES.has(e.code)) return true;
  if (e.ctrlKey && !e.altKey && !e.shiftKey && e.code === "KeyU") return true;
  if (e.metaKey && e.altKey && e.code === "KeyU") return true;
  return false;
}

export function installDevtoolsKeyBlock(target: Pick<Document, "addEventListener">): void {
  target.addEventListener(
    "keydown",
    (event) => {
      if (isDevtoolsShortcut(event)) event.preventDefault();
    },
    true,
  );
}
```

| 입력 | isDevtoolsShortcut |
|---|---|
| F12 | true |
| Ctrl+Shift+I / J / C | true |
| Ctrl+U | true |
| Cmd+Opt+I (key 가 특수문자, code KeyI) | true |
| Cmd+Shift+C | true |
| Cmd+Opt+U | true |
| Ctrl+C, Ctrl+V | false |
| Ctrl+Alt+C (AltGr 글자 입력) | false |
| Ctrl+Alt+U, Cmd+U | false |
| 그냥 i, F5 | false |

### 3. 판별 시험(새 파일 두 개, 글자 같음)

새 파일 `customer-home/client/src/lib/blockDevtoolsKeys.test.ts` 와 `partners-recruiting/client/src/lib/blockDevtoolsKeys.test.ts` 를 둘 다 아래 글자 그대로 만든다:

```ts
import { describe, it, expect, vi } from "vitest";
import { isDevtoolsShortcut, installDevtoolsKeyBlock } from "./blockDevtoolsKeys";

const base = { key: "", code: "", ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
const k = (o: Partial<typeof base>) => ({ ...base, ...o });

describe("DEVKEY1 개발자 도구 단축키 판별", () => {
  it.each([
    ["F12", k({ key: "F12", code: "F12" })],
    ["Ctrl+Shift+I", k({ key: "I", code: "KeyI", ctrlKey: true, shiftKey: true })],
    ["Ctrl+Shift+J", k({ key: "J", code: "KeyJ", ctrlKey: true, shiftKey: true })],
    ["Ctrl+Shift+C", k({ key: "C", code: "KeyC", ctrlKey: true, shiftKey: true })],
    ["Ctrl+U", k({ key: "u", code: "KeyU", ctrlKey: true })],
    ["Cmd+Opt+I", k({ key: "ˆ", code: "KeyI", metaKey: true, altKey: true })],
    ["Cmd+Shift+C", k({ key: "c", code: "KeyC", metaKey: true, shiftKey: true })],
    ["Cmd+Opt+U", k({ key: "¨", code: "KeyU", metaKey: true, altKey: true })],
  ])("%s 는 막는다", (_name, e) => {
    expect(isDevtoolsShortcut(e)).toBe(true);
  });

  it.each([
    ["Ctrl+C 복사", k({ key: "c", code: "KeyC", ctrlKey: true })],
    ["Ctrl+V 붙여넣기", k({ key: "v", code: "KeyV", ctrlKey: true })],
    ["Ctrl+Alt+C AltGr 글자", k({ key: "ć", code: "KeyC", ctrlKey: true, altKey: true })],
    ["Ctrl+Alt+U", k({ key: "u", code: "KeyU", ctrlKey: true, altKey: true })],
    ["Cmd+U", k({ key: "u", code: "KeyU", metaKey: true })],
    ["글자 i", k({ key: "i", code: "KeyI" })],
    ["F5 새로고침", k({ key: "F5", code: "F5" })],
  ])("%s 는 막지 않는다", (_name, e) => {
    expect(isDevtoolsShortcut(e)).toBe(false);
  });

  it("installDevtoolsKeyBlock: keydown 을 캡처 단계로 걸고 단축키만 preventDefault", () => {
    const addEventListener = vi.fn();
    installDevtoolsKeyBlock({ addEventListener } as unknown as Document);
    expect(addEventListener).toHaveBeenCalledTimes(1);
    const [type, handler, capture] = addEventListener.mock.calls[0];
    expect(type).toBe("keydown");
    expect(capture).toBe(true);
    const blocked = { ...k({ key: "F12", code: "F12" }), preventDefault: vi.fn() };
    handler(blocked);
    expect(blocked.preventDefault).toHaveBeenCalledTimes(1);
    const allowed = { ...k({ key: "c", code: "KeyC", ctrlKey: true }), preventDefault: vi.fn() };
    handler(allowed);
    expect(allowed.preventDefault).not.toHaveBeenCalled();
  });
});
```

### 4. 진입점 배선 — 세 파일, 파일마다 import 한 줄 + 호출 한 줄

**4-a. customer-home/client/src/main.tsx**
- 10줄 `import { initTrack } from "./lib/track";` 바로 아래에 `import { installDevtoolsKeyBlock } from "./lib/blockDevtoolsKeys";` 한 줄을 넣는다.
- 57줄 `const rootElement = document.getElementById("root");` 바로 위에 `installDevtoolsKeyBlock(document);` 한 줄과 빈 줄 하나를 넣는다(오른쪽 클릭 막기 블록 아래, root 찾기 위).

**4-b. customer-home/client/src/admin-main.tsx**
- 10줄 `import { initTrack } from "./lib/track";` 바로 아래에 `import { installDevtoolsKeyBlock } from "./lib/blockDevtoolsKeys";` 한 줄을 넣는다(14줄 `import "./components/admin/adminMobileTable.css";` 의 순서는 그대로 둔다).
- 60줄 `const rootElement = document.getElementById("root");` 바로 위에 `installDevtoolsKeyBlock(document);` 한 줄과 빈 줄 하나를 넣는다.

**4-c. partners-recruiting/client/src/main.tsx**
- 9줄 `import { initTrack } from "./lib/track";` 바로 아래에 `import { installDevtoolsKeyBlock } from "./lib/blockDevtoolsKeys";` 한 줄을 넣는다.
- 37줄 `createRoot(document.getElementById("root")!).render(` 바로 위에 `installDevtoolsKeyBlock(document);` 한 줄과 빈 줄 하나를 넣는다.

다른 줄은 바꾸지 않는다.

### 5. verify 를 포그라운드로 돌려 exit 0 확인 후 커밋

owns 의 코드·시험 9개 파일만 `git add` 한다(PLAN.md·REPORT 는 넣지 않는다).

git commit -m "feat(security): DEVKEY1 코웨이 세 진입점에서 개발자 도구 단축키 막기"

## 허용
- REPORT_DEVKEY1.md 에 verify 결과 마지막 10줄을 적는 것.
- 위 커밋 줄로 커밋하는 것.

## 금지
- owns 밖 파일 수정 금지 — 특히 `customer-home/client/src/components/admin/mt1.mobileTable.test.tsx:21` 시험과 `customer-home/client/src/admin-main.tsx:14` css import 순서.
- 기존 오른쪽 클릭 막기 블록(`customer-home/client/src/main.tsx:51`·`customer-home/client/src/admin-main.tsx:54`·`partners-recruiting/client/src/main.tsx:31` 의 `document.addEventListener("contextmenu", ...)`)을 지우거나 바꾸는 것 금지.
- 판별 조건을 넓혀 Ctrl+C·Ctrl+V·Ctrl+Alt 글자 입력을 막는 것 금지. 위 표의 false 줄은 false 로 남아야 한다.
- 앱 사이 import(`partners-recruiting` 이 `customer-home` 파일을 import 하거나 그 반대) 금지.
- 개발 모드·시험 감지 분기(`import.meta.env`·`process.env` 검사)로 막기를 끄는 것 금지.
- 새 시험 파일의 시험 이름·단언을 줄이거나 skip 하는 것 금지.
