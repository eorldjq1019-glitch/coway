---
intent: API 키를 write-only로 안전하게 관리하고 연결 상태와 LLM 사용량을 확인하는 관리자 화면을 만든다
risk: high
owns:
  - customer-home/server/routers/systemConfigs.ts
  - customer-home/server/db/llmUsage.ts
  - customer-home/server/routers/llmOps.ts
  - customer-home/server/routers.ts
  - customer-home/client/src/components/admin/AdminIntegrationSettings.tsx
  - customer-home/client/src/components/admin/AdminApiKeyPanel.tsx
  - customer-home/client/src/components/admin/AdminLlmUsagePanel.tsx
  - customer-home/client/src/pages/AdminDeveloperConsole.tsx
  - customer-home/client/src/pages/AdminDeveloperConsole.css
verify: cd customer-home && npm run check
attempt: 1
prior_failure: []
open:
  - none
---

# API 키 관리 콘솔 (write-only) + LLM 사용량 계기판

> ⚠️ **다른 작업이 같은 레포에서 병렬로 실행 중이다.**
> **`git add` / `git commit` / `git push` 금지.** 파일 수정만 하고 끝낸다.
> **`npm run harness` / `npm run build` 도 실행하지 마라** (동시 실행 시 산출물 충돌).
> `npm run check` (tsc) 까지만 돌린다. 커밋과 하네스는 사람이 양쪽 검증 후 한 번에 한다.
>
> **`client/src/locales/**` 는 절대 건드리지 마라.** 병렬 작업이 그 파일을 쓰고 있다.

---

## 1. 배경 — 이미 있는 것을 고쳐 쓴다

새 시스템을 만들지 마라. 아래가 이미 있다.

| 있는 것 | 위치 |
| :-- | :-- |
| 시크릿 저장/조회 | `server/routers/systemConfigs.ts` (`isSecret` 플래그, 감사로그) |
| 키 입력 UI | `client/src/components/admin/AdminIntegrationSettings.tsx` (Solapi) |
| 개발자 콘솔 페이지 | `client/src/pages/AdminDeveloperConsole.tsx` (킬스위치·기능 플래그) |

**없는 것**: LLM 사용량 추적, 연결 테스트, write-only 보장.

---

## 2. 🔴 최우선 — 시크릿을 write-only 로 바꾼다 (기존 결함)

현재 `systemConfigs.ts` 는 **최고관리자에게 평문 시크릿을 브라우저로 내려준다.**

```ts
// systemConfigs.ts:14-17  현재
if (cfg.isSecret === 1 && !isSuperAdmin) {
  return { ...cfg, valueJson: { masked: true, ... } };
}
return cfg;                    // ← 최고관리자면 평문 그대로 전송
```

그리고 `AdminIntegrationSettings.tsx:32` 가 그 값을 React state 에 담는다.
평문 키가 브라우저 메모리·devtools·확장프로그램에 노출된다.

**고칠 것: 시크릿은 누구에게도 평문으로 내려보내지 않는다.**

- `list` 에서 `isSecret === 1` 인 설정은 **역할과 무관하게** 값을 마스킹한다.
- 대신 **마스킹 미리보기**를 내려준다: 앞 4자 + `••••` + 뒤 4자 (예: `AIza••••7x2K`).
  값이 8자 미만이면 전부 `••••` 로. **원문 길이를 그대로 노출하지 마라.**
- 함께 내려줄 메타: `hasValue: boolean`, `updatedAt`, `updatedBy`.
- 클라이언트는 **저장만** 한다. 빈 입력으로 저장을 누르면 **기존 값을 지우지 말고 무시**하라
  (실수로 키가 날아가는 사고 방지). 삭제는 명시적인 "키 삭제" 액션으로만.

`AdminIntegrationSettings.tsx` 의 기존 Solapi 키 읽기(32~33행)도 같은 방식으로 바꾼다.
**입력란은 항상 빈 상태로 시작하고, 옆에 마스킹 미리보기를 표시**한다.

---

## 3. LLM 키 관리 패널 (`AdminApiKeyPanel.tsx` 신규)

`systemConfigs` 를 그대로 재사용한다. 새 저장소를 만들지 마라.

- 키: `llm.gemini`, `llm.openai`, `llm.anthropic` — 전부 `isSecret: 1`
- 각 항목: 마스킹 미리보기 / 최종 수정일시·수정자 / 입력란 / [저장] / [연결 테스트]
- **최고관리자 전용.** 그 외 역할에게는 패널 자체를 렌더하지 마라.

### 연결 테스트 (`llmOps.ts` 신규 라우터)

