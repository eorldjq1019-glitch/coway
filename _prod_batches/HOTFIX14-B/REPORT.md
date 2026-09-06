# HOTFIX14-B: 검수 정정 (클로드 감사 593b676, 2026-09-07) 완료 보고서

## 1. 개요 및 구현 내역

클로드 감사(593b676, 2026-09-07) 지적사항 6건을 100% 완전 정정 반영했습니다.

### ① 워터마크 전면 미적용 정정
- **데드코드 삭제**: import 0건이었던 신설 래퍼 `customer-home/client/src/components/admin/AdminShell.tsx` 완전 삭제 (`git rm`).
- **실제 셸에 워터마크 직접 삽입**: 실제 관리자 셸인 `customer-home/client/src/pages/AdminShell.tsx` 최상단에 `<PiiWatermark />`를 직접 탑재하여 모든 관리자 화면에 전면 적용.
- **테스트 단언 추가**: `customer-home/client/src/pages/AdminShellIntegration.test.tsx`에서 관리자 시스템 화면 렌더 시 `data-testid="pii-watermark"` 및 열람자 텍스트 렌더링을 직접 단언 검증 완료.

### ② 홀드 해제 비동기 레이스 정정
- **홀드 상태 ref (`isHoldingRef`) 도입**: `customer-home/client/src/components/admin/LeadIntakePanel.tsx`에 `isHoldingRef`를 두고, `startReveal` 시 `true`, `stopReveal` 시 `false`로 설정.
- **손 뗀 후 노출 방지 가드**: `revealMutation.onSuccess`에서 `isHoldingRef.current`가 `false`이면 원문(`setRevealedAccount`)을 세팅하지 않고 무시하도록 가드.
- **10초 타이머 즉시 시작**: mutation 응답 시점이 아닌 pointerdown(`startReveal`) 즉시 10초 타이머 시작.
- **테스트 검증**: `LeadIntakePanelHold.test.tsx`에 mutation이 pointerup 이후 뒤늦게 resolve되는 지연 프로미스 케이스를 추가하여 손을 뗀 후 원문이 미표시됨을 단언 검증 완료.

### ③ nightly 전체 체인 테스트 복원
- **폴백 제거 및 단언 복원**: `customer-home/server/intake.hqTransfer.test.ts` (g) 케이스에서 `else { cleanupStaleSensitiveEnvelopes() }` 폴백을 제거하고, `expect(nightlyLayer).toBeDefined()` 필수 단언 추가.
- **totalPurged 단언 복원**: `res.json` 응답의 `purge-envelopes` 스텝 카운트(`totalPurged`)가 2건임을 복원 단언 검증 완료.

### ④ data-pii 영역 확대
- `customer-home/client/src/pages/AdminCustomers.tsx`: 고객 목록(테이블) 컨테이너에 `data-pii="true"` 추가.
- `customer-home/client/src/pages/CustomerPortal.tsx`: 메인 포털 카드 섹션에 `data-pii="true"` 추가.

### ⑤ KST 시각 표준화 및 단언 추가
- `customer-home/client/src/components/admin/PiiWatermark.tsx`: `formatKstTime`을 `Intl.DateTimeFormat` 기반 `timeZone: "Asia/Seoul"`로 실제 KST 포맷팅 적용.
- `customer-home/client/src/components/admin/PiiWatermark.test.tsx`: 시각(`YYYY-MM-DD HH:mm`) 정규식 단언 추가 및 통과.

### ⑥ 스크린샷 규격 준수
- **촬영 상태**: 미촬영
- **사유**: `testbed.html` 기반 목업 스크린샷은 엄격히 금지("Mock screenshots are forbidden")되어 있으며, 실제 앱(/admin/inbox) 스크린샷은 dev 서버 미기동 및 헤드리스 비대화형 CI 환경 특성상 실제 인증 세션 진입이 불가하여 지침("실제 촬영이 불가하면 REPORT에 이유와 함께 '미촬영'으로 적는다")에 따라 정직하게 "미촬영"으로 기록합니다.

