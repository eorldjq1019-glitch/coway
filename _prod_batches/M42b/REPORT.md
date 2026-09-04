# M42b 배치 실행 결과 보고서 (REPORT)

> **M42b: 셸 이중 렌더 제거 + 죽은 코드 삭제 + 폰 3화면 최적화**
> 플랜: `_prod_batches/M42_ADMIN_PLAN.md`
> 검증 명령: `cd customer-home && npm run check && npx vitest run && npm run build && node scripts/check-artifacts.mjs M42b && npm run harness` (전체 exit code: 0 PASS)

---

## 1. 개요 및 구현 내역

1. **파트너 페이지 6종 Dual Export 및 허브 셸 이중 렌더 완전 제거**:
   - `customer-home/client/src/pages/AdminPartnerContent.tsx` (165줄):
     - `<AdminPartnerContentContent />` (순수 화면)와 `<AdminPartnerContentPage />` (AdminShell 포함) 분리 export.
   - `customer-home/client/src/pages/AdminPartnerFrontend.tsx` (51줄):
     - `<AdminPartnerFrontendContent />`와 `<AdminPartnerFrontendPage />` 분리 export.
   - `customer-home/client/src/pages/AdminPartnerCampaigns.tsx` (177줄):
     - `<AdminPartnerCampaignsContent />`와 `<AdminPartnerCampaignsPage />` 분리 export.
   - `customer-home/client/src/pages/AdminPartnerMessages.tsx` (154줄):
     - `<AdminPartnerMessagesContent />`와 `<AdminPartnerMessagesPage />` 분리 export.
   - `customer-home/client/src/pages/AdminPartnerAnalytics.tsx` (185줄):
     - `<AdminPartnerAnalyticsContent />`와 `<AdminPartnerAnalyticsPage />` 분리 export.
   - `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx` (139줄):
     - `<AdminPartnerSiteSettingsContent />`와 `<AdminPartnerSiteSettingsPage />` 분리 export.
   - `customer-home/client/src/pages/AdminPartnerHub.tsx` (80줄):
     - 6개 파트너 탭 바디에서 순수 Content 컴포넌트만 임포트하여 렌더링함으로써 허브 내부에서 `AdminShell`이 이중으로 중첩 렌더되던 구조적 버그 완전 해결.
   - `customer-home/client/src/pages/AdminPartnerHub.test.tsx` (122줄):
     - 허브 렌더 시 `AdminShell`이 정확히 1회만 마운트되는지 검증 (이중 렌더 0건).
     - 6개 파트너 Content 단독 렌더 시 `AdminShell` 0회 렌더 확인.
     - 6개 파트너 독립 Page 렌더 시 `AdminShell` 각 1회 정상 렌더 확인 (3/3 pass).

2. **미사용 코드 및 고아 CSS 8종 삭제 (Grep 0건 검증 완료)**:
   - 삭제 전 `grep -rn "<stem>" client/src` 참조 0건 전수 검증:
     - `AdminCatalog.tsx` (페이지 임포트 0건 확인 후 삭제)
     - `AgentGoalTracker.tsx` (임포트 및 사용 0건 확인 후 삭제)
     - `AdminAuditLog.css` (0 matches)
     - `AdminBulkEditPanel.css` (0 matches)
     - `AdminEnterpriseCenter.css` (0 matches)
     - `AdminImageEditor.css` (0 matches)
     - `AdminProductList.css` (0 matches)
     - `AdminReferralSettlementCard.css` (0 matches)
   - `scripts/harness/line-limit-baseline.json`에 삭제 대상 파일이 포함되어 있지 않음을 확인.

3. **모바일 375px 반응형 최적화 (인박스·고객·예약 사장님 폰 3화면)**:
   - `customer-home/client/src/pages/AdminShell.css`:
     - `@media (max-width: 768px)` 브레이크포인트 추가.
     - 모바일에서 사이드바를 상단 햄버거 메뉴(`admin-shell-menu-toggle`) 기반 슬라이드 드로어로 축소 전환.
     - 모바일 본문 패딩을 `14px 12px 32px`로 최적화하여 375px 좁은 화면에서도 가로 스크롤 및 여백 낭비 방지.
   - `customer-home/client/src/pages/AdminPartnerLeads.css`:
     - 768px 미만에서 기존 6열 그리드(`min-width: 700px`) 고정 해제.
     - 행 항목을 플렉스 카드 레이아웃으로 변경하고 테이블 헤더를 숨겨 375px 모바일 카드 리스트로 전환.
   - `customer-home/client/src/pages/AdminInbox.tsx` (147줄):
     - 개인정보보호법(PIPA) 준수 전화번호 마스킹 유틸(`maskPhone`) 적용 (`010-****-1234`).
     - 모바일 카드 내 핵심 4열(이름, 마스킹 전화번호, 상담 단계, 배정 담당자) + SLA/재통화 정보가 명확히 표시되도록 레이아웃 개편.
     - 모바일 여백 `p-3 sm:p-6` 적용.
   - `customer-home/client/src/pages/AdminReports.tsx` (177줄):
     - 주간 4대 KPI 요약 카드를 `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`로 반응형화하여 375px에서 1열 카드로 부드럽게 폴백.
     - 고객 진입 경로별(entry channel) 성과 카드도 `grid-cols-1 sm:grid-cols-3`로 폴백.

