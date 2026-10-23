---
intent: PL-B6e — 관리자 설정 묶음 결함 3건(항목별 판정). ① 시스템 설정 화면이 SLA·자동배정을 두 번 따로 저장해 한쪽만 저장될 수 있고 서버는 두 값을 검증하지 않는다 ② 업로드 한도가 화면 8MB·서버 8MB 인데 Express 본문 한도 5MB(base64 로 원본 약 3.75MB)라 3.75~8MB 파일은 화면·검증을 통과하고 413 으로 실패하며, 제품 대표 이미지·세컨드잡 히어로·커리어 카드 이미지 주소는 프로토콜 검사가 없다(javascript:·http: 통과) ③ 특판 코드는 같은 코드로 다시 만들면 조용히 덮어쓰고, 날짜 형식·순서 검사가 없으며, 상담 접수 때 시작일을 보지 않고, 대소문자가 다르면 못 찾는다.
risk: medium
owns:
  - customer-home/client/src/pages/AdminSystem.tsx
  - customer-home/server/routers/systemConfigs.ts
  - customer-home/server/db/admin.systemConfig.ts
  - customer-home/server/db/systemConfigBatch.ts
  - customer-home/shared/uploadLimits.ts
  - customer-home/client/src/lib/assetUploadText.ts
  - customer-home/client/src/components/admin/AdminProductImageUpload.tsx
  - customer-home/client/src/components/admin/store-site/BannerImageUploader.tsx
  - customer-home/client/src/components/admin/studio/studioCompose.ts
  - customer-home/client/src/components/admin/studio/studioCompose.test.ts
  - customer-home/client/src/lib/productFormTexts.ts
  - customer-home/client/src/components/admin/AdminProductDetailTab.tsx
  - customer-home/server/routers/adminAssets.ts
  - customer-home/server/routers/partnerAdmin.ts
  - customer-home/server/partnerAdminSchemas.ts
  - customer-home/server/productUpsertSchema.ts
  - customer-home/shared/pricing.ts
  - customer-home/server/routers/pricingRules.ts
  - customer-home/server/db/specialCodes.ts
  - customer-home/server/routers/consultations.ts
  - customer-home/server/b6e.settings.test.ts
  - customer-home/server/b6e.upload.test.ts
  - customer-home/server/b6e.specialCodes.test.ts
  - customer-home/client/src/pages/AdminShellIntegration.test.tsx
  - customer-home/server/adminMutations.system.integration.test.ts
  - customer-home/server/agent/agentLifecycle.test.ts
  - customer-home/server/attendance.scope.test.ts
  - customer-home/server/auditCoverage.test.ts
  - customer-home/server/consentLead.test.ts
  - customer-home/server/consultations.quote.test.ts
  - customer-home/server/formAbuse.test.ts
  - customer-home/server/hb1.test.ts
  - customer-home/server/hb1b.test.ts
  - customer-home/server/hb1c.test.ts
  - customer-home/server/homeVideo.router.test.ts
  - customer-home/server/moduleSurface.test.ts
  - customer-home/server/productUpsertSchema.test.ts
  - customer-home/server/rbac.tier.test.ts
  - customer-home/server/referralTracking.test.ts
  - customer-home/server/routers/consultations.test.ts
  - customer-home/server/routers/systemConfigs.save.rbac.test.ts
  - customer-home/server/routers/systemConfigs.test.ts
  - customer-home/server/specialCodeStats.test.ts
  - customer-home/server/systemConfigKeys.test.ts
  - customer-home/server/uploadBodyLimit.test.ts
  - customer-home/server/repo/tx-ledger.json
  - customer-home/docs/design/dual-store/public-writes.json
  - customer-home/scripts/db/collections.expected.json
  - customer-home/scripts/db/ds-policy.json
  - _prod_batches/REPORT_PL-B6e.md
