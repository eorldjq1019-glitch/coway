# PL-SJF3 작업 보고서 (본사 대사 미일치 확인 후 확정 + yearMonth 검증)

## 1. 수정한 파일 목록 (`owns` 범위 대조)
계약 `owns`에 명시된 파일 범위만 정확히 수정 및 생성했습니다.

- `customer-home/server/routers/partnerSettlementRouter.ts` (196줄 <= 200줄, 수정)
- `customer-home/server/db/hqReconcile.ts` (168줄 <= 200줄, 수정)
- `customer-home/client/src/components/admin/HqConfirmButton.tsx` (103줄 <= 200줄, 수정)
- `customer-home/server/hqReconcile.b3d1.test.ts` (208줄, 수정)
- `customer-home/client/src/components/admin/HqSettlementUpload.pr1.test.tsx` (109줄, 수정)
- `customer-home/server/routers/sjf3.confirmHqAck.test.ts` (161줄 <= 200줄, 신규 생성)
- `customer-home/client/src/components/admin/sjf3.hqConfirmAck.test.tsx` (105줄 <= 200줄, 신규 생성)
- `_prod_batches/REPORT_PL-SJF3.md` (본 보고서)

> `owns` 밖 파일 임의 수정: 0건 (계약 준수)

---

## 2. 작업 내용 요약
1. **정산 라우터 yearMonth 정규식 검증**:
   - `partnerSettlementRouter.ts` 상단에 `const YM = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);` 선언.
   - `listForMonth`, `getMonthly`, `close`, `confirm`, `markPaid`, `hqReconciliation`의 `yearMonth` 인자에 `YM` 적용하여 잘못된 형식(`2026-13`, `202610`, `""`) 차단.
2. **본사 대사 확정 미일치 확인(ack) 및 사전검증**:
   - `hqReconcile.ts`의 `confirmHqInputSchema`에 `acknowledgeMismatch: z.boolean().optional()` 추가.
   - `partnerSettlementRouter.ts`의 `confirmHq` 프로시저에서 `onlyHqCount + onlyOursCount > 0`인 경우 `input.acknowledgeMismatch !== true`이면 `PRECONDITION_FAILED` 에러 발생 ("본사에만 N건, 우리에만 M건이 일치하지 않습니다. 확인 후 다시 확정하세요.").
   - 확인 후 확정 시 감사로그 `settle_confirm_hq_{ym}_{key}`의 `afterJson`에 `acknowledgedMismatch: { onlyHq, onlyOurs }` 기록.
   - UI에서 대사 요약을 조회할 수 있도록 `hqReconciliation: presidentProcedure.input(z.object({ yearMonth: YM })).query(...)` 프로시저 추가 (`getHqReconciliation` 재사용).
3. **확정 버튼 UI (HqConfirmButton)**:
   - `trpc.partnerSettlement.hqReconciliation.useQuery`를 통해 미일치 건수 조회.
   - 미일치 건 발생 시 "본사에만 N건 · 우리에만 M건" 안내 문구 및 "미일치 건을 확인했습니다" 체크박스 노출.
   - 체크박스 체크 전에는 확정 버튼 비활성화(disabled).
   - 체크 후 확정 시 `confirmHq` mutation 호출에 `acknowledgeMismatch: true` 전달.
   - 모바일(375px) 화면 대응을 위해 flex-wrap / break-keep 적용.
   - React 훅 순서 규칙(조기 반환 뒤 훅 금지) 100% 준수.
4. **시험 작성 및 통과**:
   - `sjf3.confirmHqAck.test.ts`: (a) 미일치 0건 시 ack 없이 성공, (b) 미일치 시 ack 없으면 PRECONDITION_FAILED 및 confirmMonthRewards 미호출, (c) ack=true 시 확정 성공 및 감사로그 afterJson 검증, (d) yearMonth 부정 형식 검증.
   - `sjf3.hqConfirmAck.test.tsx`: (a) 미일치 0건 시 체크박스 미노출, (b) 미일치 시 문구 및 체크박스 노출, 체크 전 버튼 비활성화, 체크 후 mutation 인자 검증.

---

## 3. 2차 이어서 하기 (Attempt 2)

### 바꾼 줄 및 변경 내용
1. `customer-home/server/hqReconcile.b3d1.test.ts`:
   - :180·:185 의 확정 호출에 `acknowledgeMismatch: true` 추가하여 미일치가 있는 대사 픽스처에서 정상 확정되도록 보정.
   - 신규 시험 추가: 같은 픽스처에서 ack 없이 확정 시 "일치하지 않습니다" 오류 발생 및 정산 상태 유지(`status === "closed"`) 검증.
   - 기존 expect 삭제나 약화 없이 단언 100% 보존.
2. `customer-home/client/src/components/admin/HqSettlementUpload.pr1.test.tsx`:
   - trpc 목 `partnerSettlement`에 `hqReconciliation: { useQuery: () => ({ data: { onlyHqCount: 0, onlyOursCount: 0 }, isLoading: false }) }` 추가하여 기존 4개 시험 정상 통과.

### 두 파일 단독 vitest 실행 결과
```text
 RUN  v4.1.11 C:/tmp/sjf31029/customer-home

 Test Files  4 passed (4)
      Tests  23 passed (23)
   Start at  15:50:19
   Duration  4.33s (transform 3.49s, setup 139ms, import 6.22s, tests 598ms, environment 2.00s)
```
- `customer-home/server/hqReconcile.b3d1.test.ts` (14/14 PASS, 기존 13개 -> 14개로 1개 추가)
- `customer-home/client/src/components/admin/HqSettlementUpload.pr1.test.tsx` (4/4 PASS)
- `customer-home/server/routers/sjf3.confirmHqAck.test.ts` (3/3 PASS)
- `customer-home/client/src/components/admin/sjf3.hqConfirmAck.test.tsx` (2/2 PASS)

---

## 4. `verify` 명령 실행 결과 및 exit code

실행 명령: `$env:HARNESS_SKIP_FACTS="1"; Set-Location customer-home; npm run harness`
종료 코드: `exit 0` (PASS)

```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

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
📊  검증 결과: 총 63개 게이트 중 63개 통과 / 0개 실패 (소요 시간: 243.76초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. 미처리 항목 및 범위 밖 발견 사항
- 처리하지 못한 항목: 0건 (모두 완료)
- 범위 밖이라 안 고친 발견 사항: 없음 (owns 내에서 완결)
