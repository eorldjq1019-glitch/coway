# REPORT_PL-FMT1: 날짜 2자리 연도 4곳 4자리 변경 및 모바일 상단바 셀렉트 높이 개선

## 1. 수정한 파일 목록 (owns 대조)
- `customer-home/client/src/pages/AdminPartnerAnalytics.tsx`: `dateStyle: "short"` -> `dateStyle: "medium"` (151행)
- `customer-home/client/src/components/admin/partner-referrals/PerformanceUsageList.tsx`: `dateStyle: "short"` -> `dateStyle: "medium"` (68행)
- `customer-home/client/src/components/admin/partner-referrals/PerformanceRow.tsx`: `dateStyle: "short"` -> `dateStyle: "medium"` (118행)
- `customer-home/client/src/components/admin/RewardAdjustmentsPanel.tsx`: `dateStyle: "short"` -> `dateStyle: "medium"` (76행)
- `customer-home/client/src/components/admin/AgentStatusBar.css`: `.agent-status-bar` 에 `min-height: 36px; box-sizing: border-box;`, `.agent-status-select` 에 `min-height: 28px; height: 28px; line-height: 28px;` 추가
- `customer-home/client/src/components/admin/AdminBranchSelector.css`: `.admin-branch-select` 에 `min-height: 32px; height: 32px; max-width: 42vw; text-overflow: ellipsis;` 추가
- `customer-home/client/src/components/admin/fmt1.dateTopbar.test.ts`: 신규 테스트 (dateStyle 검증, fmtKst medium 출력 검증, topbar CSS select min-height 검증)
- `_prod_batches/REPORT_PL-FMT1.md`: 본 리포트

## 2. 변경 줄 (Diff Summary)
```diff
diff --git a/customer-home/client/src/components/admin/AdminBranchSelector.css b/customer-home/client/src/components/admin/AdminBranchSelector.css
@@ -25,4 +25,8 @@
   border-radius: var(--admin-radius-sm);
   outline: none;
   cursor: pointer;
+  min-height: 32px;
+  height: 32px;
+  max-width: 42vw;
+  text-overflow: ellipsis;
 }
diff --git a/customer-home/client/src/components/admin/AgentStatusBar.css b/customer-home/client/src/components/admin/AgentStatusBar.css
@@ -7,6 +7,8 @@
   border-radius: var(--admin-radius-pill, 999px);
   border: 1px solid var(--admin-card-border);
   box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
+  min-height: 36px;
+  box-sizing: border-box;
 }
@@ -27,6 +29,9 @@
   cursor: pointer;
   outline: none;
   padding-right: 4px;
+  min-height: 28px;
+  height: 28px;
+  line-height: 28px;
 }
diff --git a/customer-home/client/src/components/admin/RewardAdjustmentsPanel.tsx b/customer-home/client/src/components/admin/RewardAdjustmentsPanel.tsx
-                  <time>{fmtKst(item.createdAt, { dateStyle: "short" })}</time>
+                  <time>{fmtKst(item.createdAt, { dateStyle: "medium" })}</time>
diff --git a/customer-home/client/src/components/admin/partner-referrals/PerformanceRow.tsx b/customer-home/client/src/components/admin/partner-referrals/PerformanceRow.tsx
-          {item.lastUsageAt ? fmtKst(item.lastUsageAt, { dateStyle: "short" }) : "—"}
+          {item.lastUsageAt ? fmtKst(item.lastUsageAt, { dateStyle: "medium" }) : "—"}
diff --git a/customer-home/client/src/components/admin/partner-referrals/PerformanceUsageList.tsx b/customer-home/client/src/components/admin/partner-referrals/PerformanceUsageList.tsx
-                    {fmtKst(u.createdAt, { dateStyle: "short", timeStyle: "short" })}
+                    {fmtKst(u.createdAt, { dateStyle: "medium", timeStyle: "short" })}
diff --git a/customer-home/client/src/pages/AdminPartnerAnalytics.tsx b/customer-home/client/src/pages/AdminPartnerAnalytics.tsx
-                        {fmtKst(item.createdAt, { dateStyle: "short", timeStyle: "short" })}
+                        {fmtKst(item.createdAt, { dateStyle: "medium", timeStyle: "short" })}
```

## 3. verify 실행 결과 (exit code 0)
`cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness` 실행 결과:
```text
📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 191.69초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 미처리 항목
- 없음 (계획서 요구사항 100% 충족)

## 5. 범위 밖 발견 사항
- 없음
