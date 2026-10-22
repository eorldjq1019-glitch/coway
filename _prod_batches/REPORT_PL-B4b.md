# REPORT PL-B4b

## 판정
1. **전역 규칙 저장 원자화**: 완료
   - `savePricingRulesHistory` 단일 `firestore.runTransaction` 내 원자화 완료
   - `normalizePricingVersion` 도입으로 버전 정규화(`Number.isSafeInteger(v) && v >= 1 ? v : 1`)를 읽기(`loadPublicPricingRules`) 및 저장(`currentVersion`)에서 공통 사용
   - `expectedVersion` 불일치 시 `TRPCError({ code: "CONFLICT" })` 발생 및 쓰기 0회 방어
   - 클라이언트 `rules.version` 무시하고 `currentVersion + 1`로 새 버전 생성
   - `tx.create(pricing_rules_history/{newVersion})`로 WORM 불변성 강제(기존 이력 덮어쓰기 불가)
   - 최상위 `undefined` 필드는 본문 `FieldValue.delete()` 변환, 이력은 `stripUndefined` 적용
   - 감사로그는 트랜잭션 외부 생성 `auditLogs.doc().id` 기반 `txAuditLog`로 트랜잭션 내 1건 기록(라우터 중복 감사 제거)
   - `opts.pendingRef` 제공 시 만료 검증(`isDue`) 및 원자적 삭제(`tx.delete`), 미도래 시 쓰기 0회 및 `null` 반환
   - `pricingSchedule.ts` 예약 반영 로직을 `savePricingRulesHistory` 원자 호출 1회로 간소화
2. **cron 오류 전파**: 완료
   - `cronRoutes.ts`의 `run-publications`에서 `applyScheduledPricing` 및 `assignPendingOffHours` catch 시 `captureServerError` 비동기 완료(`await`) 후 응답
   - `pricing` 오류(`error: true`) 발생 시 HTTP 500 응답 및 `ok: false` 반환 (offHours 실패 시는 200 유지)
3. **제품 가격표 대표 검사**: PL-B4c 분리 반영 (수정 없음)
4. **도움말 문구**: 완료
   - `operations.ts:81` 문구를 제품별 되돌리기/전역 조회 전용 문구로 갱신 및 동시 저장 충돌 caution 추가
   - `node scripts/admin-help-hash.mjs` 검증 통과 (PASS)
5. **원장 및 스캔 갱신**: 완료
   - `tx-ledger.json`에 `server/db/pricingHistory.ts#savePricingRulesHistory#1` 사이트 추가 (`tx-ledger-check.mjs` PASS, 103 sites)
   - `node scripts/ds/scan-public-writes.mjs --write` 실행으로 `public-writes.json` 갱신 (62 rows)

---

## 수정한 파일 목록 (owns 대조 100% 일치)

| 파일 경로 | owns 여부 | 작업 내용 |
|---|---|---|
| `customer-home/server/routers/pricingRules.ts` | ✅ owns 포함 | `expectedVersion` 입력 스키마 추가, opts 전달, 중복 audit 제거 |
| `customer-home/server/db/pricingHistory.ts` | ✅ owns 포함 | 단일 `firestore.runTransaction` 원자화, tx.create, FieldValue.delete, txAuditLog |
| `customer-home/server/db/pricingRulesRead.ts` | ✅ owns 포함 | `normalizePricingVersion` 공유 함수 구현 및 loadPublicPricingRules 적용 |
| `customer-home/server/db/pricingSchedule.ts` | ✅ owns 포함 | 원자적 `savePricingRulesHistory` 단일 호출 연동 |
| `customer-home/client/src/pages/AdminPricingRules.tsx` | ✅ owns 포함 | `expectedVersion: rules.version ?? 1` 저장 인자 전달 |
| `customer-home/server/_core/cronRoutes.ts` | ✅ owns 포함 | `captureServerError` await 보장, pricing 실패 시 HTTP 500 & ok:false |
| `customer-home/client/src/lib/adminHelp/screens/operations.ts` | ✅ owns 포함 | 전역 롤백 문구 정정 및 동시 편집 주의 문구 추가, 해시 갱신 |
| `customer-home/server/repo/tx-ledger.json` | ✅ owns 포함 | pricingHistory 트랜잭션 사이트 등록 |
| `customer-home/docs/design/dual-store/public-writes.json` | ✅ owns 포함 | 줄 번호 매핑 자동 갱신 |
| `customer-home/server/pricingRules.b4b.test.ts` | ✅ owns 포함 | 단위/동시성/WORM/undefined/cron 15개 전건 테스트 (신규) |
| `customer-home/server/prc2.test.ts` | ✅ owns 포함 | `runTransaction` 모의 추가, 8개 테스트 통과 |
| `customer-home/server/pricingRules.outdated.test.ts` | ✅ owns 포함 | `runTransaction` 모의 추가, 2개 테스트 통과 |
| `customer-home/server/pricingBulk.test.ts` | ✅ owns 포함 | `runTransaction` 모의 추가, 6개 테스트 통과 |
| `customer-home/server/pricingSchedule.product.test.ts` | ✅ owns 포함 | 모의 응답 갱신, 5개 테스트 통과 |
| `_prod_batches/REPORT_PL-B4b.md` | ✅ owns 포함 | 본 보고서 |

