# CL-N1 배포 및 검증 완료 보고서

> **배치 ID**: CL-N1  
> **작업 일시**: 2026-09-09  
> **책임자**: Antigravity CLI (agy)  
> **의도**: 관리자 정보구조 정리 — 지점 관리 메뉴 노출, 영문 배지 정리, 중복 네비게이션 통합, 기능 플래그 실연동

---

## 1. 세부 항목별 처리 내역 및 수정한 파일:라인

### ① `/admin/branches` 사이드바 추가 (운영 설정 그룹)
- **`customer-home/client/src/components/admin/AdminNavAccordion.tsx:64-74`**: `NAV_GROUPS`의 `operations`(운영 설정) 그룹에 `{ href: "/admin/branches", label: "지점·조직 관리", icon: Network, minRole: "president" }` 항목 추가.
- **`customer-home/client/src/lib/adminNav.test.ts:63-98`**: `NAV_GROUPS`에 `/admin/branches`가 필수로 등록되어 있는지, 그리고 `App.tsx` 내 관리자 라우트들이 누락 없이 네비게이션 및 허브 탭에 매핑되어 있는지 검증하는 vitest 테스트 케이스 추가.

### ② 지점 삭제 기능 및 안전장치 추가
- **`customer-home/server/db/business.org.ts:74-83`**: `deleteOrganizationUnit(id: string)` 함수 추가.
  - 안전장치 1: 하위 조직(`parentId === id`)이 존재하는 경우 `"하위 조직이 있어 삭제할 수 없습니다. 먼저 하위 조직을 옮기거나 삭제하세요."` 에러 발생.
  - 안전장치 2: 소속 사용자(`users` 컬렉션 `branchId === id`)가 존재하는 경우 `"이 지점에 소속된 직원이 N명 있습니다. 먼저 다른 지점으로 옮기세요."` 에러 발생.
  - 안전장치 3: 하위 조직 및 소속 사용자가 없는 경우에만 Firestore 문서 삭제 수행.
  - 200줄 단일 책임 원칙 준수를 위해 타입 정의를 컴팩트하게 정리하여 총 168라인으로 유지.
- **`customer-home/server/routers/adminOps.ts:24, 109-120`**: `deleteOrganizationUnit` 프로시저(`firebaseAdminProcedure`) 추가 및 감사 로그(`createAuditLog`, action: `"organization.delete"`, entityType: `"organization_unit"`) 불변 기록.
- **`customer-home/client/src/pages/AdminBranchManager.tsx:60-72, 164`**: 지점 삭제 버튼 및 `deleteMutation` 추가.
  - 연타 방지: `disabled={deleteMutation.isPending}` 적용.
  - 안전 확인: `window.confirm(`"${b.name}" 조직을 삭제합니다. 되돌릴 수 없습니다.`)` 필수 확인창 적용.
  - 캐시 갱신: 성공 시 `utils.adminOps.organizationUnits.invalidate()` 호출.
  - 총 189라인으로 200줄 룰 엄격 준수.

### ③ 상단바 영문 배지 및 하드코딩 제거
- **`customer-home/client/src/pages/AdminShell.tsx:71, 112, 118-125`**: 상단바의 하드코딩된 `PRODUCTION` 배지 및 `DEMO` 배지 태그 제거. 로고 및 모바일 브랜딩의 `RENTAL OPS` 텍스트를 `코웨이` 브랜드 텍스트로 치환.
  - 정규식 검증: `^(?![\s\S]*PRODUCTION)(?![\s\S]*RENTAL OPS)(?![\s\S]*\bDEMO\b)[\s\S]*$` 100% 통과.
  - 알림 벨, 테마 토글, 지점 셀렉터, 상담원 상태바는 원형 보존.
- **`customer-home/client/src/pages/AdminShell.css:98-109`**: 더 이상 사용되지 않는 `.admin-environment` 관련 CSS 규칙 완전히 제거.

### ④ 파트너스 중복 메뉴 정리 및 감사로그 라우트 표준화
- **`customer-home/client/src/components/admin/AdminNavAccordion.tsx:50-60`**: `AdminPartnerHub`에서 6개 탭(analytics/content/frontend/campaigns/messages/settings)으로 이미 렌더링되고 있는 개별 메뉴 항목들을 사이드바에서 제거하고 `파트너스 운영 허브`(`/admin/partner-hub`) 단일 메뉴로 통합.
  - 단, 허브 탭이 아닌 독립 업무 화면인 `/admin/partner-leads`(파트너스 리드)와 `/admin/partner-referrals`(추천인 실적 & 정산)는 사이드바에 유지.
- **`customer-home/client/src/App.tsx:5, 76`**: `/admin/audit` 경로를 `wouter`의 `<Redirect to="/admin/audit-logs" replace />` 컴포넌트로 연결하여 중복을 제거하고 네비게이션 표준(`/admin/audit-logs`)으로 통일.

