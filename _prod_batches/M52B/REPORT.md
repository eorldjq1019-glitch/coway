# M52B 작업 보고서 — MFA 복구 UI 라우트 등록 + 백업코드 경고 정정

## 1. 구현 요약
1. **라우트 및 내비게이션 배선**:
   - `App.tsx`에 `/admin/staff-approvals` 라우트 등록 (`minRole="manager"`).
   - `AdminNavAccordion.tsx` 운영 설정 그룹의 `minRole`을 `"manager"`로 조정하고 `"직원 권한·MFA"` 메뉴 항목 등록 (manager 이상 표시, MFA 리셋 버튼은 super_admin만 표시).
   - `AdminStaffApprovals.tsx`의 접근 권한에 `manager` 포함 및 `MfaRecoveryPanel` 상단 배너/행별 버튼 분리 적용.
2. **배너 단일화 (`variant="banner" | "row"`)**:
   - `MfaRecoveryPanel.tsx`에 `variant?: "banner" | "row"` 인터페이스 추가.
   - `variant="banner"`: 상단에 단 1회만 단일 최고관리자 경고 배너 렌더링.
   - `variant="row"`: 행별 MFA 초기화 버튼만 렌더링(배너 중복 렌더링 원천 차단).
3. **`challenge.verify` 잔여 백업코드 반환 및 `MfaChallenge` 경고 정정**:
   - `securityMfa.ts`의 `challenge.verify`에서 TOTP 인증 경로에서도 `backupCodesRemaining` 및 `remainingBackupCodes` 반환.
   - `MfaChallenge.tsx`에서 `backupCodeUsed &&` 종속을 제거하여 잔여 백업코드가 ≤ 2개이면 로그인 방식(TOTP/백업코드)과 무관하게 즉시 재발급 경고 배너로 전환.
4. **QR 코드 8KB 캡 및 안내 텍스트 표시**:
   - `securityMfa.ts`에서 생성된 `qrSvg` 길이가 8192바이트 초과 시 `qrSvg: null`로 폴백 처리하여 텍스트 시크릿만 제공.
   - `MfaSetup.tsx`에서 `qrSvg` 존재 시 `mfa.qrTitle` 및 `mfa.qrDesc`를 정상 표시.
5. **감사로그 시크릿 노출 방지 테스트 실효화**:
   - `securityMfa.ts`에 `setMfaAuditLoggerForTests` DI 훅을 제공하여 테스트 환경에서 감사로그 페이로드를 스파이 검증.
   - `enroll.start` 시 감사로그를 기록하고 페이로드에 `secret` 및 `qrSvg`가 포함되지 않음을 단언.

---

## 2. 신규 테스트 및 임시 원복 시 실패 출력 (Failing Output on Revert)

### (1) `server/mfa.router.test.ts` — 시크릿 감사로그 미노출 검증
- **검증 내용**: `enroll.start` 감사로그 페이로드에 `secret` 문자열이 노출되지 않음을 단언.
- **임시 원복**: `securityMfa.ts`의 `mfa_enroll_start` 감사로그에 `afterJson: { secret }` 주입.
- **실패 출력**:
```text
FAIL  server/mfa.router.test.ts > Security MFA Router (M47b) > (2) enroll.start 성공 시 secret, otpauthUrl, 8개 backupCodes, qrSvg(<svg)를 반환하며 감사로그 및 콘솔에 시크릿/qrSvg가 노출되지 않는다
AssertionError: expected '[[{"actorId":"mgr_t2_1788620962984_49…' not to contain 'FJQT37EWXFRRSDMO2QEQHMNAXBTAZQD6'

Expected: "FJQT37EWXFRRSDMO2QEQHMNAXBTAZQD6"
Received: "[[{"actorId":"mgr_t2_1788620962984_49dqb","actorEmail":"mgr_t2@coway.test","action":"mfa_enroll_start","entityType":"user","entityId":"mgr_t2_1788620962984_49dqb","afterJson":{"secret":"FJQT37EWXFRRSDMO2QEQHMNAXBTAZQD6"}}]]"
 ❯ server/mfa.router.test.ts:59:33
```

### (2) `server/mfa.router.test.ts` — QR 코드 8KB 초과 시 null 반환 검증
- **검증 내용**: `QRCode.toString`이 8192바이트 초과 SVG를 반환할 때 `qrSvg`가 null인지 단언.
- **임시 원복**: `securityMfa.ts`에서 `length <= 8192` 캡을 제거하고 raw string 그대로 반환.
- **실패 출력**:
```text
FAIL  server/mfa.router.test.ts > Security MFA Router (M47b) > (2-b) qrSvg 길이가 8192바이트(8KB) 초과 시 qrSvg: null로 반환되고 시크릿만 제공된다
AssertionError: expected '<svg>xxxxxxxxxxxxxxxxxxxxxxxxxxxx…' to be null
 ❯ server/mfa.router.test.ts:83:28
     81|     const startRes = await caller.securityMfa.enroll.start();
     82|     expect(startRes.secret).toBeDefined();
     83|     expect(startRes.qrSvg).toBeNull();
       |                            ^
```

