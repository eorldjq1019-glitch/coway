# PROGRESS_ADMINPATH

## 1. 바꾼 파일 목록 및 변경 수 (총 16개 파일 수정/생성)

1. `customer-home/client/src/lib/adminPath.ts`: 신규 생성 (ADMIN_BASE 및 adminPath 함수 정의)
2. `customer-home/client/src/App.tsx`: 라우트 31개 경로 및 location.startsWith 체크를 ADMIN_BASE / adminPath 로 변경
3. `customer-home/client/src/components/admin/AdminIntegrationSettings.tsx`: 개발자 콘솔 바로가기 링크 adminPath 로 변경
4. `customer-home/client/src/components/admin/AdminNavAccordion.tsx`: NAV_GROUPS 23개 메뉴 href 를 ADMIN_BASE / adminPath 로 변경
5. `customer-home/client/src/components/admin/HqSettlementUpload.tsx`: 파트너 허브 이동 링크 adminPath 로 변경
6. `customer-home/client/src/hooks/useNewLeadAlert.ts`: 신규 리드 토스트 클릭 이동 경로 adminPath 로 변경
7. `customer-home/client/src/main.tsx`: window.location.pathname.startsWith 체크를 ADMIN_BASE 로 변경
8. `customer-home/client/src/pages/AdminAuth.tsx`: 권한 부족 화면의 대시보드 복귀 링크를 ADMIN_BASE 로 변경
9. `customer-home/client/src/pages/AdminDashboard.tsx`: 헤더 버튼, 토스트, 메트릭 카드, 피드 네비게이션 링크를 adminPath 로 변경
10. `customer-home/client/src/pages/AdminLoginForm.tsx`: 로그인 성공 시 setLocation 을 ADMIN_BASE 로 변경
11. `customer-home/client/src/pages/AdminShell.tsx`: isPiiRoute 내 경로 비교를 adminPath 로 변경
12. `customer-home/client/src/pages/AdminSystem.tsx`: 개발자 콘솔 이동 링크를 adminPath 로 변경
13. `customer-home/client/src/lib/adminNav.test.ts`: 라우트 정규식 파싱 및 테스트 경로를 adminPath / ADMIN_BASE 로 변경
14. `customer-home/client/public/robots.txt`: Disallow: /admin 4줄 제거 (새 주소 비노출 유지)
15. `customer-home/vercel.json`: /ops-f4zbc3ay/(.*) 및 /ops-f4zbc3ay 에 X-Robots-Tag(noindex, nofollow) 및 Cache-Control(no-store) 헤더 추가
16. `partners-recruiting/shared/collections.ts`: ADMIN_PARTNER_LEADS_PATH = "/ops-f4zbc3ay/partner-leads" 로 변경 및 동기화 주석 추가

## 2. grep 검증 결과 (PLAN.md 2번 항목)
명령: `grep -rnE "[\"'\`]/admin([/\"'\`?]|$)" customer-home/client/src --include=*.ts --include=*.tsx | grep -v "\.test\." | grep -v "/api/admin"`
결과: 0줄 (일치 항목 없음)

## 3. verify 실행 결과 (끝 10줄)
```
 RUN  v4.1.11 A:/안티그래비티/코웨이-laneUX3/partners-recruiting

 Test Files  6 passed (6)
      Tests  19 passed (19)
   Start at  05:04:52
   Duration  796ms (transform 399ms, setup 152ms, import 826ms, tests 177ms, environment 1ms)
```
(종합 결과: customer-home 116 passed / 503 passed, partners-recruiting 6 passed / 19 passed, tsc 0-errors, exit code 0)
