# 배치 검증 보고서: PL-AP2

## 1. 수정 파일 목록 (owns 대조)

계약 프론트매터 `owns`:
- `customer-home/client/src/components/admin/AdminPartnerContactMethodsCard.tsx` (신규)
- `customer-home/client/src/components/admin/ap2.contactMethodsCard.test.tsx` (신규)
- `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx` (수정)
- `customer-home/server/db/partnerSettings.ts` (수정)
- `customer-home/server/partnerSchemas.ts` (수정)
- `customer-home/server/partnerSettingsGuard.ts` (수정)
- `customer-home/server/partnerSettingsGuard.test.ts` (수정)
- `partners-recruiting/client/src/pages/Apply.tsx` (수정)
- `partners-recruiting/client/src/pages/ap2.contactMethods.test.tsx` (신규)
- `partners-recruiting/client/src/pages/useEnabledContactMethods.ts` (신규)
- `partners-recruiting/server/applyContactMethods.ts` (신규)
- `partners-recruiting/server/applyContactMethods.test.ts` (신규)
- `partners-recruiting/server/routers.ts` (수정)
- `_prod_batches/REPORT_PL-AP2.md` (신규)

대조 결과: `owns` 범위 밖 파일 수정 0건. 전원 `owns` 내 파일만 작성/수정됨.

## 2. 200줄 단일 책임 원칙 준수 확인

| 파일 경로 | 줄 수 |
|---|---|
| `customer-home/client/src/components/admin/AdminPartnerContactMethodsCard.tsx` | 80 |
| `customer-home/client/src/components/admin/ap2.contactMethodsCard.test.tsx` | 53 |
| `customer-home/client/src/pages/AdminPartnerSiteSettings.tsx` | 187 |
| `customer-home/server/db/partnerSettings.ts` | 198 |
| `customer-home/server/partnerSchemas.ts` | 111 |
| `customer-home/server/partnerSettingsGuard.ts` | 21 |
| `customer-home/server/partnerSettingsGuard.test.ts` | 40 |
| `partners-recruiting/client/src/pages/Apply.tsx` | 198 |
| `partners-recruiting/client/src/pages/ap2.contactMethods.test.tsx` | 108 |
| `partners-recruiting/client/src/pages/useEnabledContactMethods.ts` | 48 |
| `partners-recruiting/server/applyContactMethods.ts` | 41 |
| `partners-recruiting/server/applyContactMethods.test.ts` | 38 |
| `partners-recruiting/server/routers.ts` | 184 |

모든 신규 및 수정 파일 200줄 이하 엄격 준수 완료.

## 3. verify 명령 실제 실행 결과 및 exit code

검증 명령:
`cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness`

### ① `partners-recruiting` 검증
- `npm run check`: exit 0 (0 errors)
- `npm run harness`: exit 0 (11/11 gates PASS)
- `npm test`: exit 0 (130 test files passed, 633 tests passed)
- `npm run build`: exit 0 (production client + server build success)

### ② `customer-home` 검증
- `HARNESS_SKIP_FACTS=1 npm run harness`: exit 0 (63/63 gates PASS)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================
...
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
  ✅ PASS : Node 엔진 호환 (check-node-engines)
  ✅ PASS : 관리자 글자색 토큰 검사
  ✅ PASS : 관리자 도움말 원장·낡음 (check-admin-help)
  ✅ PASS : 정의 안 된 CSS 클래스 게이트 (check-css-classes)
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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 435.19초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

## 4. 미처리 항목
- 없음 (100% 구현 및 검증 완료)

## 5. 범위 밖이라 안 고친 발견 사항
- `customer-home/scripts/harness.mjs` 및 `baseline.json` 내 baseline 축소 권고 대상 파일들(`ConsultDialog.tsx`, `catalog.ts` 등): `owns` 범위 밖이므로 손대지 않음.
- `partners-recruiting/shared/productImageManifest.json`: 빌드 과정에서 자동 갱신되었으나 커밋 대상이 아니므로 `git checkout`으로 원복 유지.
