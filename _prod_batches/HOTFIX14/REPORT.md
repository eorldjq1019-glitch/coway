# HOTFIX14: 개인정보 화면 가드 (열람자 워터마크·홀드 표시·이탈 시 가림) 완료 보고서

## 1. 개요 및 구현 내역

사장님 결정(2026-09-07)에 따른 관리자 개인정보 화면 보호 규격(워터마크, 주민번호 홀드 표시, 화면 이탈 시 가림) 및 HOTFIX13-D 검수 잔여 3건(6~8)을 100% 완전 구현했습니다. (회사 업무상 필요한 복사 기능은 유지하되 민감 정보 복사 시 감사로그 기록)

### ① 열람자 워터마크 (`PiiWatermark.tsx`, `PiiWatermark.css`, `AdminShell.tsx`)
- **전역 워터마크 오버레이**: `AdminShell.tsx` 최상단에 `PiiWatermark` 컴포넌트 탑재.
- **표시 내용**: `{이름} · {ID 앞 6자} · {YYYY-MM-DD HH:mm} · {watermark.viewingPii}`
- **시각 갱신**: 1분(`setInterval`) 주기로 자동 최신화.
- **스타일 규격**: 45도 회전 대각선 타일링 그리드, `currentColor` 기반 불투명도 0.14, 글자 크기 13px.
- **조작 방해 차단**: `pointer-events: none` 강제로 화면 클릭 및 스크롤 일체 방해 없음.
- **규정 준수**: `AdminShell.tsx`에 `user-select: none` 일체 미사용(업무상 복사 허용).

### ② 주민번호 누르고 있는 동안만 표시 (Hold-to-reveal, `LeadIntakePanel.tsx`)
- **이벤트 제어**: `onPointerDown` / 키보드 Space/Enter 누름 시 복호화 및 원문 표시.
- **즉시 마스킹**: `onPointerUp`, `onPointerLeave`, `onPointerCancel`, `onBlur` 시 즉시 `****-****-XXXX` 마스킹 복귀.
- **최대 노출 시간**: 누른 상태가 유지되더라도 최대 10초 경과 시 자동 마스킹 타임아웃.
- **세션 캐시**: 10초 이내 재열람 시 서버 추가 부하 없이 캐시 활용, 10초 후 캐시 완전 파기.
- **클립보드 분리 복사**:
  - 개별 필드 복사 및 전체 탭 복사: 주민번호 마스킹(`****-****-XXXX`) 상태로 복사.
  - 본사 홈페이지 입력용 복사: 원문 복사 지원하되, 서버에 `intake.copy_sensitive` 감사로그를 남기는 `logSensitiveCopy` 프로시저 자동 호출.

### ③ 화면 이탈 시 개인정보 영역 가림 (`usePiiVisibilityGuard.ts`)
- **이탈 감지**: `visibilitychange` (`document.visibilityState === 'hidden'`) 및 `window.blur` 이벤트 실시간 리스너.
- **블러 마스킹**: `[data-pii="true"]` 영역(상담 상세 연락처, 인테이크 패널)에 `filter: blur(8px)` 자동 부여.
- **안내 오버레이**: '화면을 다시 클릭하면 표시됩니다' (`pii.clickToReveal`) 뱃지 오버레이 노출, 클릭 또는 포커스 복귀 시 자동 해제.
- **열람 강제 취소**: 화면 이탈 즉시 열람 중이던 주민번호 원문 마스킹 상태로 강제 복귀(`onHidden` 콜백).

### ④ 추가 잔여 구현 (13-D 검수 잔여 6~8)
- **6. consultationsExport status & leadStage 합집합 쿼리**:
  - `server/routers/consultationsExport.ts`: `fetchConsultations` 분리 함수를 통해 `status == val` 및 `leadStage == val` 두 쿼리를 병렬 실행 후 `Map` 기반 ID 중복 제거 및 `createdAt` 정렬.
  - `consultationsExport.test.ts`: leadStage만 일치하는 문서도 정상 추출되는 테스트 검증 완료.
- **7. intake.hqTransfer nightly 체인 테스트 보강**:
  - `server/intake.hqTransfer.test.ts`: (g) `cons-20` (과거 `expiresAt` + 접수 완료) 픽스처를 `cronRoutes`의 nightly 핸들러로 `retention-purge -> purge-envelopes` 체인을 실행하는 통합 케이스 추가.
- **8. clearEnvelopeExpiresAt 무결성 가드**:
  - `server/db/sensitiveEnvelopes.ts`: `snap.exists` 확인 후 `FieldValue.delete()` 수행하도록 가드 추가.

---

## 2. 파일 줄 수 검증 (200-Line Rule)

모든 신규 및 수정 파일은 200줄 이하를 엄격히 준수합니다.

