---
intent: 검증 하네스가 임의 점수제(100점 만점)와 자기참조식 가짜 검증으로 거짓 안심을 주고 있어, pass/fail 게이트 + 실제 소스코드 호출 방식으로 교체한다
risk: medium
owns:
  - customer-home/scripts/harness.mjs
  - customer-home/scripts/harness/01-static-guard.mjs
  - customer-home/scripts/harness/02-business-guard.mjs
  - customer-home/scripts/harness/03-lifecycle-simulation.mjs
  - customer-home/server/db/partnerSettlementExport.ts
verify: cd customer-home && npm run check && npm run test && npm run harness
attempt: 1
prior_failure:
  - none (최초 시도)
open:
  - none
---

# 배경

`npm run harness`(customer-home)가 "100점 마스터 하네스"로 3개 계층(35/35/30점)을 합산해 100점 만점을 보여주는데, 이는 전사 표준(second-brain 검증 하네스 원칙: "게이트는 전부 pass/fail 동등이다. 3계층 100점 만점 같은 임의 배점을 만들지 마라")을 위반한다.

더 심각한 문제: `02-business-guard.mjs`와 `03-lifecycle-simulation.mjs`(총 65/100점)가 실제 애플리케이션 코드를 전혀 import하지 않는다. 스크립트 안에 숫자/객체를 하드코딩해서 자기 자신과 비교하는 자기참조식 가짜 검증이라, 실제 정산/RBAC/락 로직이 통째로 삭제돼도 이 게이트는 100% 통과한다. `01-static-guard.mjs`의 6번째 체크(ESM `.js` import 확장자 누락 검사)도 실패해도 점수에 반영되지 않아 사실상 무력화돼 있다.

# 작업

## 1. `server/db/partnerSettlementExport.ts` — 순수 함수 추출 (기존 동작 변경 금지)

현재 33~42번 줄 부근에 인라인으로 박혀 있는 3.3% 원천징수 계산을 재사용 가능한 순수 함수로 추출하고, 기존 호출부는 그 함수를 쓰도록 교체한다. **공식/반올림 방식을 절대 바꾸지 말 것** (Math.floor 순서, 3%/0.3% 분리 그대로 유지):

```ts
export function computeReferralPayout(usageCount: number, commissionPerUnit = 50000) {
  const grossAmount = usageCount * commissionPerUnit;
  const incomeTax = Math.floor(grossAmount * 0.03); // 사업소득세 3%
  const localIncomeTax = Math.floor(grossAmount * 0.003); // 지방소득세 0.3%
  const netPayout = grossAmount - incomeTax - localIncomeTax; // 실수령 96.7%
  return { grossAmount, incomeTax, localIncomeTax, netPayout };
}
```

`exportPartnerSettlementCsv` 내부의 기존 인라인 계산(usageCount/grossAmount/incomeTax/localIncomeTax/netPayout 관련 라인)을 이 함수 호출로 교체한다. CSV 출력 포맷과 최종 숫자는 리팩토링 전후로 100% 동일해야 한다 (순수 리팩토링, 로직 변경 없음).

## 2. `scripts/harness.mjs` — 점수제 폐지, pass/fail 게이트 리스트로 전환

각 tier 모듈은 이제 `{ name: string, gates: Array<{name, pass, error?}> }` 형태를 반환하도록 한다 (아래 tier별 상세 참조). 오케스트레이터는:
- 모든 tier의 gates를 평탄화해서 순서대로 `✅ PASS` / `❌ FAIL <name>: <error>` 출력.
- "OO점/100점", "35점", "100점 만점" 같은 점수 문구를 전부 제거.
- 실패한 gate가 하나라도 있으면 `process.exit(1)`, 전부 통과하면 `process.exit(0)`.
- 배포 승인 문구("Git Commit & Vercel 프로덕션 배포가 안전하게 승인되었습니다" 등 과장 표현)는 "모든 검증 게이트 통과"처럼 담백하게 수정.

## 3. `scripts/harness/01-static-guard.mjs` — 기존 5개 체크 유지 + 6번째 체크를 실제 게이트로 승격

기존 체크(tsc --noEmit / vitest run / 200줄 룰 / esbuild 번들링 / tRPC 라우터 바인딩)는 그대로 각각 하나의 gate로 변환한다 (점수 없이 pass/fail만). 현재 점수에 반영되지 않던 "ESM 상대경로 import `.js` 확장자 누락 검사"를 실제로 실패시키는 gate로 승격한다 — 누락된 import가 하나라도 있으면 `pass: false`.

## 4. `scripts/harness/02-business-guard.mjs` — 실제 소스코드를 import해서 검증

