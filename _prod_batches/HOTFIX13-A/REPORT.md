# HOTFIX13-A: 보존·파기 자동화 (수동 파기 제거, 주민번호 야간 자동 파기, 계약 5년) 완료 보고서

## 1. 개요 및 구현 내역

사장님 결정(2026-09-07)에 따라 수동 봉투 파기 버튼을 제거하고, 보존 및 파기 정책을 전면 자동화했습니다.
- **주민등록번호(및 외국인등록번호)**: 대리점의 보유 법적 근거가 없으므로 본사 접수(`submitted-to-hq`) 및 이관(`hq-transferred`) 완료 후 야간 자동 배치(`purge-envelopes`)에서 영구 자동 파기 (`sensitive_envelope_delete`, reason `hq_transferred_auto`).
- **계약 및 일반 상담 기록**: 전자상거래법 제6조에 따라 계약 건(`installed`, `completed`, `contractNumber` 보유)은 5년(1826일)간 보존 후 자동 파기, 일반 상담 기록은 365일 보존 후 자동 파기.

### ① `customer-home/shared/intakeRules.ts`
- `isAllowedSensitiveField`: 주민등록번호 및 외국인등록번호 관련 필드(`residentRegistrationNumber`, `alienRegistrationNumber`, `rrn` 등)만 `sensitive` 허용.
- 주소(`installAddress`), 생년월일(`birthOrRegNo`), 연락처(`phone`) 등은 일반 필드로 `consultationRequests` 및 `intakePackets`에 보관.
- `validateIntakeFieldType`: 스키마 필드 검증 순수 함수 추가.
- `intakeRules.test.ts`: 허용 필드 검증 및 (d) 주소 필드가 봉투가 아닌 상담 기록에 저장됨을 검증하는 단위 테스트 추가.

### ② `customer-home/server/routers/intake.ts` & `customer-home/server/db/intakePackets.ts`
- `confirmHqTransferred`: 수동 봉투 삭제(`deleteSensitiveEnvelope`) 호출 전면 제거. 상태만 `hq-transferred`로 갱신.
- 감사로그에서 `envelopeDeleted: true` 필드 삭제 (`afterJson: { confirmed: true }`).
- `intakePackets.ts`: `deleteSensitiveEnvelope` 임포트 및 호출 제거, `getIntakePacket` 호출 시 `consultationRequests`에 저장된 비민감 필드(주소, 연락처 등) 자동 폴백.
- `saveIntakeSchema`: `sensitive` 타입 지정 시 주민등록번호/외국인등록번호 외 필드 등록 차단.

### ③ `customer-home/server/db/sensitiveEnvelopes.ts` & 야간 크론
- `purgeTransferredEnvelopes`: `submitted-to-hq` 또는 `hq-transferred` 상태인 상담의 민감정보 봉투를 배치 100건씩 최대 10회 반복하여 자동 영구 삭제.
- 파기 시 WORM 감사로그(`sensitive_envelope_delete`, reason `hq_transferred_auto`) 전건 기록.
- `cleanupStaleSensitiveEnvelopes`: 기존 만료 봉투 정리와 함께 `purgeTransferredEnvelopes()` 연동.
- 야간 배치 크론 `/api/cron/purge-envelopes` 및 `/api/cron/nightly`에서 자동 실행.

### ④ `customer-home/server/db/retention.ts`
- 보존 판정 이원화:
  - 계약 건 (`installed` / `completed` / `contractNumber` 보유): `contractCompletedAt ?? installedAt ?? updatedAt ?? createdAt` 기준 **5년 (1826일)**.
  - 일반 상담: 기존 365일 (`DEFAULT_GENERAL_RETENTION_DAYS`).
- `resolveRetentionDays(doc, defaultDays)`: 순수 함수 추출.
- `getRetentionBaseDate(doc)`: 계약 건 완료/설치/수정 시점 기준일 추출.
- `runLeadRetentionPurge`: 5년 미만 계약 건은 파기 대상에서 제외하고, 5년 초과 건만 비식별화 파기.

