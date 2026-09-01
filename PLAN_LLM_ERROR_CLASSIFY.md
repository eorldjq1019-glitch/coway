---
intent: 번역 경로가 provider 원문 에러를 사용량 로그에 남기는 것을 분류 코드로 바꾼다
risk: medium
owns:
  - customer-home/server/routers/llmOps.ts
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# LLM 에러 분류 일관화 (번역 경로)

## 문제

`llmOps.ts` 의 `testConnection` 은 에러를 **분류**해서 다룬다
(`키 없음` / `인증 실패` / `할당량 초과` / `기타`).

그런데 `translateProductText` 경로만 **provider 원문 에러를 그대로 로그에 넣는다.**

```ts
// llmOps.ts:94
errorKind: `API error (${res.status}): ${errText.slice(0, 80)}`
```

**provider 에러 메시지에는 요청 URL 이나 키 일부가 섞여 나오는 경우가 있다.**
클라이언트 응답이 아니라 DB 사용량 로그이긴 하지만, 로그는 조회·유출 경로가 더 넓다.
같은 파일 안에서 두 경로가 다른 기준을 쓰는 것도 문제다.

## 고칠 것

`testConnection` 이 이미 쓰는 **같은 분류 체계를 번역 경로에도 적용**한다.

- 분류 로직이 인라인이면 **함수로 추출**해 두 경로가 같은 코드를 쓰게 하라.
  (두 군데에 복제하면 한쪽만 고쳐지는 사고가 난다 — 오늘 `check-i18n` 에서 겪었다.)
- `errorKind` 에는 **분류 코드만** 넣는다. `errText` 원문을 넣지 마라.
- HTTP 상태 코드(`res.status`)는 **숫자만** 남겨도 된다. 그건 키를 담지 않는다.
  예: `errorKind: "인증 실패"`, 필요하면 별도 필드에 `httpStatus: 401`.

`recordLlmUsage` 의 다른 3개 호출 지점(키 없음 / JSON 파싱 실패 / 성공)은 이미
분류된 값을 쓰고 있다. **건드리지 마라.**

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `testConnection` 의 기존 분류 기준 변경. 검증됐다.
  → **단, 공용 함수로 추출하면서 호출부를 바꾸는 것은 해도 된다.**
- **하지 마라**: `recordLlmUsage` 시그니처 변경.
  → **단, `httpStatus` 같은 필드를 추가해야 하면 `llmUsage.ts` 를 고쳐야 하므로
    그때는 멈추고 보고하라.** `owns` 밖이다.
- **하지 마라**: 번역 로직·프롬프트·덮어쓰기 방지 로직 변경. 검증됐다.
- **하지 마라**: `systemConfigs.ts`, `resolveProductText.ts`, `useI18n.ts` 수정.
- **하지 마라**: `git push`. 커밋까지만 한다.

## 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **원문 에러 잔존 0 확인**:
   ```bash
   grep -nE 'errText|\.slice\(0, ?80\)|await res\.text\(\)' server/routers/llmOps.ts
   ```
   → `errorKind` 에 원문이 들어가는 경로가 없어야 한다.
   `res.text()` 자체는 상태 판별에 쓸 수 있으나 **로그·응답에 실리면 안 된다.**
   남아 있다면 어디에 어떻게 쓰이는지 설명할 것.

4. **분류 함수 공유 확인**: 분류 로직이 **한 곳에만 정의**돼 있고
   `testConnection` 과 `translateProductText` 가 둘 다 그것을 호출하는지 코드로 보일 것.

5. **`recordLlmUsage` 호출 4개 지점의 `errorKind` 값**을 전부 나열할 것.
   전부 분류 코드여야 하고 원문 문자열이 섞이면 안 된다.

6. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**