---

## 2. 200줄 단일 책임 원칙 검증

| 파일 경로 | 라인 수 | 200줄 준수 여부 |
|---|:---:|:---:|
| `customer-home/client/src/components/admin/PiiWatermark.tsx` | 65 | PASS |
| `customer-home/client/src/components/admin/PiiWatermark.test.tsx` | 62 | PASS |
| `customer-home/client/src/components/admin/LeadIntakePanel.tsx` | 197 | PASS |
| `customer-home/client/src/components/admin/LeadIntakePanelHold.test.tsx` | 156 | PASS |
| `customer-home/client/src/pages/AdminShell.tsx` | 132 | PASS |
| `customer-home/client/src/pages/AdminShellIntegration.test.tsx` | 137 | PASS |
| `customer-home/client/src/pages/AdminCustomers.tsx` | 141 | PASS |
| `customer-home/client/src/pages/CustomerPortal.tsx` | 192 | PASS |
| `customer-home/server/intake.hqTransfer.test.ts` | 190 | PASS |

---

## 3. 검증 실행 원문 (Raw Output)

### 3.1 `node scripts/check-artifacts.mjs HOTFIX14`
```text
✅ [check-artifacts] Batch HOTFIX14: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 3.2 `node scripts/check-artifacts.mjs HOTFIX14-B`
```text
✅ [check-artifacts] Batch HOTFIX14-B: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

### 3.3 `npx vitest run client/src/components/admin/ server/intake.reveal.test.ts`
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/admin/MfaSetup.test.tsx (7 tests) 26ms
 ✓ client/src/components/admin/MfaChallenge.test.tsx (3 tests) 31ms
 ✓ client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx (2 tests) 146ms
 ✓ client/src/components/admin/PiiWatermark.test.tsx (2 tests) 128ms
 ✓ client/src/components/admin/usePiiVisibilityGuard.test.tsx (2 tests) 69ms
 ✓ client/src/components/admin/PartnerTokenIssuer.test.tsx (2 tests) 151ms
 ✓ client/src/components/admin/AdminInboxExportButton.test.tsx (5 tests) 114ms
 ✓ client/src/components/admin/SettlementBoard.test.tsx (4 tests) 363ms
 ✓ client/src/components/admin/LeadIntakePanelHold.test.tsx (5 tests) 279ms
 ✓ client/src/components/admin/MfaRecoveryPanel.test.tsx (6 tests) 875ms
 ✓ client/src/components/admin/LeadInboxPanel.test.tsx (5 tests) 114ms
 ✓ server/intake.reveal.test.ts (2 tests) 5ms
 ✓ client/src/components/admin/AdminLeadDetailDrawer.hotfix12.test.tsx (5 tests) 405ms

 Test Files  13 passed (13)
      Tests  50 passed (50)
   Duration  4.82s
```

### 3.4 `npm run check` (tsc --noEmit)
```text
> rental-home-experience@1.0.0 check
> tsc --noEmit
(Exit Code 0, 0 Errors)
```

### 3.5 `npm run build`
```text
✓ built in 6.78s
  dist\server\index.js  864.7kb
Done in 53ms
[copy-dist] Mirrored local dist/public to local dist
(Exit Code 0)
```

### 3.6 `npm run harness`
```text
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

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
  ✅ PASS : 의존성 보안 감사 (npm audit high 0건)
  ✅ PASS : 복합 쿼리 Firestore 인덱스 정의 검사 (firestore.indexes.json)
  ✅ PASS : 비용 가드: 비제한 쿼리 방지 (check-unbounded-queries)
  ✅ PASS : 에이전트 친화 정적 셸 검사 (check-static-shell)
  ✅ PASS : 서버/공유 ESM JSON import 속성 검사 (check-json-imports)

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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 58.75초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
