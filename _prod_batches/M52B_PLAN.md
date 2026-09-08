---
intent: M52 검수 잔여 — 신설된 AdminStaffApprovals 페이지가 라우트에 등록되지 않아 MFA 복구 UI에 도달 불가(치명), 백업코드 잔여 경고가 백업코드 로그인 때만 뜨는 문제, QR 8KB 캡, 배너 중복
risk: low
owns:
  - customer-home/client/src/App.tsx
  - customer-home/client/src/pages/AdminStaffApprovals.tsx
  - customer-home/client/src/pages/AdminStaffApprovals.test.tsx
  - customer-home/client/src/components/admin/{MfaRecoveryPanel,MfaChallenge,MfaSetup,AdminNavAccordion}.tsx
  - customer-home/client/src/components/admin/*.test.tsx
  - customer-home/server/routers/securityMfa.ts
  - customer-home/server/mfa.router.test.ts
  - customer-home/client/src/locales/*.json
  - _prod_batches/M52B/**
verify: cd customer-home && node scripts/check-artifacts.mjs M52B && npm run harness
attempt: 1
prior_failure:
  - M52가 페이지 파일을 만들고 라우트 등록을 빠뜨렸다 — 신설 페이지는 "라우트 + 내비 메뉴 + 렌더 테스트" 3점 세트로 완료 조건을 적는다
open:
  - none
---

# M52B — MFA 복구 UI 라우트 등록 + 잔여 (FIX3 다음, push 직전)

## 규칙
재해석 금지. 미커밋 변경 원복 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 운영 DOM에 테스트 전용 요소 금지. 커밋 제목 `M52B: MFA 복구 UI 라우트 등록 + 백업코드 경고 정정`. 신규 테스트는 되돌리면 실패하는 출력 첨부.

## 사실(클로드 검수 a9eb846)
- `client/src/pages/AdminStaffApprovals.tsx`가 신설됐지만 `App.tsx`에 라우트 없음, 관리자 내비(`AdminNavAccordion.tsx`)에도 항목 없음 → 복구 UI 도달 불가. (M42a의 기존 "직원 권한 승인" 화면이 따로 있으면 그 화면에 `MfaRecoveryPanel`을 붙이고 신설 페이지는 삭제한다 — agy가 `grep -rn "권한 승인\|StaffApproval\|approve" client/src/pages` 로 확인 후 **기존 화면 우선**.)
- `MfaChallenge.tsx:28`는 `data.backupCodeUsed`일 때만 잔여 경고 → TOTP 로그인 시 잔여 0~2개여도 경고 없음. `challenge.verify` 응답이 TOTP 경로에서 `backupCodesRemaining`을 안 돌려줌(`securityMfa.ts:151-154`).
- `MfaRecoveryPanel.tsx:82` 버튼 경로에서도 배너 렌더 → `users` prop 전달 시 행마다 배너 중복.
- `securityMfa.ts:59` qrSvg 8KB 캡 없음. `mfa.qrTitle`·`mfa.qrDesc` 로케일 키 미사용.
- `mfa.router.test.ts:50-51` 시크릿 로그 미노출 어서션이 되돌려도 통과(무효).

## 할 일
1. 라우트·내비: 기존 직원 승인 화면이 있으면 그 화면에 `MfaRecoveryPanel`(행별 버튼 + 상단 배너 1회) 배선, 신설 `AdminStaffApprovals.tsx` 삭제. 없으면 `App.tsx`에 `/admin/staff-approvals` 라우트 + `AdminNavAccordion`에 "직원 권한·MFA" 메뉴(manager 이상 표시, 리셋 버튼은 super_admin만). 테스트: 라우트 렌더 시 패널 존재, 내비 항목 존재.
2. 배너 단일화: `MfaRecoveryPanel`을 `variant="banner" | "row"`로 분리 — 배너는 페이지 상단 1회, 행에는 버튼만. 테스트: super_admin 1명 + 행 3개 렌더 시 배너 DOM 1개.
3. `challenge.verify`: TOTP 경로에서도 `backupCodesRemaining` 반환. `MfaChallenge`는 잔여 ≤2면 로그인 방식과 무관하게 배너 → 재발급. 테스트: TOTP 로그인 응답 remaining=1 → 배너.
4. `qrSvg` 길이 > 8192면 `qrSvg: null`로 대체하고 텍스트 시크릿만(클라는 null이면 QR 영역 숨김). 테스트: 8KB 초과 mock → null. `MfaSetup`에 `mfa.qrTitle`·`mfa.qrDesc` 실제 표시.
5. `mfa.router.test.ts` 시크릿 노출 테스트를 실효화: 감사로그 기록 함수를 spy(`isTest()`여도 spy 대상 호출되게 DI)해 payload에 secret/qrSvg 문자열이 없음을 단언, 되돌림(감사로그에 secret 넣기)으로 실패 확인.
