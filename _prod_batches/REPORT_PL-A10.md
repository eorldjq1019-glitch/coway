# REPORT PL-A10

## 1. 수정 파일 (owns 대조: 전부 owns 안)
storage.ts, routers/partnerPortal.ts, db/partnerDocs.ts, db/partnerDocSign.ts(신규), partnerDocs.signed.test.ts(신규), adminMutations.partner.integration.test.ts(fileUrl 단언을 새 응답 모양에 맞춤), storageProxy.test.ts(403 회귀), scripts/ops-partner-docs-migrate-dryrun.mjs·.test.mjs(신규), docs/design/dual-store/public-writes.json(재생성)

커밋: 2d2ccda(A10-1) · 085f0d3(A10-2) · a172664(A10-3) · 7825247(A10-4) · 1b27dc3(원장)

## 2. verify
- `tsc --noEmit -p .` → exit 0
- 변경 시험 3파일(partnerDocs.signed·partnerDocLock·storageProxy) → 12/12 PASS
- `HARNESS_SKIP_FACTS=1 npm run harness` → **exit 1**, 62게이트 중 61 PASS / 1 FAIL (176s). FAIL 원문:
  `check-admin-help: 관리자 도움말 2건 — /inbox(AdminInbox.tsx), /pricing-rules(AdminPricingRules.tsx) 바뀌었으나 sourceHash·reviewedAt 미갱신`
  ds-public-writes 는 PASS.
- max-lines 200 → exit 0

## 3. 못 한 항목
- 하네스 exit 0 미달성. 위 FAIL 은 PL-W1D-3(eeb9ef8, AdminInbox.tsx)·PL-W1C-4(f312512, AdminPricingRules.tsx)가 도움말 해시를 갱신하지 않아 생긴 것이다. 두 파일과 도움말 해시 파일 모두 이 계약 owns 밖이라 수정하지 않았다.
- 실패하는 시험 먼저(FAIL 출력) 는 직전 시도에서 남겨지지 않아 이번 REPORT 에 원문이 없다.

## 4. 범위 밖 발견
- `node scripts/admin-help-hash.mjs /inbox` · `/pricing-rules` 로 해시 갱신 필요(화면 확인 후, 별도 계약).