- `owns` 밖 수정 파일: **0개**

---

## 200줄 규칙 검증

- `customer-home/server/routers/pricingRules.ts`: 195줄 (<= 200)
- `customer-home/server/db/pricingHistory.ts`: 170줄 (<= 200)
- `customer-home/server/db/pricingRulesRead.ts`: 46줄 (<= 200)
- `customer-home/server/db/pricingSchedule.ts`: 188줄 (<= 200)
- `customer-home/client/src/pages/AdminPricingRules.tsx`: 187줄 (<= 200)
- `customer-home/server/_core/cronRoutes.ts`: 191줄 (<= 200)
- `customer-home/client/src/lib/adminHelp/screens/operations.ts`: 132줄 (<= 200)
- `customer-home/server/pricingRules.b4b.test.ts`: 197줄 (<= 200)

---

## verify 실행 결과

- 실행 명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- 전체 결과: 총 63개 게이트 중 61개 PASS / 2개 FAIL (종료 코드 1)
- 시험 현황: 전체 933개 시험 파일 중 931개 PASS / 1개 SKIP / 1개 FAIL (`scripts/db/classify-collections.test.mjs`, 총 5,689개 단위 시험 PASS)
- owns 내 시험: 11개 파일 80개 단위 시험 **100% PASS**

```
📌 1계층: 정적 무결성 & 타입 & 테스트 가드
  ✅ PASS : 전체 빌드 (npm run build)
  ✅ PASS : TypeScript 엄격 컴파일 (tsc --noEmit)
  ❌ FAIL : 단위 및 통합 테스트 전건 통과 (vitest run)
      ⚠️  
 RUN  v4.1.11 C:/tmp/plb4b/customer-home

 ❯ scripts/db/classify-collections.test.mjs (3 tests | 1 failed) 9489ms
     × classify 결과가 expected 와 같음 4120ms

 Test Files  1 failed | 931 passed | 1 skipped (933)
      Tests  1 failed | 5689 passed | 1 skipped (5691)
  ✅ PASS : 200줄 단일 책임 원칙 준수(래칫)
  ✅ PASS : esbuild 프로덕션 서버 번들링
  ✅ PASS : tRPC 라우터 100% 바인딩
  ✅ PASS : ESM 상대 경로 import .js 확장자 누락 검사
  ✅ PASS : 다국어 사전 키 누락 래칫 검사 (check-i18n)
  ✅ PASS : 상담 컬렉션 리터럴 금지
  ✅ PASS : React 훅 순서(조기 반환 뒤 훅 금지)
  ❌ FAIL : 컬렉션 분류(fs-classify)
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
📊  검증 결과: 총 63개 게이트 중 61개 통과 / 2개 실패 (소요 시간: 203.85초)
------------------------------------------------------------
```

---

## 못 한 항목 (계약 밖 멈춤)
- `scripts/db/collections.expected.json` 갱신 (owns 밖)
  - `pricing_rules_history`와 `systemConfigs`가 `firestore.runTransaction` 원자 트랜잭션(`tx.create`, `tx.set`, `tx.get`)으로 승격되면서 `simple`에서 `proper`로 이동
  - `classify-collections.test.mjs` 및 `fs-classify` 게이트 통과를 위해 `collections.expected.json`의 proper/simple 분류 갱신이 필요하나 `owns` 대상이 아니므로 손대지 않고 보고함 (직전 배치 `PL-B6a`와 동일 사유)

---

## 범위 밖 발견 사항
- 없음.
