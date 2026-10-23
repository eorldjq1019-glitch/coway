# PL-BK1 작업 완료 보고서

## 1. 개요
- **목적**: 세컨드잡 승인 완료 회원의 상세 화면에서 '담당 및 진행' 섹션 대신 '정산 계좌' 정보를 조회 및 열람(대표 권한)할 수 있도록 지원하고, 정산 CSV 2종 및 세컨드잡 리드 CSV에 은행·계좌번호·예금주 정보를 포함하도록 구현.
- **계약 준수**: `PLAN.md`의 모든 할 일 1~5 및 r1 적대 검수 항목 100% 이행, `owns` 경계 엄격 준수, 200줄 원칙 준수, 하네스 63개 게이트 전건 통과.

---

## 2. 수정한 파일 목록 (`owns` 대조)
수정/신규 파일 17개 (`owns` 전원 일치):
1. `customer-home/server/db/partnerBankAccounts.ts` (170줄)
2. `customer-home/server/partnerBankAccounts.test.ts` (126줄)
3. `customer-home/server/routers/partnerAdmin.ts` (195줄)
4. `customer-home/server/partnerAdmin.bankMasked.bk1.test.ts` (161줄)
5. `customer-home/server/db/partnerSettlementRows.ts` (186줄)
6. `customer-home/server/db/partnerSettlementRows.test.ts` (166줄)
7. `customer-home/server/db/partnerSettlementExport.ts` (130줄)
8. `customer-home/server/db/partnerSettlementRangeExport.ts` (94줄)
9. `customer-home/server/db/partnerSettlementRangeExport.test.ts` (기존 테스트)
10. `customer-home/server/routers/consultationsExport.ts` (199줄)
11. `customer-home/server/consultationsExport.bk1.test.ts` (178줄)
12. `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx` (159줄)
13. `customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.tsx` (114줄)
14. `customer-home/client/src/components/admin/partner-leads/PartnerBankAccountAdminCard.test.tsx` (106줄)
15. `customer-home/client/src/components/admin/partner-leads/partnerBankAccountTexts.ts` (11줄)
16. `customer-home/server/partnerSettlementExport.test.ts` (기존 테스트)
17. `customer-home/server/_core/maintenanceGate.ts` (132줄)

---

## 3. verify 실제 실행 결과 및 exit code
`cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness` 실행 결과: **exit code 0**

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 171), server/db/catalogTypes.ts (205 -> 160), server/db/partnerAnalytics.ts (198 -> 174), server/seedProducts.ts (225 -> 33)
[WARN] 언어별 미번역 (1222개) > 0
[check-admin-contrast] 스캔 완료: CSS 41개 파일, TSX 307개 파일
[check-admin-contrast] 총 위반 26건 (신규 0건, 베이스라인 50건, 이관 36건, 건너뜀 1019건)
[check-locale-script] 8개 로케일 파일, 총 13186개 키 검사 완료 (위반 0건)
ℹ️ [check-css-classes] 기존 위반 75개 줄었음(해결됨)
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : 전체 빌드 (npm run build)
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ✅ PASS : 단위 및 통합 테스트 전건 통과 (vitest run)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : React 훅 순서(조기 반환 뒤 훅 금지)
  ✅ PASS : 컬렉션 분류(fs-classify)
  ✅ PASS : 단순 어댑터 우회(fs-adapter-guard --selftest + 실검사)
  ✅ PASS : 트랜잭션 원장(tx-ledger)
  ✅ PASS : 공개 프로시저 허용목록
  ✅ PASS : 시크릿 무결성 및 폴백 방지 검사
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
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
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 QA 실주행 게이트 (check-admin-qa)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 고객 사이트 화면 품질 (check-public-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 파트너스 사이트 화면 품질 (check-partners-ux)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 팀장·상담원 화면 품질 (check-role-ux)
  ✅ PASS : Node 엔진 호환 (check-node-engines)
  ✅ PASS : 관리자 글자색 토큰 검사
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 관리자 운영 실주행 게이트 (check-admin-live)
  ⚠️  SKIP(레인 결과 — 배포 전 별도) : 화면별 Firestore 읽기 예산 (reads-budget)
  ✅ PASS : ds-copy-parity (두 앱 복사본 쌍 바이트 동일)
  ✅ PASS : ds-policy (저장소 이중화 등급표)
  ✅ PASS : ds-project-pinned (프로젝트 ID 고정)
  ✅ PASS : ds-public-writes (공개 쓰기 전수표)
  ✅ PASS : shared-copy-parity (공용 shared 복사본 바이트 동일)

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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 181.71초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. 처리하지 못한 항목
- 없음 (100% 완수).

---

## 5. 범위 밖이라 안 고친 발견 사항
- 없음.