### ⑤ UI 문구 및 다국어 8개 로케일 실번역
- `LeadIntakePanel.tsx`: 캡션 및 확인 다이얼로그 "주민등록번호는 본사 접수 완료 후 야간 배치에서 자동 파기됩니다. 상담 기록·계약 정보는 5년 보존 후 자동 파기됩니다." 연동.
- 8개 로케일(`ko`, `en`, `ja`, `zh`, `id`, `ms`, `th`, `vi`) 실번역 완료.
- `LeadIntakePanel.tsx` 내 "봉투만 파기" 문구 0건 검증 완료.

### ⑥ `docs/operations-runbook.md`
- 5.3절 "개인정보 및 계약 데이터 보존·파기 자동화 정책" 추가: 계약 5년(1826일), 주민등록번호 야간 크론 자동 파기, 일반 상담 365일 보존 명시.

---

## 2. 파일 줄 수 검증 (200-Line Rule)

- `customer-home/shared/intakeRules.ts`: 185줄 (≤ 200)
- `customer-home/shared/intakeRules.test.ts`: 127줄 (≤ 200)
- `customer-home/server/routers/intake.ts`: 193줄 (≤ 200)
- `customer-home/server/db/intakePackets.ts`: 192줄 (≤ 200)
- `customer-home/server/db/sensitiveEnvelopes.ts`: 136줄 (≤ 200)
- `customer-home/server/db/retention.ts`: 189줄 (≤ 200)
- `customer-home/server/intake.hqTransfer.test.ts`: 164줄 (≤ 200)
- `customer-home/server/retention.test.ts`: 141줄 (≤ 200)
- `customer-home/client/src/components/admin/LeadIntakePanel.tsx`: 181줄 (≤ 200)
- `customer-home/client/src/components/admin/AdminLeadDetailDrawer.hotfix12.test.tsx`: 172줄 (≤ 200)

---

## 3. 검증 명령어 실행 결과 (Raw Output)

명령어:
```bash
cd customer-home && node scripts/check-artifacts.mjs HOTFIX13-A && npx vitest run server/intake.hqTransfer.test.ts server/retention.test.ts shared/intakeRules.test.ts && npm run build && npm run harness
```

출력 원문 (Exit Code: 0):
```text
✅ [check-artifacts] Batch HOTFIX13-A: PASS (files, grep, wired, absent, maxLines, minCount verified)
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ shared/intakeRules.test.ts (7 tests) 6ms
 ✓ server/retention.test.ts (5 tests) 7ms
 ✓ server/intake.hqTransfer.test.ts (2 tests) 4ms

 Test Files  3 passed (3)
      Tests  14 passed (14)
   Start at  02:52:20
   Duration  1.75s (transform 219ms, setup 45ms, collect 1.66s, tests 17ms, environment 1ms, prepare 421ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> rental-home-experience@1.0.0 prebuild
> node scripts/build-scene-assets.mjs

✅ [build-scene-assets] Found 0 empty asset(s) -> C:\Users\cs376\안티그래비티\코웨이\customer-home\shared\sceneAssets.generated.json

> rental-home-experience@1.0.0 build
> vite build && esbuild server/_core/index.ts --platform=node --packages=external --bundle --format=esm --outdir=dist/server && node copy-dist.cjs && node scripts/build-i18n-shells.mjs && node scripts/build-sitemap.mjs

vite v7.3.6 building client environment for production...
✓ 2555 modules transformed.
✓ built in 7.26s

  dist\server\index.js  850.2kb

Done in 48ms
[copy-dist] Mirrored local dist/public to local dist
⚠️  [build-sitemap] SITE_URL / VERCEL_PROJECT_PRODUCTION_URL not set. Skipping sitemap generation.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs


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
📊  검증 결과: 총 23개 게이트 중 23개 통과 / 0개 실패 (소요 시간: 53.33초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

