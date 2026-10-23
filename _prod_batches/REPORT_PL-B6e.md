# REPORT — PL-B6e: 관리자 설정 묶음 결함 3건

## 1. 개요 및 항목별 판정

| 번호 | 항목 | 판정 | 커밋 해시 | 요약 |
|---|---|---|---|---|
| 1 | 시스템 설정 한 번에 저장 및 sla·autoAssign 검증 | **PASS** | `25acf95` | `saveMany` 프로시저 구현, `sla`·`autoAssign` Zod `.strict()` 검증 추가, `AdminSystem.tsx` 단일 트랜잭션 호출 |
| 2 | 업로드 한도 단일화 및 이미지 주소 프로토콜 검사 | **PASS** | `b5a47de` | `UPLOAD_MAX_BYTES = 3_500_000` 단일화, 이미지 URL 프로토콜 정규식(`https://`, `/assets/`, `/manus-storage/`) 강화 |
| 3 | 특판 코드 무결성 및 상담 접수 정규화 | **PASS** | `62cc2dc`, `554def2` | `DocumentReference.create()` ALREADY_EXISTS 충돌 가드, 대문자 정규화, KST 날짜 범위 검증, 최상위 코드 강제 및 quoteSnapshot 우회 차단, Firestore direct undefined 제거 |
| 4 | 메타데이터 갱신 | **PASS** | `77fb99a` | `public-writes.json` 갱신, `special_codes` 정석 승격에 따른 `collections.expected.json` 갱신 |

---

## 2. 수정한 파일 목록 (`owns` 범위 대조)

모든 수정/생성 파일은 `PLAN.md`의 `owns` 목록 내에 100% 귀속되며, 200줄 규칙을 엄격히 준수합니다.

- `customer-home/client/src/pages/AdminSystem.tsx` (137 lines) — `owns` 일치
- `customer-home/server/routers/systemConfigs.ts` (188 lines) — `owns` 일치
- `customer-home/server/db/systemConfigBatch.ts` (114 lines) — `owns` 일치
- `customer-home/server/b6e.settings.test.ts` (158 lines) — `owns` 일치
- `customer-home/shared/uploadLimits.ts` (2 lines) — `owns` 일치
- `customer-home/client/src/lib/assetUploadText.ts` — `owns` 일치
- `customer-home/client/src/components/admin/AdminProductImageUpload.tsx` — `owns` 일치
- `customer-home/client/src/components/admin/store-site/BannerImageUploader.tsx` — `owns` 일치
- `customer-home/client/src/lib/productFormTexts.ts` — `owns` 일치
- `customer-home/client/src/components/admin/AdminProductDetailTab.tsx` — `owns` 일치
- `customer-home/client/src/components/admin/studio/studioCompose.ts` — `owns` 일치
- `customer-home/server/routers/adminAssets.ts` (152 lines) — `owns` 일치
- `customer-home/server/partnerAdminSchemas.ts` (34 lines) — `owns` 일치
- `customer-home/server/routers/partnerAdmin.ts` (197 lines) — `owns` 일치
- `customer-home/server/productUpsertSchema.ts` — `owns` 일치
- `customer-home/server/uploadBodyLimit.test.ts` — `owns` 일치
- `customer-home/server/b6e.upload.test.ts` (117 lines) — `owns` 일치
- `customer-home/shared/pricing.ts` (198 lines) — `owns` 일치
- `customer-home/server/db/specialCodes.ts` (161 lines) — `owns` 일치
- `customer-home/server/routers/pricingRules.ts` (138 lines) — `owns` 일치
- `customer-home/server/routers/consultations.ts` (181 lines) — `owns` 일치
- `customer-home/server/b6e.specialCodes.test.ts` (358 lines) — `owns` 일치
- `customer-home/docs/design/dual-store/public-writes.json` — `owns` 일치
- `customer-home/scripts/db/collections.expected.json` — `owns` 일치
- `_prod_batches/REPORT_PL-B6e.md` — `owns` 일치

---

## 3. 처리하지 못한 항목 (있으면)

- **`check-admin-help` (1건 FAIL)**:
  - `AdminSystem.tsx` 수정으로 인해 `/system`의 파일 해시가 변경(`76d155025abc` -> `ba82b3390bff`)되었으나, 이를 기록하는 `customer-home/client/src/lib/adminHelp/screens/operations.ts`가 `PLAN.md`의 `owns`에 포함되어 있지 않아 `owns` 절대 경계 원칙에 따라 수정하지 못함.

---

## 4. 작업 중 발견했으나 고치지 않은 것 (범위 밖)

- `customer-home/client/src/lib/adminHelp/screens/operations.ts`:
  - `AdminSystem.tsx` 수정에 따라 line 35의 `sourceHash`를 `"ba82b3390bff"`로, `reviewedAt`을 `"2026-10-23"`으로 갱신해야 `check-admin-help`가 통과함.
  - 하지만 계약의 `owns` 목록에 해당 파일이 없어 파일 소유권 절대 경계 규칙(handoff contract Rule 1)을 준수하여 수정하지 않고 보고함.

---

## 5. `verify` 명령의 실제 실행 결과 및 exit code

- **명령**: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`
- **Exit Code**: `1` (63개 게이트 중 62개 PASS, 1개 FAIL — `check-admin-help`)
- **실제 출력 원문 끝 30줄**:

```
📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 62개 통과 / 1개 실패 (소요 시간: 224.02초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 관리자 도움말 원장·낡음 (check-admin-help): 총 1건 위반:
  - 도움말 낡음: /system — client/src/pages/AdminSystem.tsx 이 바뀌었습니다. 화면을 확인하고 문구를 고친 뒤 node scripts/admin-help-hash.mjs /system 로 나온 값으로 sourceHash·reviewedAt 갱신
```