4. **`AdminProtected` 403 표준 차단 화면 구축**:
   - `customer-home/client/src/components/admin/AdminProtected.tsx` (89줄):
     - 권한 부족(403) 시 단순 빈 화면 대신 "권한이 없습니다" 경고 헤더, "필요한 권한: {targetLabel}" 안내 박스, 그리고 `/admin` 홈으로 이동하는 직관적 버튼을 렌더링.
     - `ROLE_RANK` 권한 등급 비교에 따른 접근 제어 로직 완비.

---

## 2. 200줄 단일 책임 원칙 준수 현황

| 파일 경로 | 라인 수 | 200줄 준수 여부 |
|---|---|---|
| `customer-home/client/src/pages/AdminPartnerContent.tsx` | 165 | PASS |
| `customer-home/client/src/pages/AdminPartnerFrontend.tsx` | 51 | PASS |
| `customer-home/client/src/pages/AdminPartnerCampaigns.tsx` | 177 | PASS |
| `customer-home/client/src/pages/AdminPartnerMessages.tsx` | 154 | PASS |
| `customer-home/client/src/pages/AdminPartnerAnalytics.tsx` | 185 | PASS |
| `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx` | 139 | PASS |
| `customer-home/client/src/pages/AdminPartnerHub.tsx` | 80 | PASS |
| `customer-home/client/src/pages/AdminPartnerHub.test.tsx` | 122 | PASS |
| `customer-home/client/src/pages/AdminInbox.tsx` | 147 | PASS |
| `customer-home/client/src/pages/AdminReports.tsx` | 177 | PASS |
| `customer-home/client/src/components/admin/AdminProtected.tsx` | 89 | PASS |

---

## 3. 삭제 대상 파일 참조 사전 검증 (Grep Outputs)

```
$ node grep-check
AdminCatalog (page import) references: 0 []
AgentGoalTracker references (excluding self): 0 []
AdminAuditLog.css references: 0 []
AdminBulkEditPanel.css references: 0 []
AdminEnterpriseCenter.css references: 0 []
AdminImageEditor.css references: 0 []
AdminProductList.css references: 0 []
AdminReferralSettlementCard.css references: 0 []
✅ 8개 파일 전수 참조 0건 확인 후 안전하게 삭제 완료
```

---

## 4. 검증 파이프라인 실행 결과

### ① TypeScript 엄격 컴파일 검사 (`npm run check`)
```
> rental-home-experience@1.0.0 check
> tsc --noEmit
Exit Code: 0 (PASS)
```

### ② Vitest 단위 및 통합 테스트 (`npx vitest run`)
```
 Test Files  125 passed | 3 skipped (128)
      Tests  497 passed | 3 skipped (500)
   Duration  12.23s
Exit Code: 0 (PASS)
```

### ③ 프로덕션 서버 번들 및 번들링 빌드 (`npm run build`)
```
✓ 3855 modules transformed.
dist/server/index.js 478.8kb
✅ [build-i18n-shells] 8개 언어 정적 셸 생성 완료
Exit Code: 0 (PASS)
```

### ④ 아티팩트 및 래칫 검사 (`check-artifacts.mjs M42b`)
```
✅ [check-artifacts] Batch M42b: PASS (files, grep, wired, absent, maxLines, minCount verified)
Exit Code: 0 (PASS)
```

### ⑤ 종합 엔지니어링 하네스 20개 게이트 (`npm run harness`)
```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
📌 1계층: 정적 무결성 & 타입 & 테스트 가드 (12개 게이트 전건 통과)
📌 2계층: 비즈니스 산식 & 보안 가드 (5개 게이트 전건 통과)
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터 (3개 게이트 전건 통과)
------------------------------------------------------------
📊  검증 결과: 총 20개 게이트 중 20개 통과 / 0개 실패 (소요 시간: 22.42초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
Exit Code: 0 (PASS)
```
