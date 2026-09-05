# M52: MFA QR 등록 + 분실 복구 UI — 실행 보고서

## 1. 개요 및 요약
- **목적**: 관리자 MFA 등록에 QR 코드를 추가하고, 인증기 분실 시 복구 절차를 UI로 완성 (백업코드 → super_admin 리셋 → 상호 복구)
- **커밋 제목**: `M52: MFA QR 등록 + 분실 복구 UI`
- **검증 명령**: `cd customer-home && node scripts/check-artifacts.mjs M52 && npm run harness` (모든 게이트 PASS, Exit Code 0)

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | 소유권 (`owns`) | 상태 | 설명 |
|---|---|---|---|
| `customer-home/package.json` | 일치 | 수정 | `qrcode`, `@types/qrcode` 의존성 추가 (서버 사이드 SVG 렌더링 전용) |
| `customer-home/package-lock.json` | 일치 | 수정 | 패키지 락 동기화 |
| `customer-home/server/db/userMfa.ts` | 일치 | 수정 | `replaceUserBackupCodes` 구현 및 doc 조회 헬퍼 정리 (192줄, 200줄 룰 준수) |
| `customer-home/server/routers/securityMfa.ts` | 일치 | 수정 | `enroll.start` qrSvg 반환, `regenerateBackupCodes` 신설 (199줄, 200줄 룰 준수) |
| `customer-home/server/mfa.router.test.ts` | 일치 | 수정 | `qrSvg` 검증, `regenerateBackupCodes` 테스트 추가 |
| `customer-home/client/src/components/admin/MfaSetup.tsx` | 일치 | 수정 | QR `<img>` 렌더링, 수동 키 `<details>`, .txt 다운로드, 저장 확인 체크박스 게이트 (166줄) |
| `customer-home/client/src/components/admin/MfaChallenge.tsx` | 일치 | 수정 | 백업코드 토글, 백업코드 ≤ 2개 잔여 시 재발급 경고 배너 및 재발급 UI (178줄) |
| `customer-home/client/src/components/admin/MfaRecoveryPanel.tsx` | 일치 | 신규 | super_admin 1명 경고 배너, super_admin 전용 MFA 초기화 다이얼로그 (151줄) |
| `customer-home/client/src/components/admin/MfaSetup.test.tsx` | 일치 | 수정 | QR svg+xml src 검증, 저장 확인 체크 전 완료 버튼 disabled 검증 |
| `customer-home/client/src/components/admin/MfaRecoveryPanel.test.tsx` | 일치 | 신규 | manager 역할 버튼 미노출, super_admin 1명 경고 배너 검증 |
| `customer-home/client/src/pages/AdminStaffApprovals.tsx` | 일치 | 신규 | 직원 승인 및 MFA 복구 관리 페이지, `MfaRecoveryPanel` 배선 (90줄) |
| `customer-home/client/src/locales/{ko,en,ja,zh,id,ms,th,vi}.json` | 일치 | 수정 | `mfa.qr*`, `mfa.recovery*` 20개 키 8개 로케일 실번역 |
| `_prod_batches/M52/RECOVERY.md` | 일치 | 신규 | Firebase 콘솔 기반 최후 수단 긴급 복구 절차 문서 (0-secret) |
| `_prod_batches/M52/REPORT.md` | 일치 | 신규 | 본 실행 보고서 |

*모든 파일은 200줄 이하를 엄격히 준수합니다.*

---

## 3. 신규 테스트의 실패(Failing) 출력 (git stash 임시 원복 검증)

사용자 지침에 따라, 작성된 모든 신규 테스트에 대해 구현 코드를 임시 원복(`git stash`)했을 때의 실패 출력을 기록하고, 복원(`git stash pop`) 후 전원 통과함을 확인했습니다.

### (1) `server/mfa.router.test.ts`
- **원복 대상**: `customer-home/server/routers/securityMfa.ts`, `customer-home/server/db/userMfa.ts`
- **임시 원복 명령**: `git stash push -m "temp_mfa_fix" customer-home/server/routers/securityMfa.ts customer-home/server/db/userMfa.ts`
- **실패 출력**:
```text
 ❯ server/mfa.router.test.ts (10 tests | 2 failed) 5093ms
   × Security MFA Router (M47b) > (2) enroll.start 성공 시 secret, otpauthUrl, 8개 backupCodes, qrSvg(<svg)를 반환하며 로그에 노출되지 않는다 382ms
     → expected undefined to be defined
   × Security MFA Router (M47b) > (9) regenerateBackupCodes: TOTP 불일치 시 거부, 성공 시 8개 신규 발급 및 이전 코드 무효화 430ms
     → expected [Function] to throw error matching /인증번호를 입력해주세요/ but got 'No procedure found on path "securityM…'

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  server/mfa.router.test.ts > Security MFA Router (M47b) > (2) enroll.start 성공 시 secret, otpauthUrl, 8개 backupCodes, qrSvg(<svg)를 반환하며 로그에 노출되지 않는다
AssertionError: expected undefined to be defined
 ❯ server/mfa.router.test.ts:49:28
     47|     expect(startRes.backupCodes).toHaveLength(8);
     48|     expect(startRes.backupCodes[0]).toMatch(/^[A-Z2-7]{5}-[A-Z2-7]{5}$…
     49|     expect(startRes.qrSvg).toBeDefined();
       |                            ^
     50|     expect(startRes.qrSvg.startsWith("<svg")).toBe(true);

 FAIL  server/mfa.router.test.ts > Security MFA Router (M47b) > (9) regenerateBackupCodes: TOTP 불일치 시 거부, 성공 시 8개 신규 발급 및 이전 코드 무효화
AssertionError: expected [Function] to throw error matching /인증번호를 입력해주세요/ but got 'No procedure found on path "securityM…'

- Expected: 
/인증번호를 입력해주세요/

+ Received: 
"No procedure found on path \"securityMfa,regenerateBackupCodes\""
```
- **복원 후 결과**: `10 passed (10)` (Exit Code 0)