- `llmOps.testConnection({ provider })` — **서버에서** 해당 provider 에 최소 요청 1건을 보낸다.
- 반환은 `{ ok: boolean, latencyMs: number, message: string }` 뿐이다.
  **응답 본문이나 키를 클라이언트로 돌려주지 마라.**
- 실패 시 provider 의 에러 메시지를 그대로 넘기지 말고 **분류해서** 반환하라:
  `키 없음` / `인증 실패` / `할당량 초과` / `네트워크 오류` / `기타`.
  원문 에러에 키 일부가 섞여 나오는 경우가 있다.
- `presidentProcedure` 이상 권한. 호출 시 감사로그를 남기되 **키 값은 기록하지 마라.**

> **키가 아직 없다.** 지금은 "키 미설정" 과 "인증 실패" 경로만 검증 가능하다.
> 성공 경로는 키 발급 후 확인한다. 그 사실을 코드 주석에 남겨라.

---

## 4. LLM 사용량 추적 (`llmUsage.ts` 신규)

**provider 사용량 API 에 의존하지 마라.** 계정 단위라 키별 실시간 집계가 안 된다.
**우리가 직접 카운터를 쌓는다.**

기록 필드: `provider`, `model`, `inputTokens`, `outputTokens`, `estimatedCostUsd`,
`callerType`(어떤 기능이 썼는지), `actorId`, `createdAt`, `success`, `errorKind`.

- `recordLlmUsage(...)` 기록 함수와 `summarizeLlmUsage({from, to})` 집계 함수를 만든다.
- 집계는 **provider·model·기능별 합계와 건수**를 반환한다.
- **이번 범위에서 실제 LLM 호출부에 연결할 필요는 없다.** 호출부가 아직 없다.
  기록/집계 함수와 화면까지만 만든다. 연결은 실제 LLM 기능을 붙일 때 한다.
- 비용 추정 단가는 **상수 테이블 한 곳**에 두고 출처 주석을 남겨라. 하드코딩을 흩뿌리지 마라.

`AdminLlmUsagePanel.tsx` 에 기간 선택 + provider별 합계 표를 표시한다.
데이터가 0건이면 **"아직 사용 기록이 없습니다"** 를 보여라. 가짜 샘플 수치를 넣지 마라.

---

## 5. 개발자 콘솔에 연결

`AdminDeveloperConsole.tsx` 에 두 패널을 섹션으로 추가한다.
기존 킬스위치·기능 플래그 섹션은 **건드리지 마라.**

---

## 6. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: 키를 클라이언트로 내려보내는 것. 어떤 역할에게도.
- **하지 마라**: 키를 로그·감사로그·에러 메시지·토스트에 남기는 것.
- **하지 마라**: `client/src/locales/**` 수정. 병렬 작업 중이다.
- **하지 마라**: `server/_core/trpc.ts`, `client/src/pages/AdminAuth.tsx` 수정. 보안 코드다.
  → **단, `presidentProcedure` 등 기존 프로시저를 import 해서 쓰는 것은 해도 된다.**
- **하지 마라**: 가짜 사용량 샘플 데이터 삽입.
- **하지 마라**: `git` 명령, `npm run harness`, `npm run build`.
  → **단, `npm run check` 는 해도 된다.**
- **하지 마라**: 200줄 초과 파일 생성. 관리자 컴포넌트는 200줄 게이트 대상이다.
  → **단, 패널을 여러 파일로 나누는 것은 해도 된다.**

---

## 7. 완료 조건

1. `npm run check` → tsc 0 errors

2. **🔴 시크릿 미노출 증명** — `list` 응답에 평문이 없어야 한다.
   `systemConfigs.ts` 의 `list` 코드를 보고에 붙이고,
   **`isSecret === 1` 인 경로에서 `valueJson` 원문이 반환될 수 있는 분기가 없음**을 설명하라.

3. **마스킹 형식 확인**: `AIzaSyD1234567890abc` 를 넣었을 때 미리보기가
   `AIza••••0abc` 형태로 나오는지 단위 테스트 또는 함수 직접 호출로 보이고 출력을 붙일 것.

4. **빈 입력 저장 시 기존 값 보존** 로직이 있는지 코드로 보일 것.

5. **연결 테스트 에러 분류**: 키 미설정 상태에서 `testConnection` 을 호출해
   `키 없음` 으로 분류되는지 확인하고 출력을 붙일 것.
   **반환 객체에 키나 provider 원문 에러가 섞이지 않았음**을 함께 보일 것.

6. **200줄 준수**: 신규·수정한 `client/src/components/admin/**`, `client/src/pages/Admin*`
   파일의 줄 수를 전부 나열할 것. 200 초과가 있으면 실패다.

7. `git status --short` → `owns` 밖 파일이 없을 것. **커밋은 하지 말 것.**