owns_source: 클로드 확인(서브 조사 + 원문, main 56424ef) — ① client/src/pages/AdminSystem.tsx(132줄):41-52 handleSave 가 saveMut.mutateAsync 를 `sla`({emergencySla, normalSla})·`autoAssign`({enabled, onlyOnDuty, workStart, workEnd}) 로 두 번, server/routers/systemConfigs.ts(179줄):112-173 save 는 `valueJson: z.unknown()`(:113)·키 정규식(:116)만, 값 검증은 HOME_BENEFITS_KEY(:127)·SITE_VERIFICATION_KEY(:132) 둘뿐, 쓰기 server/db/admin.systemConfig.ts:101-121 setSystemConfig(systemConfigurations/{key} set merge) / 읽기 server/db/slaConfig.ts:24 getSystemConfig("sla") / ② 업로드 한도: 화면 8_000_000(AdminProductImageUpload.tsx:26·BannerImageUploader.tsx:31·AdminProductDetailTab.tsx:48, 문구 "8MB 이하"), 화면 3_000_000(client/src/lib/assetUploadText.ts:1 UPLOAD_MAX_BYTES), 서버 adminAssets.ts upload byteSize ≤ 8_000_000, partnerAdmin.ts:144 uploadImage 디코드 후 5*1024*1024, server/_core/app.ts:108 두 업로드 경로만 express.json 5mb(base64 → 원본 약 3.75MB). 이미지 주소: shared/storeTypes.ts:75 `imageUrlRegex = /^(https:\/\/|\/assets\/)/`, productUpsertSchema.ts:20 `image: z.string().min(1).max(1024)`(검사 없음), partnerAdmin.ts:135 upsertHeroSlide.imageUrl·:138 upsertCareerCard.imageUrl(검사 없음) / ③ shared/pricing.ts:92-99 SpecialCodeSchema(code·label·validFrom·validTo 모두 z.string()), server/routers/pricingRules.ts(194줄):73 create = `special_codes.doc(code).set(input)`(덮어씀), :82 update set merge, :101-135 validateSpecialCode(active·validFrom·validTo 확인), server/routers/consultations.ts:43-56 상담 접수 시 active·validTo 만(validFrom 미확인), `doc(input.specialCode)` 대소문자 그대로(생성은 화면이 대문자로) / 시험 열거 `grep -rlE "special_codes|specialCodes|SpecialCodeSchema|systemConfigs\.save|setSystemConfig|adminAssets\.upload|uploadImage|UPLOAD_MAX_BYTES|8_000_000|upsertHeroSlide|upsertCareerCard|productUpsertSchema" server client/src shared scripts --include=*.test.*`.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-B6e — 시스템 설정·업로드·특판 코드