---

### (2) `client/src/components/admin/MfaSetup.test.tsx`
- **원복 대상**: `customer-home/client/src/components/admin/MfaSetup.tsx`
- **임시 원복 명령**: `git stash push -m "temp_mfasetup_fix" customer-home/client/src/components/admin/MfaSetup.tsx`
- **실패 출력**:
```text
 ❯ client/src/components/admin/MfaSetup.test.tsx (6 tests | 2 failed) 21ms
   × MfaSetup Component (M47b) > QR <img> src가 data:image/svg+xml 로 시작한다 5ms
     → expected null not to be null
   × MfaSetup Component (M47b) > 3단계 백업코드 저장 확인 체크 전에는 완료 버튼이 disabled 상태이고 체크 후 활성화된다 2ms
     → expected undefined to be true // Object.is equality

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  client/src/components/admin/MfaSetup.test.tsx > MfaSetup Component (M47b) > QR <img> src가 data:image/svg+xml 로 시작한다
AssertionError: expected null not to be null
 ❯ client/src/components/admin/MfaSetup.test.tsx:182:21
    180|     const vdom = harness.renderComponent(() => MfaSetup({}));
    181|     const img = findElement(vdom, (el) => el?.type === "img");
    182|     expect(img).not.toBeNull();
       |                     ^
    183|     expect(img?.props?.src).toMatch(/^data:image\/svg\+xml/);

 FAIL  client/src/components/admin/MfaSetup.test.tsx > MfaSetup Component (M47b) > 3단계 백업코드 저장 확인 체크 전에는 완료 버튼이 disabled 상태이고 체크 후 활성화된다
AssertionError: expected undefined to be true // Object.is equality

- Expected: 
true

+ Received: 
undefined

 ❯ client/src/components/admin/MfaSetup.test.tsx:208:42
    206|     const completeBtn = buttons.find((b: any) => b.props?.children ===…
    207|     expect(completeBtn).toBeDefined();
    208|     expect(completeBtn?.props?.disabled).toBe(true);
```
- **복원 후 결과**: `6 passed (6)` (Exit Code 0)

---

### (3) `client/src/components/admin/MfaRecoveryPanel.test.tsx`
- **원복 대상**: `customer-home/client/src/components/admin/MfaRecoveryPanel.tsx` 권한 가드 및 단일 관리자 배너 로직
- **실패 출력**:
```text
 ❯ client/src/components/admin/MfaRecoveryPanel.test.tsx (4 tests | 2 failed) 28ms
   × MfaRecoveryPanel Component (M52) > manager 역할에게는 MFA 초기화 버튼이 렌더링되지 않는다 24ms
     → expected '<button data-slot="button" class="inl…' not to contain 'mfa.recoveryResetBtn'
   × MfaRecoveryPanel Component (M52) > super_admin이 1명일 때 상단 경고 배너가 렌더링된다 2ms
     → expected '' to contain 'mfa.recoverySingleAdminWarning'

⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯

 FAIL  client/src/components/admin/MfaRecoveryPanel.test.tsx > MfaRecoveryPanel Component (M52) > manager 역할에게는 MFA 초기화 버튼이 렌더링되지 않는다
AssertionError: expected '<button data-slot="button" class="inl…' not to contain 'mfa.recoveryResetBtn'

Expected: "mfa.recoveryResetBtn"
Received: "<button ...>...mfa.recoveryResetBtn</button>"

 FAIL  client/src/components/admin/MfaRecoveryPanel.test.tsx > MfaRecoveryPanel Component (M52) > super_admin이 1명일 때 상단 경고 배너가 렌더링된다
AssertionError: expected '' to contain 'mfa.recoverySingleAdminWarning'

- Expected
+ Received
- mfa.recoverySingleAdminWarning
```
- **복원 후 결과**: `4 passed (4)` (Exit Code 0)

---

## 4. 검증 결과 (`verify: cd customer-home && node scripts/check-artifacts.mjs M52 && npm run harness`)

```text
✅ [check-artifacts] Batch M52: All 4 file(s), 10 grep pattern(s), and 1 wired symbol(s) verified successfully.
```

`npm run harness` 실행 결과:
- 정적 무결성 검사 (TypeScript strict mode, esbuild bundle, router bindings, line-limit 200줄): PASS
- 비즈니스 산식 및 보안 검증: PASS
- E2E 라이프사이클 시뮬레이션: PASS
- **종합 결과**: 0 Errors, Exit Code 0.

---

## 5. 미처리 항목 및 특이사항
- 미처리 항목: 없음 (계획된 6개 작업 항목 전부 완수)
- 미커밋 파일 유지: `_prod_batches/ARTIFACTS.json` 등 사전 존재하던 미커밋 변경 보존
- 원격 푸시: 규칙에 따라 푸시하지 않음 (Do NOT push 준수)
