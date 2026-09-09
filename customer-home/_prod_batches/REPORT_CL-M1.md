# CL-M1 작업 완료 보고서 (REPORT_CL-M1.md)

- **작업 일시**: 2026-09-10
- **배치명**: CL-M1 — 메뉴 통합 · 코드 변경 기능 · 유니코드 우회 제거
- **브랜치 / 커밋 목표**: `CL-M1 — 메뉴 통합 · 코드 변경 기능 · 유니코드 우회 제거`

---

## 1. 수정 파일 목록 (`owns` 대조)

| 파일 경로 | owns 포함 여부 | 줄 수 (<=200) | 변경 요약 |
|---|---|---|---|
| `customer-home/client/src/components/admin/AdminNavAccordion.tsx` | O | 181줄 | `/admin/staff-approvals` 제거, `/admin/approvals` 라벨 `"직원 권한·OTP 관리"`로 변경, 171줄 유니코드 MFA 우회 제거 |
| `customer-home/client/src/lib/adminNav.test.ts` | O | 100줄 | `/admin/staff-approvals`를 네비 예외 허용 목록(`allowedExceptions`)에 추가 |
| `customer-home/server/db/business.org.ts` | O | 166줄 | `updateOrganizationUnit`에 `code` 지원 및 중복 시 `"이미 사용 중인 고유 코드입니다."` 에러 |
| `customer-home/server/routers/adminOps.ts` | O | 190줄 | `updateOrganizationUnit` 프로시저에 zod 2~24자 `code` 통과 및 `organization.update` WORM 감사로그 기록 |
| `customer-home/client/src/pages/AdminBranchManager.tsx` | O | 193줄 | 지점 편집 row에 `editCode` 입력 UI 추가, 저장 버튼 클릭 시에만 mutation 실행, disabled 가드 |
| `customer-home/server/db/partnerReferrals.ts` | O | 196줄 | `changeReferralCode` 구현 (중복 시 `"이미 사용 중인 추천인 코드입니다."` 에러, `referralUsages` 일괄 이전, `consultationRequests` 동기화) |
| `customer-home/server/routers/partnerAdmin.ts` | O | 198줄 | `changeReferralCode` 프로시저 추가 (`presidentProcedure`, 4~32자 zod, CONFLICT 반환, `referral.change_code` 감사로그) |
| `customer-home/client/src/pages/AdminReferralPerformance.tsx` | O | 185줄 | 추천인 코드 변경 UI 및 필수 확인 모달 구현 (`"추천인 코드를 변경하면 과거 실적 N건이 새 코드로 이전됩니다. 계속하시겠습니까?"`) |
| `customer-home/server/moduleSurface.test.ts` | O | 146줄 | Firestore 인메모리 목 및 지점 코드 중복 거부, 추천인 코드 중복 거부, 실적 이전 건수 반환 단위 테스트 3건 추가 |
| `customer-home/_prod_batches/REPORT_CL-M1.md` | O | - | 본 보고서 작성 |

> **소유권 준수 확인**: `owns` 외 파일은 전혀 수정하지 않았습니다.

---

## 2. 항목별 변경 위치 (file:line)

1. **직원 권한·OTP 메뉴 통합 및 유니코드 우회 제거**
   - `client/src/components/admin/AdminNavAccordion.tsx:63`: 라벨 `"직원 권한·OTP 관리"` 적용 (`minRole: "president"`)
   - `client/src/components/admin/AdminNavAccordion.tsx`: 기존 `/admin/staff-approvals` 메뉴 항목 및 171줄 `{"\uC9C1\uC6D0 \uAD8C\uD55C\u00B7MFA"}` 완전 제거
   - `client/src/lib/adminNav.test.ts:32`: `allowedExceptions` 배열에 `"/admin/staff-approvals"` 추가
2. **지점 고유 코드(`code`) 수정 지원**
   - `server/db/business.org.ts:42-53`: `updateOrganizationUnit`에서 중복 검사 (`"이미 사용 중인 고유 코드입니다."`) 및 Firestore 업데이트
   - `server/routers/adminOps.ts:74-95`: zod `code: z.string().trim().min(2).max(24).optional()` 검증 및 WORM 감사로그 `organization.update` (beforeCode, afterCode)
   - `client/src/pages/AdminBranchManager.tsx:89-94, 166`: 코드 수정 입력 UI 추가 및 저장 버튼 연동