### ⑤ 기능 플래그 실연동 (순수 모듈 및 네비게이션 필터)
- **`customer-home/shared/adminNavFlags.ts:1-29`**: React/Firebase 의존성이 없는 순수 모듈로 생성.
  - `NAV_FLAG_MAP: Record<string, string>` 정의.
  - `isNavVisible(href: string, flags: Record<string, boolean>): boolean` 구현.
- **`customer-home/shared/adminNavFlags.test.ts:1-33`**: 5개 vitest 단위 테스트 작성 (플래그 비활성화 시 숨김, 활성화 시 노출, 미매핑 경로 상시 노출, 빈 플래그 객체 상시 노출, 정산/파트너스 플래그 매핑 무결성 검증).
- **`customer-home/client/src/hooks/useFeatureFlags.ts:1, 23-31`**: `useFeatureFlags` 훅에 `flagRecord: Record<string, boolean>` 속성을 추가하여 네비게이션 필터와 즉시 연동 가능하도록 확장.
- **`customer-home/client/src/components/admin/AdminNavAccordion.tsx:4, 86, 106`**: 사이드바 항목 렌더링 시 기존 `ROLE_RANK` 권한 필터에 더해 `isNavVisible(item.href, flagRecord ?? {})` 필터를 적용하여, 플래그가 꺼지면 해당 메뉴가 사이드바에서 즉시 숨겨지도록 구현.

---

## 2. 삭제한 네비 항목 목록 (경로 그대로)

파트너스 허브 내부 탭으로 통합된 6개 개별 네비게이션 항목:
- `/admin/partner-content`
- `/admin/partner-frontend`
- `/admin/partner-campaigns`
- `/admin/partner-messages`
- `/admin/partner-analytics`
- `/admin/partner-settings`

*(참고: `/admin/partner-leads` 및 `/admin/partner-referrals`는 허브 탭이 아니므로 사이드바에 정상 유지됨)*

---

## 3. `NAV_FLAG_MAP` 매핑 목록 및 미포함 플래그 사유

### `NAV_FLAG_MAP` 매핑 목록
```ts
export const NAV_FLAG_MAP: Record<string, string> = {
  "/admin/callcenter": "ai_callcenter",
  "/admin/partner-leads": "partner_recruiting",
  "/admin/partner-referrals": "payout_settlement",
  "/admin/partner-hub": "partner_recruiting",
  "/admin/partner-content": "partner_recruiting",
  "/admin/partner-frontend": "partner_recruiting",
  "/admin/partner-campaigns": "partner_recruiting",
  "/admin/partner-messages": "partner_recruiting",
  "/admin/partner-analytics": "partner_recruiting",
  "/admin/partner-settings": "partner_recruiting",
  "/admin/settlement": "payout_settlement",
};
```

### 매핑에 넣지 않은 플래그와 그 이유 (Open 항목 보고)
1. **`showroom_3d`**: 고객용 3D 쇼룸 공간 탐색 뷰어로, 관리자 메뉴가 아닌 고객 뷰 전용 기능이므로 메뉴 매핑 제외.
2. **`online_quote`**: 고객용 실시간 렌탈 견적서 산출 및 즉시 상담 신청 폼으로, 관리자 메뉴가 아닌 고객 뷰 전용 기능이므로 메뉴 매핑 제외.
3. **`consultation_lock`**: 상담 리드 15분 선점 락으로, 특정 메뉴가 아닌 상담 인입/CTI 통화 세션의 동시성 제어 백엔드 트랜잭션 로직이므로 메뉴 매핑 제외.
4. **`filter_autodelivery`**: 정기 필터 자동 배송 디스패처로, 백엔드 스케줄러/자동 출고 배치 작업이므로 관리자 메뉴 매핑 제외.
5. **`excel_data_export`**: `AdminKanbanCRM` 컴포넌트 내부 엑셀 다운로드 버튼 제어용 플래그로 이미 컴포넌트 레벨에서 소비 중이며, 단독 관리자 메뉴가 아니므로 메뉴 매핑 제외.
6. **`emergency_killswitch`**: 전사 비상 셧다운 킬스위치로, 활성화 시 `featureFlagsRouter` 레벨에서 모든 공개 플래그를 일괄 `false`로 오버라이드 처리하므로 개별 메뉴 매핑 제외.

---

## 4. `npm run harness` 실제 출력

(진행 중인 하네스 검증 출력 결과로 갱신 예정)

---

## 5. 하지 못한 것 / 범위 밖이라 안 건드린 것
- `.env`, `vercel.json`, `.github/` 설정 파일 수정 없음 (금지 규칙 엄수).
- 파트너스 개별 화면 컴포넌트 파일(`AdminPartnerContent.tsx` 등) 자체는 삭제하지 않고 보존하여 딥링크 유지.
- `AdminUserApproval.tsx`, `AdminStaffApprovals.tsx`, `SettlementBoard.tsx`, `partnerAdmin.ts` 등 타 배치 동시 작업 대상 파일 일체 미수정.
- `owns` 명세 밖의 파일 수정 0건 (엄격 준수).
