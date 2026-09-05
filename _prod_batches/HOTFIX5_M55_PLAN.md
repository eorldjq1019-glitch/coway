---
intent: M54-B·M55-C 검수 잔여 — M54-B가 partnerPortal.test.ts의 보안 테스트 6건(토큰 위조·만료·5년 보관·레이트가드·confirmedAt)을 삭제하고 2건으로 재작성(복구 필수); customer-home/firebase.json이 존재하지 않는 firestore.rules를 가리킴; 삭제요청 처리가 기존 retention 마스킹(purgeLeadImmediately)을 재사용하지 않아 email 미마스킹·isPurged 미기록(야간 퍼지 재처리), 취소/삭제 mutation에 레이트리밋 없음, 운영 컴포넌트의 조건부 훅 호출, 무효 URL 문구 복사. push 전 정정
risk: medium
owns:
  - customer-home/server/db/consultations.ts
  - customer-home/server/partnerPortal.test.ts
  - customer-home/server/db/partnerPortal.ts
  - customer-home/firebase.json
  - customer-home/server/vercelConfig.test.ts
  - partners-recruiting/vitest.config.ts
  - partners-recruiting/shared/collections.parity.test.ts
  - customer-home/server/db/retention.ts
  - customer-home/server/routers/consultationPortal.ts
  - customer-home/server/routers/leadInbox.ts
  - customer-home/server/consultationPortal.cancellation.test.ts
  - customer-home/server/leadInbox.filter.test.ts
  - customer-home/client/src/components/admin/{LeadInboxPanel,PartnerTokenIssuer}.tsx
  - customer-home/client/src/components/admin/*.test.tsx
  - customer-home/client/src/lib/smsTemplates.ts
  - _prod_batches/HOTFIX5/**
verify: cd customer-home && node scripts/check-artifacts.mjs HOTFIX5 && npm run harness
attempt: 1
prior_failure:
  - M55-C가 계획의 "기존 retention 마스킹 로직 재사용"을 무시하고 마스킹을 재구현했다(email 누락). 이번엔 기존 함수 호출을 grep 완료 조건으로 건다
open:
  - none
---

# HOTFIX5 — M55 검수 잔여 (단일 커밋 `HOTFIX5: 삭제요청 마스킹 재사용 + 포털 mutation 레이트리밋 + 인박스 훅 정리`)

## 사실(클로드 검수 922457a)
`server/db/consultations.ts:127-134` 삭제 처리 마스킹 재구현 → `email` 미마스킹, `isPurged/purgedAt` 미기록 → `retention.ts:57` 가드에 안 걸려 야간 퍼지가 매번 재처리, `purgeLeadImmediately`(`retention.ts:103`) 호출자 0건. `routers/consultationPortal.ts:147,155` `requestCancel/requestDeletion`이 publicProcedure + zod `min(24)`만, `get`(`:26`)과 달리 IP 레이트리밋 없음. `LeadInboxPanel.tsx:47-48,54-55` `trpc.leadInbox?.processCancel?.useMutation ? … : null` 조건부 훅(테스트 환경 방어 분기). `PartnerTokenIssuer.tsx:51-53` 토큰 미발급 시 `/partner/p/temp` 무효 URL 문구 복사 + `prepareSmsTemplate` 미재사용. `routers/leadInbox.ts:60-66` unassigned/in_progress 탭이 300건 페치 후 메모리 필터. `consultationPortal.ts:148` 취소 사유 enum 미강제.

## 할 일
0. **보안 테스트 복구(최우선)**: `git show 78b4482^:customer-home/server/partnerPortal.test.ts`의 6개 케이스(토큰 발급/30일 만료, 서명·페이로드 변조 거부, 만료 토큰 거부, 5년 보관 만료일, 계좌 레이트가드 6번째 차단, confirmedAt 반환)를 **전부 복원**하고 M54-B가 추가한 2건(A가 B를 못 봄, 필드 화이트리스트)을 그 아래에 유지 → 8케이스 이상. 삭제·약화 금지. `partnerPortal.ts:107,140-142`의 정산 조회 `catch → []`는 삭제하고 오류를 `captureServerError` 후 **throw**(인덱스 미배포가 조용히 "내역 없음"으로 보이지 않게). `customer-home/firebase.json`의 `"rules"`가 가리키는 파일이 없으면 항목 제거(규칙은 루트 `firestore.rules`가 담당) — `vercelConfig.test.ts`에 "firebase.json이 가리키는 파일 실존" 단언 추가. `partners-recruiting/vitest.config.ts` include에 `shared/**/*.test.ts` 추가하고 parity 테스트는 **두 파일의 공통 키 전체**(customer-home에 없는 키는 partners 값이 customer-home 코드베이스의 `collection("...")` 리터럴 사용처와 일치하는지 grep으로 비교) 검증.
1. 삭제 처리: `consultations.ts`의 재구현 마스킹 삭제 → `retention.purgeLeadImmediately(id, { reason: "customer_deletion_request" })` 호출(법정 보존 건은 기존 분기 유지). 테스트: 처리 후 `email === null`, `isPurged === true`, `purgedAt` 존재, 야간 `retention-purge`가 같은 문서를 다시 처리하지 않음(spy 0회). 되돌리면 실패.
2. `requestCancel`·`requestDeletion`에 `get`과 동일한 IP 레이트리밋(`assertRateLimit` 20/h) + 토큰 미일치 시 404(기존). 토큰 형식 불일치(24자 미만)는 400 유지. 테스트: 21회째 429.
3. 취소 사유: 서버 zod `z.enum([...4개])` + `detail` max 100(클라 옵션과 동일 목록을 `shared/cancelReasons.ts` 단일 출처로).
4. `LeadInboxPanel.tsx` 조건부 훅 제거 — 항상 `useMutation` 호출, 테스트는 tRPC 목에 프로시저를 제공.
5. `PartnerTokenIssuer.tsx`: 토큰 미발급 상태에서 문구 복사 버튼 **비활성**, 문구는 `lib/smsTemplates.ts`의 `prepareSmsTemplate` 재사용(하드코딩 문구 삭제). 테스트: 미발급 시 disabled, 발급 후 문구에 실제 토큰 URL 포함·`/temp` 0건.
6. `leadInbox.list` unassigned/in_progress: Firestore where(`assignedToUserId == null` / `leadStage in [...]`)로 서버 필터 + 필요한 인덱스 추가. 테스트: 301건 중 마지막 미배정 1건이 결과에 포함.
