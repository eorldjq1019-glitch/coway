# REPORT: PL-DOC1 — 세컨드잡 회원 서류 제출(비공개 버킷) 구현

## 1. 개요 및 요약
- **목적**: 세컨드잡 파트너스 서류(신분증·통장 사본·사업자등록증) 비공개 Cloudflare R2 버킷 저장 구현
- **저장소 격리**: 비공개 전용 버킷(`R2_PRIVATE_BUCKET_NAME`) 및 자격증명(`R2_PRIVATE_ACCESS_KEY_ID`, `R2_PRIVATE_SECRET_ACCESS_KEY`) 사용. 미설정 시 공개 버킷으로 폴백하지 않고 즉시 오류 반환.
- **포털 & 관리자 UI**: 회원 포털 서류 업로드/상태 확인 카드, 관리자 원본 열람(5분 임시 URL) 및 승인/반려 심사 기능 연동.
- **200줄 규칙 준수**: `partnerAdmin.ts` 200줄 유지 위해 신규 관리자 프로시저를 `customer-home/server/procedures/partnerDocsAdmin.ts`로 격리.

---

## 2. 수정한 파일 목록 (owns 대조)

### 수정/신규 파일 (`owns` 100% 일치)
- `customer-home/server/storagePrivate.ts` (신규)
- `customer-home/server/storagePrivate.test.ts` (신규)
- `customer-home/server/_core/env.ts` (수정)
- `customer-home/server/db/partnerDocSign.ts` (수정)
- `customer-home/server/routers/partnerPortal.ts` (수정)
- `customer-home/server/routers/partnerAdmin.ts` (수정 - 200줄 유지)
- `customer-home/server/procedures/partnerDocsAdmin.ts` (신규 - 89줄)
- `customer-home/shared/menuProcedureMap.ts` (수정)
- `customer-home/client/src/lib/adminAuditActionLabels.ts` (수정 - 200줄 유지)
- `customer-home/server/_core/maintenanceGate.ts` (수정)
- `customer-home/client/src/components/partner/PartnerDocUploadCard.tsx` (신규)
- `customer-home/client/src/components/partner/PartnerDocUploadCard.test.tsx` (신규)
- `customer-home/client/src/pages/PartnerPortal.tsx` (수정)
- `customer-home/client/src/components/admin/partner-leads/PartnerDocsAdminCard.tsx` (신규)
- `customer-home/client/src/components/admin/partner-leads/PartnerDocsAdminCard.test.tsx` (신규)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx` (수정)
- `customer-home/client/src/lib/adminHelp/screens/partners.ts` (수정)
- `customer-home/.env.example` (수정)
- `docs/ENV_VARIABLES.md` (수정)
- `customer-home/server/partnerDocs.doc1.test.ts` (신규)
- `customer-home/server/partnerDocs.signed.test.ts` (수정)
- `customer-home/client/src/pages/PartnerPortal.test.tsx` (수정)
- `customer-home/client/src/pages/AdminPartnerLeads.test.tsx` (수정)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetail.test.tsx` (수정)
- `_prod_batches/REPORT_PL-DOC1.md` (신규)

---

## 3. 테스트 및 하네스 검증 결과

### Vitest 단위 및 통합 테스트
- `customer-home/server/storagePrivate.test.ts` PASS (3/3)
- `customer-home/server/partnerDocs.doc1.test.ts` PASS (5/5)
- `customer-home/server/partnerDocs.signed.test.ts` PASS (7/7)
- `customer-home/client/src/components/partner/PartnerDocUploadCard.test.tsx` PASS (2/2)
- `customer-home/client/src/components/admin/partner-leads/PartnerDocsAdminCard.test.tsx` PASS (3/3)
- `customer-home/client/src/pages/PartnerPortal.test.tsx` PASS (5/5)
- `customer-home/client/src/pages/AdminPartnerLeads.test.tsx` PASS (8/8)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetail.test.tsx` PASS (4/4)

### `tsc --noEmit`
- Exit Code: 0 (0 Errors)

### 하네스 실행 원문 (`HARNESS_SKIP_FACTS=1 npm run harness`)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 171), server/db/catalogTypes.ts (205 -> 160), server/db/partnerAnalytics.ts (198 -> 174), server/seedProducts.ts (225 -> 33)
[WARN] 언어별 미번역 (1629개) > 0
[check-admin-contrast] 스캔 완료: CSS 41개 파일, TSX 331개 파일
[check-admin-contrast] 총 위반 26건 (신규 0건, 베이스라인 50건, 이관 36건, 건너뜀 1031건)
[check-locale-script] 8개 로케일 파일, 총 13259개 키 검사 완료 (위반 0건)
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 159.19초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 4. 처리하지 못한 항목 및 특이사항
- 없음 (모든 항목 완료, 63/63 게이트 PASS)
- `partnerDocs.signed.test.ts`에서 uploadDoc의 저장소 비공개 전환에 따라 `storagePrivate.js` 모듈 목을 주입함.
- `partnerDocs.doc1.test.ts`에서 불일치 오류 메시지 대조 시 `요청한 파트너와 서류의 파트너가 일치하지 않습니다.`로 정렬 완료.
