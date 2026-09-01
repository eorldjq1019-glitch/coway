---
intent: 시크릿 마스킹을 이름 기반 휴리스틱에서 fail-closed 방식으로 바꾸고 API 키를 URL에서 헤더로 옮긴다
risk: high
owns:
  - customer-home/server/routers/systemConfigs.ts
  - customer-home/server/routers/llmOps.ts
verify: cd customer-home && npm run check
attempt: 1
prior_failure: []
open:
  - none
---

# 시크릿 마스킹 fail-closed 전환 + API 키 전송 경로 수정

> ⚠️ **다른 작업이 같은 레포에서 병렬 실행 중이다.**
> **`git` 명령 일체 금지. `npm run harness` / `npm run build` 도 금지.**
> `npm run check` (tsc) 까지만 돌린다. 커밋은 사람이 양쪽 검증 후 한 번에 한다.
> **`client/src/locales/**` 는 절대 건드리지 마라.** 병렬 작업이 쓰고 있다.

---

## 1. 🔴 객체형 시크릿이 fail-open 이다

`systemConfigs.ts` 의 `list` 현재 코드:

```ts
if (k.toLowerCase().includes("key") || k.toLowerCase().includes("secret")) {
  sanitized[k + "Masked"] = maskSecretString(v);
} else {
  sanitized[k] = v;                 // ← 그 외 문자열은 평문 통과
}
```

**필드명에 `key`/`secret` 이 없으면 평문이 클라이언트로 나간다.**
`token`, `credential`, `password`, `accessToken`, `privateKey` 같은 이름은 전부 새어 나간다.
지금 당장 새는 필드가 없더라도, **다음에 필드 하나 추가하는 순간 조용히 노출된다.**

### 고칠 방법 — 기본 마스킹 + 명시적 허용목록

**`isSecret === 1` 인 설정의 문자열 필드는 기본적으로 전부 마스킹한다.**
가려지면 안 되는 필드만 상수 허용목록에 명시한다.

```ts
// isSecret 설정에서도 평문 노출이 허용되는 비민감 필드.
// 여기 없는 필드는 전부 마스킹된다(fail-closed).
// 새 필드를 추가할 때는 민감하지 않음을 확인한 뒤에만 여기 넣을 것.
const NON_SECRET_FIELDS = new Set([
  "senderPhone", "kakaoPfId", "endpoint", "region", "model", "baseUrl", "provider",
]);
```

- 허용목록에 있으면 그대로, **없으면 `${k}Masked` 로 마스킹**한다.
- 문자열이 아닌 값(숫자·불리언)은 그대로 둔다.
- `hasValue` 계산 로직은 유지한다.

**허용목록을 늘려서 문제를 회피하지 마라.** 목록은 최소로 유지한다.

## 2. 🟡 Gemini API 키가 URL 쿼리에 실린다

`llmOps.ts:61`:

```ts
fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(rawKey)}`)
```

구글 공식 방식이긴 하나 **URL 은 서버 로그·프록시·에러 리포트에 남는다.**
같은 파일 74행의 Anthropic 은 `x-api-key` 헤더를 쓰고 있어 일관성도 없다.

**`x-goog-api-key` 헤더로 옮겨라.**

```ts
fetch("https://generativelanguage.googleapis.com/v1beta/models", {
  headers: { "x-goog-api-key": rawKey },
})
```

OpenAI 경로가 있다면 `Authorization: Bearer` 헤더인지도 확인하고, URL 에 키가 실리는 곳이
**한 군데도 없게** 하라.

---

## 3. 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `maskSecretString` 의 마스킹 형식 변경. `AIza••••0abc` 형식은 검증됐다.
- **하지 마라**: `save` 의 빈 입력 보존 로직 변경. 검증됐다.
- **하지 마라**: 권한 등급(`presidentProcedure`, `firebaseAdminProcedure`) 변경.
- **하지 마라**: `server/_core/trpc.ts`, `client/src/pages/AdminAuth.tsx` 수정.
- **하지 마라**: `client/src/locales/**` 수정. 병렬 작업 중이다.
- **하지 마라**: 클라이언트 컴포넌트 수정.
  → **단, 마스킹 필드명이 `xMasked` 로 바뀌어 화면이 깨지면 그 사실을 보고하라.**
    고치지 말고 보고만 한다. `owns` 밖이다.
- **하지 마라**: `git` 명령, `npm run harness`, `npm run build`.

---

## 4. 완료 조건

1. `npm run check` → tsc 0 errors

2. **🔴 fail-closed 증명 — 직접 실행해서 보일 것**
   `list` 의 마스킹 로직을 함수로 떼어냈다면 그 함수를, 아니면 동등한 코드를 복사해
   아래 입력을 넣고 결과를 보고에 붙여라.
   ```
   입력: { apiKey:"AIzaSyD1234567890abc", token:"tok_secret_9876543210",
           credential:"cred_abcdefgh12345", senderPhone:"01012345678", model:"gemini-2.0" }
   ```
   기대:
   - `apiKey`, `token`, `credential` → **전부 마스킹** (평문이 하나도 안 보여야 함)
   - `senderPhone`, `model` → 평문 통과 (허용목록)

   **`token` 과 `credential` 이 평문으로 나오면 실패다.** 이게 이번 작업의 핵심이다.

3. **URL 에 키가 실리는 곳 0건**:
   ```bash
   grep -nE '\?key=|&key=|apikey=|api_key=' server/routers/llmOps.ts
   ```
   → **출력 없음**

4. **헤더 사용 확인**:
   ```bash
   grep -nE 'x-goog-api-key|x-api-key|Authorization' server/routers/llmOps.ts
   ```
   → provider 별로 헤더가 보여야 한다.

5. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**
