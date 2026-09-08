---
intent: firebaseAdminProcedure가 manager로 올라간 뒤, agent 등급 관리자 페이지가 쓰는 프로시저만 agent로 되돌려 화면이 마비되지 않게 한다 (기계적 표 기반)
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/*.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/_prod_batches_reports/G2a3-tier-table.md
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npx tsc --noEmit && test -s _prod_batches_reports/G2a3-tier-table.md
attempt: 1
prior_failure:
  - none
open:
  - none
---

# G2a-3 — 프로시저 등급 표 + 라우터 반영 (5분 안에)

> 실행 순서: G2a-2 완료 후. 하네스·전체 테스트 실행 금지(verify = tsc + 표 파일 존재).

## 사실
- `firebaseAdminProcedure`는 이제 `managerProcedure`다(trpc.ts). 이 프로시저를 쓰는 라우터: adminOps 65, partnerAdmin 31, products 5, adminAssets 3, systemConfigs 3, misc 2, consultationLocks 2.
- `client/src/App.tsx`의 `minRole`: **agent** = AdminDashboard·AdminCustomers·AdminCallCenter·AdminPlannerMbo·AdminPartnerLeads·AdminReferralPerformance / **president** = AdminUserApproval·AdminPartnerFrontend·AdminPartnerSiteSettings / **developer** = AdminAuditLog·AdminDeveloperConsole / 나머지 = manager.

## 할 일
1. `client/src/pages/Admin*.tsx`와 `client/src/components/admin/**/*.tsx`에서 `trpc\.([a-zA-Z]+)\.([a-zA-Z]+)\.(useQuery|useMutation|useInfiniteQuery|fetch|mutate)`를 grep해 (파일 → router.proc) 목록을 만든다. 컴포넌트는 그것을 import하는 페이지의 minRole을 따른다(import 관계 grep).
2. 프로시저별 **최종 등급 = 사용하는 페이지 minRole의 최솟값**(agent 페이지가 하나라도 쓰면 agent). 아무 페이지도 안 쓰면 현재 등급 유지(manager).
3. 표를 `customer-home/_prod_batches_reports/G2a3-tier-table.md`에 저장(열: router.proc | 이전 프로시저 종류 | 최종 등급 | 근거 페이지(minRole)). **agent로 판정된 것만** 라우터에서 `firebaseAgentProcedure`로 바꾼다. president/developer 페이지 전용은 `presidentProcedure`/`developerProcedure`로.
4. `npx tsc --noEmit` 0 오류.

## 하지 말 것
- 프로시저 본문·입력 스키마 수정 금지(등급 식별자 한 단어만). 클라이언트 수정 금지. **200줄 초과 금지**(라우터 줄 수 불변).

## 보고
표 파일 경로 / agent로 되돌린 프로시저 수 / tsc 출력