## 공통 규칙
1. 재해석 금지. owns 밖 수정 금지. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 화면 디자인 변경 금지(문구 숫자만).
2. **명령 실행**: 시작 전 기준선 하네스를 돌리지 마라. 모든 명령은 동기로 끝까지 기다린다. "기다리는 중"으로 끝내기 금지.
3. **실패하는 시험 먼저**(새 시험은 새 파일 3개). 200줄 규칙 — pricingRules.ts 194줄·partnerAdmin.ts 195줄·systemConfigs.ts 179줄: 늘어나는 로직은 새 파일(server/db/specialCodes.ts, server/db/systemConfigBatch.ts, server/partnerAdminSchemas.ts)로 빼라.
4. 커밋은 항목별(`fix(coway): PL-B6e-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·항목별 판정).
5. 시험을 속이지 마라: 기존 expect 삭제 금지, SDK 메서드 존재 분기 금지.
6. 한글은 파일 편집 도구로 쓰고 셸로 쓰지 마라. 커밋 전 diff 에 `??` 깨짐이 없는지 확인.
7. **새 컬렉션은 만들지 마라.** runTransaction·batch 를 새로 쓰면 `node scripts/db/classify-collections.mjs --check`·ds-policy 게이트가 깨질 수 있다 — 깨지면 `node scripts/db/classify-collections.mjs --json` 결과로 collections.expected.json 의 proper·simple·properCount·simpleCount·total 을 갱신하고 ds-policy.json 은 기존 항목 그대로(새 키 없음) 둔다.

## 할 일
1. **시스템 설정 한 번에 저장**(saveMany 는 **`sla`·`autoAssign` 두 키 전용** — 다른 키는 거부해 기존 save 의 home_benefits·site_verification 검증·비밀값 공백 보존(systemConfigs.ts:125-159)을 우회하지 못하게): server/db/systemConfigBatch.ts 에 `setSystemConfigs(entries: { key, valueJson, isSecret }[], actor)` — 하나의 `firestore.batch()` 로 setSystemConfig 가 쓰는 것과 같은 문서·필드(admin.systemConfig.ts:101-121 원문 그대로, 감사 기록 방식도 같게)를 모두 쓰고 commit 한 번. systemConfigs.ts 에 `saveMany` 프로시저(save 와 같은 권한·같은 키 정규식, entries 1~5개, 같은 키 중복 거부)를 추가. **`sla`·`autoAssign` 값 검증**은 save·saveMany 둘 다에 적용 — `sla`: `{ emergencySla: int 5~120, normalSla: int 30~1440 }`(server/db/slaConfig.ts:10 판독 범위와 같게 — 화면 기본값 normalSla 240 이 통과해야 한다), `autoAssign`: `{ enabled: boolean, onlyOnDuty: boolean, workStart: "HH:MM", workEnd: "HH:MM" }`(HH 00~23·MM 00~59, workStart < workEnd), 정의 밖 키는 거부(.strict()). AdminSystem.tsx handleSave 는 saveMany 한 번으로.
   - 시험 `server/b6e.settings.test.ts`: saveMany 두 키 → batch.commit 1회·두 문서 반영 / batch.commit 실패 → 두 문서 모두 미변경(목 batch 는 commit 때만 반영) / sla emergencySla 4·121·"30" 거부, normalSla 29·1441 거부·240 통과(화면 기본값 그대로 저장 성공) / saveMany 에 home_benefits 등 다른 키 → 거부 / autoAssign workStart "25:00"·workStart ≥ workEnd·추가 키 거부 / 같은 키 두 번 거부 / 팀장 이하 권한은 save 와 같은 결과(기존 rbac 시험 단언 유지).
2. **업로드 한도 단일화 + 이미지 주소 검사**: 새 shared/uploadLimits.ts 에 `export const UPLOAD_MAX_BYTES = 3_500_000`(원본 바이트 — Express 5mb 본문에서 base64 여유 포함 안전선) 과 `UPLOAD_MAX_LABEL = "3.5MB"`. 화면·클라이언트 4곳(AdminProductImageUpload.tsx:26·store-site/BannerImageUploader.tsx:31·AdminProductDetailTab.tsx:48·studio/studioCompose.ts:146 의 8_000_000)과 문구(AdminProductImageUpload.tsx:27·:111, BannerImageUploader.tsx:32, client/src/lib/productFormTexts.ts:14 "8MB 이하")와 client/src/lib/assetUploadText.ts 의 UPLOAD_MAX_BYTES 는 이 상수를 import 해 쓰고 안내 문구 "8MB 이하"·"3MB" 류를 UPLOAD_MAX_LABEL 로. 서버 adminAssets.ts upload 의 byteSize 상한과 partnerAdmin.ts uploadImage 의 디코드 후 상한도 같은 상수. app.ts 본문 한도(5mb)는 바꾸지 마라. 이미지 주소: productUpsertSchema.ts:20 제품 `image` 는 `/^(https://|/assets/|/manus-storage/)/`(실제 제품 데이터가 `/manus-storage/…` 를 쓴다 — server/seedProducts.data.ts:10 등), partnerAdmin upsertHeroSlide.imageUrl·upsertCareerCard.imageUrl 에는 shared/storeTypes.ts `imageUrlRegex` 적용(커리어 카드 imageUrl 은 지금처럼 빈 문자열 허용 — 비어 있지 않으면 정규식). 입력 스키마가 partnerAdmin.ts 를 200줄 넘기면 server/partnerAdminSchemas.ts 로 옮긴다.
   - 시험 `server/b6e.upload.test.ts`: 3_500_000 바이트 → 통과 / 3_500_001 → 거부(adminAssets·uploadImage 둘 다) / 화면 상수와 서버 상수가 같은 값(import 비교) / image "javascript:alert(1)"·"http://x/a.png" 거부, "https://x/a.png"·"/assets/a.png"·"/manus-storage/a.png" 통과 / 히어로 imageUrl 같은 경우들 / 커리어 카드 imageUrl "" 통과. uploadBodyLimit.test.ts 기존 단언 유지(+ 3.5MB 원본 base64 본문이 413 이 아님 단언 추가).
3. **특판 코드 무결성**: SpecialCodeSchema 를 `code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{2,32}$/)`, `label: z.string().trim().min(1).max(40)`, `validFrom`·`validTo`: `YYYY-MM-DD` 이며 실제 달력 날짜(Date.UTC 왕복), refine `validFrom <= validTo` 로. 새 server/db/specialCodes.ts 에 create 를 **`DocumentReference.create()`(덮어쓰기 금지)** 로 — Firestore ALREADY_EXISTS(code 6) 를 잡아(읽고 판단 후 쓰기 금지) — 이미 있으면 `TRPCError CONFLICT("이미 있는 특판 코드입니다.")`. update 는 문서가 없으면 NOT_FOUND, 날짜 순서 검사 동일. 조회 쪽 정규화: validateSpecialCode 와 consultations.ts:46 의 문서 조회 키를 `trim().toUpperCase()` 로, consultations.ts 는 **최상위 `input.specialCode` 가 없거나 공백이면 quoteSnapshot 의 specialCode 를 지우고 channel 을 "general" 로 강제**(스냅샷만으로 특판 견적 저장 우회 차단), 유효하면 스냅샷 specialCode 를 정규화된 최상위 코드로 덮어쓴다. 그리고 **validFrom 도 확인**(오늘 = 기존 KST 헬퍼 `ymdKst(now)` 의 `YYYY-MM-DD` 문자열, `validFrom <= 오늘 && 오늘 <= validTo` 문자열 비교 양끝 포함 — `new Date("YYYY-MM-DD")` 비교 금지 — validateSpecialCode 와 같은 판정 함수를 specialCodes.ts 에 두고 둘 다 사용). 화면(AdminPricingRules.tsx)은 바꾸지 마라(이미 대문자·고정 기간을 보낸다).
   - 시험 `server/b6e.specialCodes.test.ts`: 같은 코드 두 번 create → 두 번째 CONFLICT·쓰기 0 / "ab" → "AB" 로 저장 / "A" ·"한글"·"A/B" 거부 / validFrom "2026-02-30" 거부 / validFrom > validTo 거부 / 상담 접수: validFrom 이 내일인 코드 → specialCode 제거·channel general / 소문자 코드 입력 → 대문자 문서로 인정 / validTo 어제 → 제거(기존 단언 유지) / 최상위 specialCode 없음 + quoteSnapshot {channel:"special", specialCode:"VIP"} → 저장 문서 channel general·specialCode 없음 / 최상위 "  " 도 같음 / 최상위 "vip"(유효) + 스냅샷 "OTHER" → 저장 스냅샷 specialCode "VIP" / 동시 create 2요청(같은 코드) → 1건 성공·1건 CONFLICT / validTo 가 오늘인 코드: KST 00:00·23:59 각각 유효, 다음 날 00:00 무효 / validFrom 이 오늘: KST 00:00 유효.
4. 마지막에 `node scripts/ds/scan-public-writes.mjs --write`(재생성 전 정상 JSON 확인)·`node scripts/db/tx-ledger-check.mjs`·`node scripts/db/classify-collections.mjs --check`.

## 하지 마라 / 해도 된다
- 하지 마라: 정적 셸 빌드 경로 변경(이 계약 밖), app.ts 본문 한도 변경, 다른 시스템 설정 키 검증 추가, 특판 화면 수정, 권한 변경, 새 컬렉션.
- 해도 된다: 시험 목에 batch 추가, 새 시험 파일, 화면 안내 문구의 숫자만 상수로 교체.