### (3) `server/mfa.router.test.ts` — TOTP 인증 시 잔여 백업코드 수 반환 검증
- **검증 내용**: TOTP 인증 성공 시에도 `backupCodesRemaining`이 8로 반환됨을 단언.
- **임시 원복**: `challenge.verify` 반환 객체에서 TOTP 경로의 잔여 백업코드 필드 제거.
- **실패 출력**:
```text
FAIL  server/mfa.router.test.ts > Security MFA Router (M47b) > (6-b) challenge.verify: TOTP 인증 성공 시에도 backupCodesRemaining 및 remainingBackupCodes를 반환한다
AssertionError: expected undefined to be 8 // Object.is equality

- Expected: 
8

+ Received: 
undefined
 ❯ server/mfa.router.test.ts:216:46
```

### (4) `client/src/components/admin/MfaRecoveryPanel.test.tsx` — 배너 단일화 검증
- **검증 내용**: super_admin 1명 + 행 3개 렌더 시 배너가 단 1개만 존재하는지 단언.
- **임시 원복**: `MfaRecoveryPanel`의 행(row) 렌더링 경로에서도 배너를 함께 렌더.
- **실패 출력**:
```text
FAIL  client/src/components/admin/MfaRecoveryPanel.test.tsx > MfaRecoveryPanel Component (M52) > super_admin 1명 + 행 3개 렌더 시 배너 DOM 1개
AssertionError: expected 4 to be 1 // Object.is equality

- Expected
+ Received

- 1
+ 4 
 ❯ client/src/components/admin/MfaRecoveryPanel.test.tsx:106:34
```

### (5) `client/src/components/admin/MfaChallenge.test.tsx` — TOTP 로그인 시 잔여 백업코드 경고 검증
- **검증 내용**: TOTP 인증 응답 `backupCodesRemaining: 1`일 때 `onSuccess` 호출 없이 재발급 경고 배너로 전환됨을 단언.
- **임시 원복**: `MfaChallenge.tsx`에 `data?.backupCodeUsed &&` 조건을 다시 추가.
- **실패 출력**:
```text
FAIL  client/src/components/admin/MfaChallenge.test.tsx > MfaChallenge Component (M52B) > TOTP 로그인 응답 remaining=1일 때 onSuccess가 아닌 재발급 경고 배너가 표시된다
AssertionError: expected '<div class="rounded-2xl border border…' to contain 'mfa.recoveryLowWarning:1'

Expected: "mfa.recoveryLowWarning:1"
Received: "<div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 ...>...<form>...</form>...</div>"
 ❯ client/src/components/admin/MfaChallenge.test.tsx:108:18
```

### (6) `client/src/components/admin/MfaSetup.test.tsx` — `mfa.qrTitle` 및 `mfa.qrDesc` 렌더링 검증
- **검증 내용**: `qrSvg` 존재 시 `mfa.qrTitle`과 `mfa.qrDesc` 텍스트 노드가 존재하는지 단언.
- **임시 원복**: `MfaSetup.tsx`에서 QR 타이틀/설명 영역 제거.
- **실패 출력**:
```text
FAIL  client/src/components/admin/MfaSetup.test.tsx > MfaSetup Component (M47b) > qrSvg가 존재할 때 mfa.qrTitle과 mfa.qrDesc가 렌더링된다
AssertionError: expected null not to be null
 ❯ client/src/components/admin/MfaSetup.test.tsx:236:25
```

### (7) `client/src/pages/AdminStaffApprovals.test.tsx` — 관리자 내비 메뉴 등록 검증
- **검증 내용**: `AdminNavAccordion`에서 manager 역할에게 `직원 권한·MFA` 항목이 노출되는지 단언.
- **임시 원복**: `AdminNavAccordion.tsx`에서 `직원 권한·MFA` 메뉴 항목 제거.
- **실패 출력**:
```text
FAIL  client/src/pages/AdminStaffApprovals.test.tsx > AdminStaffApprovals & AdminNavAccordion Routing (M52B) > AdminNavAccordion에서 manager 이상 역할에게 '직원 권한·MFA' 항목이 표시된다
AssertionError: expected '<div><div class="admin-nav-search"><s…' to contain '직원 권한·MFA'
 ❯ client/src/pages/AdminStaffApprovals.test.tsx:85:25
```

---

## 3. 200줄 단일 책임 원칙 준수 현황
- `customer-home/client/src/App.tsx`: 138 lines (PASS)
- `customer-home/client/src/pages/AdminStaffApprovals.tsx`: 91 lines (PASS)
- `customer-home/client/src/pages/AdminStaffApprovals.test.tsx`: 100 lines (PASS)
- `customer-home/client/src/components/admin/AdminNavAccordion.tsx`: 183 lines (PASS)
- `customer-home/client/src/components/admin/MfaRecoveryPanel.tsx`: 151 lines (PASS)
- `customer-home/client/src/components/admin/MfaRecoveryPanel.test.tsx`: 111 lines (PASS)
- `customer-home/client/src/components/admin/MfaChallenge.tsx`: 183 lines (PASS)
- `customer-home/client/src/components/admin/MfaChallenge.test.tsx`: 114 lines (PASS)
- `customer-home/client/src/components/admin/MfaSetup.tsx`: 170 lines (PASS)
- `customer-home/server/routers/securityMfa.ts`: 192 lines (PASS)