하드코딩된 자기참조 검증을 전부 제거하고 실제 코드를 호출한다:

- **3.3% 원천징수**: `import { computeReferralPayout } from "../../server/db/partnerSettlementExport.js"` (이 스크립트는 `node`로 직접 실행되므로 상대경로/확장자에 주의 — 이미 `.ts` 소스를 직접 import할 수 없다면, 이 tier 전체를 `.mjs` 대신 `.ts`로 만들고 `npx tsx scripts/harness/02-business-guard.ts`로 실행하도록 `harness.mjs`에서 `execSync`로 호출하고 stdout을 파싱하거나, 혹은 harness 전체를 tsx로 실행하도록 바꿔라 — 이 프로젝트는 이미 `dev` 스크립트에서 `tsx watch`를 쓰고 있으니 tsx는 이미 의존성에 있다). `computeReferralPayout(7)` 호출 결과가 `{grossAmount:350000, incomeTax:10500, localIncomeTax:1050, netPayout:338450}`인지 검증.
- **RBAC**: `server/_core/trpc.ts` 파일을 텍스트로 읽어서, `agentProcedure`/`managerProcedure`/`presidentProcedure`/`developerProcedure` 각 정의 블록에 기대하는 role 문자열이 실제로 포함돼 있는지 정규식/문자열 검사로 확인한다 (예: `developerProcedure`의 `allowed` 라인에 `"agent"`나 `"manager"`가 포함되면 실패 — 상위 권한이 하위로 새는 회귀를 잡는다). 이 파일 자체는 수정하지 말고 읽기만 한다.
- **PIPA 마스킹**: `import { maskPhoneNumber } from "../../server/db/crmActivities.js"`로 실제 함수를 가져와 `maskPhoneNumber("01012345678")`가 `"010-****-5678"`인지 등 실제 함수 호출로 검증 (하드코딩 정규식 재구현 금지).

## 5. `scripts/harness/03-lifecycle-simulation.mjs` — 실제 코드 기반 시나리오로 교체

- **추천인 커미션 시나리오**: 위에서 추출한 `computeReferralPayout`를 다시 사용해 "계약 성사(won) 1건 → 커미션 산정" 흐름을 실제 함수 호출로 검증 (하드코딩 `partnerEarnings === 50000` 자기비교 금지).
- **강제 잠금해제 + 감사로그 시나리오**: `server/routers/consultationLocks.ts`를 읽어서 `forceUnlockConsultation` 프로시저 정의 안에 `createAuditLog`가 실제로 호출되고, 그 인자에 `action: "consultation.force_unlock"`(정확히 이 문자열)이 포함되는지 소스 검사로 확인한다. **먼저 `server/admin.approval.test.ts` 등 기존 테스트가 Firestore/firebase-admin을 모킹하는 패턴을 확인하고**, 같은 패턴을 재사용해서 `forceUnlockConsultation`을 실제로 호출하는 진짜 vitest 테스트를 작성하는 게 가능하면 그쪽을 우선한다 (실제 동작 테스트 > 소스 텍스트 검사). 모킹 셋업이 이 스크립트 범위에서 감당하기 힘들 만큼 무겁다고 판단되면 소스 검사 방식으로 가고, 완료 보고서에 "왜 실제 실행 테스트 대신 소스 검사를 택했는지" 한 줄로 남겨라.
- 리드 락 시나리오(락 걸림 중 타 상담원 진입 차단)도 마찬가지로 `consultationLocks.ts`의 `lockConsultation` 실제 로직(15분 stale-lock 타임아웃, ownership 체크)을 소스 검사 또는 가능하면 실제 테스트로 검증하고, 하드코딩된 `isLocked`/`lockHolder` 변수 자기비교는 제거한다.

# 하지 말 것

- `server/_core/trpc.ts`, `server/routers/consultationLocks.ts`를 수정하지 말 것 (읽기 전용 — 이 파일들은 인증/락 관련 core 로직이라 risk: high 취급, 실제로 고쳐야 할 필요가 생기면 멈추고 보고).
- `partnerSettlementExport.ts`의 CSV 포맷이나 계산 공식을 바꾸지 말 것 — 순수 추출만.
- 점수/퍼센트/등급 표시를 다시 추가하지 말 것 (pass/fail만).

# 완료 보고에 포함할 것

1. 각 gate가 실제로 무엇을 import/호출하는지 목록 (이전엔 무엇을 검증하는 척했는지 vs 지금 실제로 무엇을 검증하는지 대조)
2. `npm run check && npm run test && npm run harness` 실행 결과 그대로
3. 락/감사로그 시나리오를 실제 테스트로 구현했는지 소스 검사로 구현했는지와 그 이유
