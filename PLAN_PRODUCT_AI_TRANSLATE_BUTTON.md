---
intent: 관리자가 버튼을 눌러 제품명·사양을 AI로 번역 초안 생성하고 검토 후 저장하게 한다
risk: high
owns:
  - customer-home/server/routers/llmOps.ts
  - customer-home/server/db/llmUsage.ts
  - customer-home/client/src/components/admin/AdminProductFormI18n.tsx
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 제품 AI 번역 버튼 (초안 생성 → 관리자 검토 → 저장)

## 왜 이건 허용되는가 — 앞 PLAN 의 "자동 번역 금지"와 다르다

`PLAN_PRODUCT_I18N_OVERRIDE.md` 에서 **"자동 번역 API 연동 금지"** 라고 썼다.
그건 **조용히 번역돼서 검토 없이 고객에게 나가는** 파이프라인을 막으려는 것이었다.

이번 것은 구조가 다르다.

```
관리자 클릭 → API 번역 → 입력칸에 채워짐 → 관리자 검토·수정 → 저장 버튼
```

- **관리자가 명시적으로 요청**한다. 자동 실행이 아니다.
- 결과가 **편집 가능한 입력칸에 들어간다.** 바로 저장되지 않는다.
- 저장은 **별도 클릭**이다. 검토를 건너뛸 수 없다.
- 비용이 클릭 시에만 발생한다.

**AI 가 초안을 쓰고 사람이 승인하는 구조**다. 이 성질을 깨뜨리지 마라.

---

## 1. 서버 — `llmOps.translateProductText`

```ts
translateProductText: presidentProcedure
  .input({ name: string, spec1?: string, spec2?: string, targetLangs: string[] })
  → { results: Record<lang, { name?, spec1?, spec2? }>, usage: {...} }
```

- **`presidentProcedure` 이상.** 일반 상담원이 API 비용을 쓰게 하지 마라.
- 저장된 키(`llm.gemini` 등)를 `systemConfigs` 에서 읽어 **서버에서만** 호출한다.
  **키를 클라이언트로 내려보내지 마라.**
- **키가 없으면 즉시 명확한 에러**를 반환하라: `"API 키가 설정되지 않았습니다"`.
  빈 번역이나 원문 복사본을 반환하지 마라 — 관리자가 번역된 줄 안다.
- `targetLangs` 는 `LANGUAGES` 에 있는 코드만 허용한다. `ko` 는 거부한다(원본이다).

### 프롬프트 제약 — 반드시 넣을 것

- **제품명·사양은 마케팅 문구가 아니라 사양 표기다.** 의역·과장 금지.
- **브랜드·모델명은 원형 유지**: `코웨이` → `Coway`, `아이콘 정수기2` 의 `아이콘`·숫자 유지.
- **숫자·단위를 바꾸지 마라**: `360°`, `35m²`, `18,900원` 등. 환율 환산 금지.
- 결과는 **JSON 으로만** 받아라. 파싱 실패 시 그 언어는 빈 값으로 두고 **실패를 보고**하라.
  일부 실패를 성공으로 뭉개지 마라.

### 🔴 `llmUsage` 기록을 반드시 연결하라

`server/db/llmUsage.ts` 의 `recordLlmUsage(...)` 는 **만들어졌지만 부르는 곳이 없다.**
이번이 **첫 실사용자**다. 호출 성공·실패 모두 기록하라.

`{ provider, model, inputTokens, outputTokens, estimatedCostUsd, callerType: "product-translate", actorId, success, errorKind }`

토큰 수를 provider 응답에서 못 얻으면 **추정치임을 필드로 구분**하라. 0 으로 채우지 마라.

## 2. 클라이언트 — `AdminProductFormI18n.tsx`

- 섹션 상단에 **`AI 번역 초안 생성`** 버튼 하나. 7개 언어를 한 번에 채운다.
- 클릭 → 로딩 표시 → 결과를 **입력칸에 채우기만** 한다.
- **자동 저장 금지.** 기존 저장 버튼을 눌러야 반영된다.
- **이미 값이 있는 칸은 덮어쓰지 마라.** 관리자가 손으로 고친 것을 날리면 안 된다.
  덮어쓰려면 그 칸을 비우고 다시 누르게 하라. 이 동작을 버튼 옆에 한 줄로 안내하라.
- 결과 위에 **"AI 초안입니다. 저장 전 확인하세요"** 안내를 표시하라.
- **키 미설정 시**: 버튼을 비활성화하고 이유를 표시하라
  (`개발자 콘솔에서 API 키를 먼저 등록하세요`). 클릭했다가 실패하게 두지 마라.
- 일부 언어만 실패하면 **성공한 것만 채우고 실패한 언어를 명시**하라.

**200줄을 넘기지 마라.** 넘으면 버튼 로직을 별도 파일로 분리하라.

## 3. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: 번역 결과를 자동 저장하는 것. 검토 단계를 없애면 이 설계의 근거가 사라진다.
- **하지 마라**: 기존 입력값 덮어쓰기.
- **하지 마라**: 제품 등록·수정 시 자동으로 번역을 호출하는 것. **버튼 클릭에만 반응**한다.
- **하지 마라**: `legal.*` 이나 UI 사전(`locales/**`) 을 이 경로로 번역하는 것.
  이건 **제품 전용**이다. UI 카피는 이미 고정돼 있다.
- **하지 마라**: 키를 클라이언트로 내려보내거나 로그·에러 메시지에 남기는 것.
- **하지 마라**: `resolveProductText.ts`, `useI18n.ts`, `systemConfigs.ts` 수정. 검증 완료됐다.
  → **단, `systemConfigs` 의 키 조회 함수를 서버에서 import 해 쓰는 것은 해도 된다.**
- **하지 마라**: `git push`. 커밋까지만 한다.

## 4. 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **키 미설정 경로 검증** (지금 키가 없으므로 이것만 실검증 가능):
   `translateProductText` 를 호출해 **명확한 "키 미설정" 에러**가 나오는지 확인하고
   반환 객체를 그대로 붙일 것. **키나 provider 원문 에러가 섞이지 않았음**을 함께 보일 것.

4. **`recordLlmUsage` 연결 증명**: 실패 호출 1건 후 `summarizeLlmUsage` 로 조회해
   **`callerType: "product-translate"` 기록이 남는지** 확인하고 출력을 붙일 것.
   기록이 안 남으면 실패다 — 이번 작업의 절반이 사용량 계기판 연결이다.

5. **덮어쓰기 방지 확인**: 값이 있는 칸이 번역 결과로 덮이지 않는 로직을 코드로 보일 것.

6. **자동 저장 없음 확인**: 번역 버튼 핸들러에서 저장 mutation 을 호출하지 않는 것을
   코드로 보일 것.

7. **200줄 준수**: 수정·신규 `components/admin/**` 파일 줄 수를 나열할 것.

8. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**

> **키 발급 후 재확인 필요**: 실제 번역 성공 경로, 토큰 집계 정확도, 비용 추정치는
> API 키가 생긴 뒤에 검증해야 한다. 코드 주석에 그 사실을 남겨라.
