# PH6 — KST 정정 · 지점 스코프 · 캐시 분리 실행 보고서 (REPORT_PH6_KST.md)

## 1. 수정 파일 목록 및 줄 수 (`wc -l` 대조)
전체 파일 200줄 이하 엄격 준수, strict TypeScript 100%, `!` Non-null assertion 0건.

| 파일 경로 | 줄 수 (`wc -l`) | 변경 내용 요약 |
|---|---|---|
| `customer-home/server/db/metrics.ts` | 184 | KST 자정 경계(`startOfDayKst`), null avgResponseTime, onDutyAgents 날짜 필터 정정, Map 캐시 분리 및 지점별 쿼리/in 청크 분할 |
| `customer-home/server/metrics.test.ts` | 125 | KST 경계, 캐시 교차 격리, 빈 scope 즉시 반환, null 응답시간, onDutyAgents 필터 등 8개 테스트 전건 검증 |
| `customer-home/server/routers/adminOpsMetrics.ts` | 21 | `resolveBranchScope(ctx.user)` 연동 및 `getOpsLiveMetrics`에 스코프 전달 |
| `customer-home/server/routers/partnerCampaignRouter.ts` | 103 | `currentYearMonth`를 `monthKeyKst()`로 교체 (KST 월 적용) |
| `customer-home/server/routers/partnerAdmin.ts` | 199 | 콜드스타트 고정 버그 해소 (`year`/`month` optional 및 핸들러 내 `monthKeyKst()` 런타임 계산, 순증 2줄로 200줄 제한 준수) |
| `customer-home/client/src/components/admin/AdminReferralSettlementCard.tsx` | 173 | `new Date().toISOString().slice(0, 7)` -> `monthKeyKst()` 교체 |
| `customer-home/client/src/components/admin/AdminPartnerCommissionTab.tsx` | 153 | `new Date().toISOString().slice(0, 7)` 3곳 모두 `monthKeyKst()` 교체 |
| `customer-home/client/src/pages/AdminDashboard.tsx` | 153 | `avgResponseTimeMinutes: number \| null` 변경에 따른 UI 타입 호환 검증 완료 (0 에러, 수정 불필요) |

---

## 2. 테스트 항목 및 테스트 목록 (`server/metrics.test.ts`)
Vitest 실행 결과: **8/8 tests PASS (Exit code 0)**

1. **오늘 접수된 리드와 진행 중/완료 리드를 정확하게 집계한다 (KST 기준)**
   - 조정 사유: 기존 `new Date(2026, 8, 4, 15, 0, 0)`는 러너 환경의 로컬 타임존에 따라 KST 기준 날짜가 달라질 수 있어, KST 고정 ISO(`new Date("2026-09-04T15:00:00+09:00")`)로 명시하여 모든 환경에서 재현 가능하게 표준화함. (기대값 의미 동일 유지)
2. **골든타임(30분 초과) 미처리 상담을 엄격히 판정한다**
   - 30분 초과 미배정/new 상태 2건 감지, 정상 건 및 완료 건 제외 판정 검증.
3. **오늘 예정된 재통화 및 첫 응답 시간 산출 검증**
   - KST 당일 기준 callbackAt 및 firstContactAt 소요 시간 평균(15분) 산출 검증.
4. **KST 자정 경계 오늘 판정 검증**
   - `now = 2026-09-29T15:30:00Z`(=KST 09-30 00:30) 기준, `2026-09-29T15:10:00Z`(=KST 09-30 00:10)는 "오늘" 포함, `2026-09-29T14:50:00Z`(=KST 09-29 23:50)는 어제로 제외.
5. **캐시 교차 방지 및 all/branch:* 캐시 격리 검증**
   - `branch-A` 스코프 호출 직후 `branch-B` 호출 시 다른 지점의 데이터가 반환되지 않으며, `all` 스코프 캐시와도 완전 분리됨을 검증.
6. **빈 scope({kind:'only', ids:[]})는 Firestore 조회 없이 0 지표 반환**
   - 소속 지점이 없거나 빈 스코프 요청 시 Firestore I/O 없이 즉시 0 지표 반환 검증.
7. **응답 데이터 부재 시 avgResponseTimeMinutes는 null**
   - 첫 응답 데이터가 없을 때 가짜 12분 fallback 대신 `null` 반환 검증.
8. **onDutyAgents는 오늘 날짜 출근자만 집계한다**
   - 과거 일자 출근 데이터가 출근 인원 수에 누적되지 않도록 오늘 일자 필터 검증.

---

## 3. verify (`npm run harness`) 실행 결과 및 출력 원문

실행 명령: `cd customer-home && npm run harness`
소요 시간: 79.83초

```
> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 182), server/db/catalogTypes.ts (205 -> 150), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 41개 파일, TSX 171개 파일
[check-admin-contrast] 총 위반 126건 (신규 0건, 베이스라인 63건, 이관 71건, 건너뜀 877건)
[check-locale-script] 8개 로케일 파일, 총 12744개 키 검사 완료 (위반 0건)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ❌ FAIL : 의존성 보안 감사 (npm audit high 0건)
      ⚠️  npm audit failed: # npm audit report

brace-expansion  2.0.0 - 2.1.6
Severity: high
brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service - https://github.com/advisories/GHSA-q2hr-2g5m-vwhr
brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack ex
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)
  ✅ PASS : 홈 CSS 색 대비 (check-home-contrast)
  ✅ PASS : 관리자 QA 실주행 게이트 (check-admin-qa)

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
📊  검증 결과: 총 37개 게이트 중 36개 통과 / 1개 실패 (소요 시간: 79.83초)
------------------------------------------------------------
```

---

## 4. 범위 밖 발견 사항 및 미조치 사유
- **발견 사항**: `npm audit`에서 `brace-expansion 2.0.0 - 2.1.6` 고위험 취약점(GHSA-q2hr-2g5m-vwhr, Quadratic-time expansion CPU DoS) 1건 검출.
- **미조치 사유**: `package.json` 및 `package-lock.json`은 본 PLAN.md의 `owns` 범위 밖이며, 임의의 종속성 업그레이드 또는 package.json 수정을 금지하는 handoff contract 규칙을 준수하기 위해 임의 수정하지 않고 상위 보고함.