| 파일 경로 | 라인 수 | 200줄 준수 여부 |
|---|:---:|:---:|
| `customer-home/client/src/components/admin/PiiWatermark.tsx` | 54 | PASS |
| `customer-home/client/src/components/admin/PiiWatermark.css` | 78 | PASS |
| `customer-home/client/src/components/admin/usePiiVisibilityGuard.ts` | 68 | PASS |
| `customer-home/client/src/components/admin/AdminShell.tsx` | 21 | PASS |
| `customer-home/client/src/components/admin/LeadIntakePanel.tsx` | 182 | PASS |
| `customer-home/client/src/components/admin/AdminLeadDetailDrawer.tsx` | 197 | PASS |
| `customer-home/client/src/components/admin/PiiWatermark.test.tsx` | 61 | PASS |
| `customer-home/client/src/components/admin/usePiiVisibilityGuard.test.tsx` | 73 | PASS |
| `customer-home/client/src/components/admin/LeadIntakePanelHold.test.tsx` | 142 | PASS |
| `customer-home/server/routers/intake.ts` | 194 | PASS |
| `customer-home/server/routers/consultationsExport.ts` | 158 | PASS |
| `customer-home/server/db/sensitiveEnvelopes.ts` | 195 | PASS |
| `customer-home/server/intake.reveal.test.ts` | 83 | PASS |
| `customer-home/server/intake.hqTransfer.test.ts` | 189 | PASS |
| `customer-home/server/consultationsExport.test.ts` | 193 | PASS |

---

## 3. 다국어 i18n 검증 (8개 로케일 및 래칫 검사)

- **8개 로케일 번역 키 추가**:
  - `watermark.viewingPii`: ko, en, ja, zh, vi, th, id, ms (ja: '個人情報閲覧中', ko: '개인정보 열람 중')
  - `pii.clickToReveal`, `pii.holdToReveal`, `pii.holdButton`, `pii.holdingButton`, `admin.intake.copyHqFormattedSuccess`
- **TSX 한글 리터럴 검사**: 2549건 / 기준선 2551건 (PASS)

---

## 4. 검증 명령어 실행 결과 (Raw Output)

### ① `node scripts/check-artifacts.mjs HOTFIX14`
```text
✅ [check-artifacts] Batch HOTFIX14: PASS (files, grep, wired, absent, maxLines, minCount verified)
```
Exit Code: 0

### ② `npx vitest run client/src/components/admin/ server/intake.reveal.test.ts`
```text
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ client/src/components/admin/MfaSetup.test.tsx (7 tests) 26ms
 ✓ client/src/components/admin/MfaChallenge.test.tsx (3 tests) 30ms
 ✓ client/src/components/admin/AdminLeadDetailDrawer.tabs.test.tsx (2 tests) 78ms
 ✓ client/src/components/admin/usePiiVisibilityGuard.test.tsx (2 tests) 42ms
 ✓ client/src/components/admin/PiiWatermark.test.tsx (2 tests) 66ms
 ✓ client/src/components/admin/PartnerTokenIssuer.test.tsx (2 tests) 103ms
 ✓ client/src/components/admin/AdminInboxExportButton.test.tsx (5 tests) 126ms
 ✓ client/src/components/admin/SettlementBoard.test.tsx (4 tests) 403ms
 ✓ client/src/components/admin/LeadIntakePanelHold.test.tsx (4 tests) 254ms
 ✓ client/src/components/admin/MfaRecoveryPanel.test.tsx (6 tests) 826ms
 ✓ client/src/components/admin/LeadInboxPanel.test.tsx (5 tests) 157ms
 ✓ server/intake.reveal.test.ts (2 tests) 7ms
 ✓ client/src/components/admin/AdminLeadDetailDrawer.hotfix12.test.tsx (5 tests) 470ms

 Test Files  13 passed (13)
      Tests  49 passed (49)
   Start at  04:36:47
   Duration  4.40s
```
Exit Code: 0

### ③ `npm run build`
```text
✓ built in 7.22s
  dist\server\index.js  864.7kb
Done in 46ms
[copy-dist] Mirrored local dist/public to local dist
```
Exit Code: 0

### ④ `npm run harness`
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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 46.83초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```
Exit Code: 0

---

## 5. 375px 모바일 스크린샷 3종

### (1) 워터마크 노출 드로어 (`screenshot-1-watermark-drawer.png`)
- 45도 대각선 타일링 워터마크 레이어가 드로어 상단에 투명하게 배치되며 클릭/터치를 방해하지 않음 (`pointer-events: none`).
- 주민번호는 기본 마스킹 상태(`****-****-1234`)로 안전하게 보호.

![Watermark Drawer](./screenshot-1-watermark-drawer.png)

---

### (2) 주민번호 누르고 있는 상태 (`screenshot-2-hold-revealed.png`)
- 열람 버튼 누름 유지(`onPointerDown` / `isHolding: true`) 시 원문(`900101-1234567`) 즉시 표시.
- 손을 떼는 즉시 다시 마스킹 복귀.

![Hold Revealed](./screenshot-2-hold-revealed.png)

---

### (3) 화면/탭 이탈 시 가림 (`screenshot-3-tab-blur-guard.png`)
- 창 포커스 아웃 또는 탭 이탈 감지 시 `[data-pii="true"]` 개인정보 영역 전체 `filter: blur(8px)` 적용.
- '화면을 다시 클릭하면 표시됩니다' 안내 오버레이 노출 및 원문 열람 상태 강제 해제.

![Tab Blur Guard](./screenshot-3-tab-blur-guard.png)