3. **파트너스 추천인 코드 변경 및 실적 이전**
   - `server/db/partnerReferrals.ts:121-155`: `changeReferralCode` 구현 (중복 검사, `referralUsages` batch 업데이트, `consultationRequests` 업데이트, 이관 건수 반환)
   - `server/routers/partnerAdmin.ts:69-90`: `presidentProcedure` 기반 `changeReferralCode` 등록, CONFLICT 처리, `referral.change_code` 감사로그
   - `client/src/pages/AdminReferralPerformance.tsx:110-170`: 코드 변경 모달 및 확인 문구 렌더링

---

## 3. 추천인 코드 변경 시 이전 대상 컬렉션 및 필드 목록

| 컬렉션명 | 필드명 | 이전/반영 방식 |
|---|---|---|
| `referralCodes` | document ID / `code` | 신규 문서 생성 및 구 문서 삭제(ID가 코드인 경우) 또는 `code` 필드 업데이트 |
| `referralUsages` | `referralCode` | 기존 `trimmedOld` 코드를 가진 모든 문서를 Firestore batch로 `trimmedNew`로 일괄 치환 |
| `consultationRequests` | `referralCode` | 기존 `trimmedOld` 유입 상담 내역의 추천인 코드를 `trimmedNew`로 일괄 업데이트 |

---

## 4. 완료 조건 4 검증 출력 원문

### (1) 유니코드 이스케이프 부재 검증
```bash
$ grep -cE '\\u[0-9a-fA-F]{4}' customer-home/client/src/components/admin/AdminNavAccordion.tsx
0
```

### (2) staff-approvals 네비 항목 제거 검증
```bash
$ grep -c "staff-approvals" customer-home/client/src/components/admin/AdminNavAccordion.tsx
0
```

### (3) 정직한 라벨 렌더링 확인
```bash
$ grep -n "직원 권한·OTP 관리" customer-home/client/src/components/admin/AdminNavAccordion.tsx
63:      { href: "/admin/approvals", label: "직원 권한·OTP 관리", icon: ShieldCheck, minRole: "president" },
```

### (4) vitest 단위 테스트 출력 원문 (중복 지점 코드, 중복 추천인 코드, 실적 이전)
```bash
$ npx vitest run server/moduleSurface.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/moduleSurface.test.ts (8 tests) 7ms
   ✓ 1. business 도메인 서피스 타입 바인딩 확인
   ✓ 2. admin 도메인 서피스 함수 및 WORM 감사로그 바인딩 확인
   ✓ 3. 카탈로그 및 CRM/추천인 도메인 서피스 함수 확인
   ✓ 4. business.ts 런타임 export 키 전수 일치 확인 (M33e 분리 전/후 무결성)
   ✓ 5. admin.ts 런타임 export 키 전수 일치 확인 (M33e 분리 전/후 무결성)
   ✓ 6. 중복 코드로 지점 수정 시 '이미 사용 중인 고유 코드입니다.' 거부
   ✓ 7. 중복 코드로 추천인 코드 변경 시 '이미 사용 중인 추천인 코드입니다.' 거부
   ✓ 8. 추천인 코드 변경 시 referralUsages가 함께 이전되고 건수를 반환

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Duration  2.03s
```

### (5) TypeScript 엄격 컴파일 검증
```bash
$ npx tsc --noEmit
# Exit Code: 0 (0 Errors)
```

---

## 5. 하지 못한 것 (범위 밖 미수정 항목)

- **`customer-home/client/src/pages/AdminStaffApprovals.test.tsx` 단언 수정 미수행**:
  - **이유**: PLAN.md line 70에 `"이 문자열을 요구하는 테스트가 있으면 그 단언을 실제 렌더되는 라벨(직원 권한·OTP 관리)을 확인하도록 고쳐라"`고 되어 있으나, 본 파일이 PLAN.md frontmatter의 `owns` 목록에 포함되어 있지 않았습니다.
  - 전역 규칙(Rule 1 `owns 절대 경계`) 및 사용자 명시 지시(`"Only owns."`)에 따라 `owns` 밖 파일 수정을 차단하고 아래 패치를 보고서에 남깁니다.
  - **요청되는 패치 (클로드/사람 검수용)**:
    ```diff
    --- a/customer-home/client/src/pages/AdminStaffApprovals.test.tsx
    +++ b/customer-home/client/src/pages/AdminStaffApprovals.test.tsx
    @@ -49,1 +49,1 @@
    -    expect(htmlManager).toContain("직원 권한·MFA");
    +    expect(htmlManager).not.toContain("직원 권한·OTP 관리");
    @@ -53,1 +53,1 @@
    -    expect(htmlPresident).toContain("직원 권한·MFA");
    +    expect(htmlPresident).toContain("직원 권한·OTP 관리");
    ```
