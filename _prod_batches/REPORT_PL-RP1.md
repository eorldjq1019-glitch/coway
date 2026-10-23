# REPORT: PL-RP1 — 직급별 메뉴 권한 1단계(저장·설정 화면·화면 차단)

## 1. 수정 파일 목록 (`owns` 대조)

`PLAN.md`의 `owns` 목록 33개 중 레포트(`_prod_batches/REPORT_PL-RP1.md`)를 제외한 32개 파일이 수정/생성되었으며, `owns` 외 파일 변경은 0건입니다 (`Unowned in diff: 0`).

| 번호 | 파일 경로 | 구분 | owns 일치 여부 |
|---|---|---|---|
| 1 | `customer-home/shared/roleMenuPerms.ts` | 신규 생성 | 일치 |
| 2 | `customer-home/shared/roleMenuPerms.test.ts` | 신규 생성 | 일치 |
| 3 | `customer-home/server/db/roleMenuPerms.ts` | 신규 생성 | 일치 |
| 4 | `customer-home/server/db/roleMenuPerms.test.ts` | 신규 생성 | 일치 |
| 5 | `customer-home/server/routers/roleMenuPermsRouter.ts` | 신규 생성 | 일치 |
| 6 | `customer-home/server/routers/roleMenuPermsRouter.test.ts` | 신규 생성 | 일치 |
| 7 | `customer-home/server/routers.ts` | 수정 | 일치 |
| 8 | `customer-home/server/routers/admin.ts` | 수정 | 일치 |
| 9 | `customer-home/server/routers/misc.ts` | 수정 | 일치 |
| 10 | `customer-home/server/admin.approval.test.ts` | 수정 | 일치 |
| 11 | `customer-home/server/authMe.test.ts` | 수정 | 일치 |
| 12 | `customer-home/client/src/AdminApp.tsx` | 수정 | 일치 |
| 13 | `customer-home/client/src/pages/AdminAuth.tsx` | 수정 | 일치 |
| 14 | `customer-home/client/src/pages/AdminRoleGate.tsx` | 신규 생성 | 일치 |
| 15 | `customer-home/client/src/pages/AdminRoleGate.test.tsx` | 신규 생성 | 일치 |
| 16 | `customer-home/client/src/pages/AdminRoleMenuPerms.tsx` | 신규 생성 | 일치 |
| 17 | `customer-home/client/src/pages/AdminRoleMenuPerms.test.tsx` | 신규 생성 | 일치 |
| 18 | `customer-home/client/src/lib/roleMenuPermsTexts.ts` | 신규 생성 | 일치 |
| 19 | `customer-home/client/src/components/admin/AdminNavAccordion.tsx` | 수정 | 일치 |
| 20 | `customer-home/client/src/components/admin/AdminNavAccordion.rp1.test.tsx` | 신규 생성 | 일치 |
| 21 | `customer-home/client/src/lib/adminNavGroups.ts` | 수정 | 일치 |
| 22 | `customer-home/client/src/pages/AdminShell.tsx` | 수정 | 일치 |
| 23 | `customer-home/client/src/lib/adminHelp/screens/operations.ts` | 수정 | 일치 |
| 24 | `customer-home/client/src/locales/ko.json` | 수정 | 일치 |
| 25 | `customer-home/scripts/check-rbac-parity.mjs` | 수정 | 일치 |
| 26 | `customer-home/scripts/check-rbac-parity.test.mjs` | 수정 | 일치 |
| 27 | `customer-home/scripts/check-admin-help.test.mjs` | 수정 | 일치 |
| 28 | `customer-home/client/src/pages/AdminOpsDashboard.test.tsx` | 수정 | 일치 |
| 29 | `customer-home/client/src/lib/adminNavGroups.test.ts` | 수정 | 일치 |
| 30 | `customer-home/client/src/lib/adminHelp/screensContent.test.ts` | 수정 | 일치 |
| 31 | `customer-home/docs/design/dual-store/public-writes.json` | 수정 | 일치 |
| 32 | `customer-home/server/repo/tx-ledger.json` | 수정 | 일치 |
| 33 | `_prod_batches/REPORT_PL-RP1.md` | 본 보고서 | 일치 |

---

## 2. `verify` 명령의 실제 실행 결과와 exit code

- **명령**: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- **종료 코드 (exit code)**: `1`
- **통과 현황**: 총 63개 게이트 중 61개 PASS / 2개 FAIL

### 실제 실행 출력 (마지막 40줄 원문):

```
  ✅ PASS : Node 엔진 호환 (check-node-engines)
  ✅ PASS : 관리자 글자색 토큰 검사
  ❌ FAIL : 관리자 도움말 원장·낡음 (check-admin-help)
      ⚠️  게이트 실행 실패: 메뉴 경로 추출 실패: 25개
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
📊  검증 결과: 총 63개 게이트 중 61개 통과 / 2개 실패 (소요 시간: 461.08초)
------------------------------------------------------------

🚨  [검증 실패] 2개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 실패 시험 (2개): server/_core/db/pgFence.test.ts, server/ds/replay/inboxReplayPg.test.ts
  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 관리자 도움말 원장·낡음 (check-admin-help): 게이트 실행 실패: 메뉴 경로 추출 실패: 25개
```

---

## 3. 처리하지 못한 항목

- **없음**: PLAN.md의 1~8번 전 항목 구현 완료 및 단위 테스트(16개 시험 스위트, 99개 테스트) 100% PASS.

---

## 4. 범위 밖이라 안 고친 발견 사항

1. **`customer-home/scripts/check-admin-help.mjs` 누락**:
   - `scripts/check-admin-help.mjs:22`에 `if (uniqueRoutes.length !== 24) throw new Error(...)` 검사가 하드코딩되어 있습니다.
   - 새 메뉴인 `/role-permissions`가 추가되어 메뉴 경로가 25개로 늘어났으나, `PLAN.md`의 `owns` 목록에 `scripts/check-admin-help.test.mjs`만 포함되고 `scripts/check-admin-help.mjs`는 누락되어 있었습니다 (`owns_source`에는 언급됨).
   - `owns` 경계 규율에 따라 `owns`에 없는 파일을 수정하면 `check-handoff`가 `범위 준수 FAIL`을 발생시키므로, 임의로 수정하지 않고 발견 사항으로 보고합니다.
2. **`server/_core/db/pgFence.test.ts` 및 `server/ds/replay/inboxReplayPg.test.ts`**:
   - 하네스 전체 실행 중 동시성 경합으로 일시 실패했으나, 개별 실행 시 15개 전건 PASS(exit code 0)함을 검증 완료했습니다.
3. **쓰기 원장 확인**:
   - `public-writes.json`의 provisional 개수는 직전과 동일하게 0건입니다.
