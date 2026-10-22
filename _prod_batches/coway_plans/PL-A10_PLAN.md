---
intent: PL-A10 — 파트너 신분증·통장 사본 공개 URL 차단(마스터 플랜 v2 A10). R2_PUBLIC_URL 이 설정돼 있으면 partner-docs 업로드가 공개 URL 로 Firestore 에 저장·응답되고, 스토리지 프록시의 partner-docs 차단은 R2 공개 도메인 직접 접근에는 효력이 없다.
risk: high
owns:
  - customer-home/server/storage.ts
  - customer-home/server/routers/partnerPortal.ts
  - customer-home/server/db/partnerDocs.ts
  - customer-home/server/db/partnerDocSign.ts
  - customer-home/server/partnerDocs.signed.test.ts
  - customer-home/server/partnerDocLock.test.ts
  - customer-home/server/adminMutations.partner.integration.test.ts
  - customer-home/server/storageProxy.test.ts
  - customer-home/scripts/ops-partner-docs-migrate-dryrun.mjs
  - customer-home/scripts/ops-partner-docs-migrate-dryrun.test.mjs
  - customer-home/docs/design/dual-store/public-writes.json
  - _prod_batches/REPORT_PL-A10.md
owns_source: 클로드 확인(10-23 서브에이전트 조사 파일:줄) — storagePut storage.ts:47(URL 합성 :65 — R2_PUBLIC_URL 있으면 `${publicUrl}/${key}`), storageGet :69·:77, 기존 서명 함수 storageGetSignedUrl :80-88(이미 adminAssets.ts:108 사용), 프록시 차단 _core/storageProxy.ts:6-13·44-48(partner-docs 403 — 유지), uploadDoc routers/partnerPortal.ts:106-150(키 :139, 저장 fileUrl :147 = upload.url||input.fileUrl, 응답 fileUrl :149, 입력 fileUrl :115), docs :152-157 → getPartnerDocs(db/partnerDocs.ts:46-74, fileUrl 그대로 :61), 저장 컬렉션 partner_documents(partnerDocs.ts:32, key 필드 없음). **클라이언트에서 uploadDoc·docs·fileUrl 사용처 0건, 관리자 서류 열람 화면·프로시저 없음** → 새 화면은 만들지 않는다. 다른 storagePut 호출자(partnerAdmin.ts:145, adminAssets.ts:57·118, auditLogArchive.ts:100, imageGeneration.ts:99)는 partner-docs 키가 아니라 영향 없음(시험으로 보증). 시험: adminMutations.partner.integration.test.ts:146-170(fileUrl `/^\/assets\//` 단언 — 수정 필요), partnerDocLock.test.ts(storage·partnerDocs 목), storageProxy.test.ts. routers/partnerPortal.ts 197줄 → 로직은 새 db/partnerDocSign.ts. PL-W1A 는 db/partnerPortal.ts 만, PL-W1C 는 maintenanceGate 의 경로 이름만 — 이 계약과 파일 겹침 없음. 레인에서 `grep -rln "storagePut\|storageGet\b\|storageGetSignedUrl\|getPartnerDocs\|savePartnerDoc\|partner-docs" customer-home/server customer-home/scripts` 로 재확인.
verify_note: HARNESS_SKIP_FACTS=1 은 레인 실주행 결과 의존 게이트 6개만 건너뛰는 확립된 레인 모드(묶음 배포 때 클로드가 실주행 후 전체 하네스로 확인). 나머지 게이트 전부 exit 0.
verify: cd customer-home && npx tsc --noEmit -p . && HARNESS_SKIP_FACTS=1 npm run harness && node A:/안티그래비티/_tools/ops/max-lines.mjs 200 server/storage.ts server/routers/partnerPortal.ts server/db/partnerDocs.ts server/db/partnerDocSign.ts scripts/ops-partner-docs-migrate-dryrun.mjs
attempt: 1
open:
  - none
---

# PL-A10 — 파트너 서류 공개 URL 차단

## 공통 규칙
1. 재해석 금지. 새 화면·새 관리자 프로시저 만들지 마라. 미커밋 변경 원복 금지, push 금지, 금고 접근 금지, BOM 금지, 포그라운드만. **운영 R2·Firestore 에 접속하는 실행 금지**(드라이런 스크립트는 시험으로만 검증).
2. **실패하는 시험 먼저**(FAIL 출력을 REPORT 에).
3. DS 원장 public-writes.json 은 게이트 FAIL 시 `cd customer-home && node scripts/ds/scan-public-writes.mjs --write` 로만 재생성.
4. 200줄 이하. 커밋은 항목 1~4 각각 독립(`fix(coway): PL-A10-<번호> …`), 마지막 REPORT(verify 출력 원문 끝 30줄·FAIL→PASS·항목별 판정).

## 결정
- `storagePut`·`storageGet` 안에서 키가 `partner-docs/` 로 시작하면 **url 을 빈 문자열로**(공개 URL·`/api/storage/` 합성 금지). R2 미설정 개발 환경의 `/assets/` 반환은 partner-docs 도 빈 문자열(일관). 다른 접두사는 동작 불변.
- uploadDoc: 입력의 `fileUrl`(:115) 필드 삭제(클라이언트 사용처 0), 저장은 `fileKey: upload.key` + `fileUrl: ""`, 응답에서 fileUrl 제거(`{ docId, success, fileName }`).
- 판정은 **정규화된 키**로: 앞의 `/` 를 떼고 `partner-docs/` 로 시작하는지(`/partner-docs/p1/a.jpg` 도 해당).
- docs(포털): **getPartnerDocs 결과에 서명만 덧붙인다(Firestore 직접 조회 금지 — partnerDocLock.test.ts:89·111 이 getPartnerDocs 호출 수를 단언)**. PartnerDocRecord·매핑(partnerDocs.ts:61)에 `fileKey?` 추가. 각 문서에 `fileKey` 가 있으면 **5분(300초) 서명 URL** 을 `viewUrl` 로, 없으면(레거시) `viewUrl: null`. 응답에 저장된 `fileUrl`(레거시 공개 URL 포함)은 **내보내지 않는다**. 서명 전 검증: 문서 partnerId === 토큰 partnerId 이고 fileKey 가 `partner-docs/${partnerId}/` 로 시작(끝 `/` 포함 — `p1x` 는 불일치). 서명·검증 로직은 새 파일 `db/partnerDocSign.ts`.
- `storageGetSignedUrl` 은 **수정하지 않는다**(adminAssets 와 공유 — R2 미설정 개발이면 `/assets/…`, 운영이면 throw). partnerDocSign 은 **문서별 try/catch** 로 실패하면 그 문서만 `viewUrl: null` + `captureServerError`, 서명 결과가 falsy 여도 null(목록 전체 500 금지).
- 이전 드라이런 스크립트 `scripts/ops-partner-docs-migrate-dryrun.mjs`: 입력 `[{id, partnerId, fileUrl}]` 배열 JSON(파일 경로 인자). 형식 판정: 공개 도메인 `^https?://[^/]+/(partner-docs/.+)$`(호스트 무관), `/api/storage/(partner-docs/.+)`, `/assets/(partner-docs/.+)`(쿼리 문자열 제거). 출력은 문서마다 한 줄 `{id, status: "복원"|"복원 불가"|"소유 불일치", fileKey: 앞 12자+"…"}` + 끝에 "R2 객체 존재는 미확인(10-11 partner-docs 삭제 도구가 있었음)" 한 줄. **순수 함수를 export** 하고 main 은 `import.meta.url === pathToFileURL(process.argv[1]).href` 일 때만 실행(시험에서 import 시 main 미실행). Firestore·R2 직접 접속 코드 금지.

## 할 일과 시험 (실패하는 시험 먼저)
**시험 파일 위치**: 1~3 번 단언은 모두 목 기반 단위 시험 `server/partnerDocs.signed.test.ts` 에 둔다(통합 시험 adminMutations.partner.integration.test.ts 는 vitest.config.ts:18 에서 제외돼 verify 가 돌리지 않는다 — 그 파일 :161·:166 은 새 모양에 맞추기만). storage 시험은 `ENV.r2PublicUrl` 이 모듈 로드 때 고정되므로(env.ts:26) process.env 의 R2_*·R2_PUBLIC_URL 을 먼저 설정하고 `vi.resetModules()` 후 동적 import, `@aws-sdk/client-s3` 는 목. storagePut 반환 key 에는 해시 접미사가 붙으므로(storage.ts:54) 키는 **접두사로** 단언.
1. **공개 URL 0**(storage.ts): R2_PUBLIC_URL 설정 상태에서 `storagePut("partner-docs/p1/a.jpg")` → url "" / 앞에 `/` 붙은 `"/partner-docs/p1/a.jpg"` → url "" / `storageGet` 동일 / `products/x.jpg` → 기존처럼 공개 URL(회귀) / R2 미설정 개발 → partner-docs 는 "", 다른 키는 `/assets/`.
2. **업로드 저장·응답**(partnerPortal.ts·partnerDocs.ts): uploadDoc 응답 `JSON.stringify` 에 'http'·'/api/storage'·'/assets/' 0, 저장 문서에 fileKey(접두사 `partner-docs/p1/`)·fileUrl "" / 입력에 fileUrl 을 보내도 저장에 반영 안 됨.
3. **서명 열람**(partnerDocSign.ts·docs): fileKey 문서 → viewUrl 이 서명 함수로 만들어지고 expiresIn 300 으로 호출 / 레거시(fileKey 없음) → viewUrl null·응답에 fileUrl 키 없음 / fileKey 가 `partner-docs/<다른pid>/` 또는 토큰 p1 에 `partner-docs/p1x/…` → viewUrl null(서명 호출 0회) / 서명 함수 reject 1건 → 그 문서만 null·나머지 정상·captureServerError 1회 / 다른 파트너 토큰 → 자기 문서만 / getPartnerDocs 경유(직접 조회 0). storageProxy.test.ts 에 `/manus-storage/partner-docs/...` 403 회귀 한 줄.
4. **드라이런 스크립트**: 3형식 분류·fileKey 복원·소유 불일치·빈 fileUrl "복원 불가", 쓰기 함수 호출 0, 출력에 키 원문 없음(축약), import 만으로 main 미실행 — `ops-partner-docs-migrate-dryrun.test.mjs`(셔뱅 금지 — 깨끗한 체크아웃 CRLF 문제).

## 절대 하지 마라 / 해도 되는 것
- 하지 마라: 관리자 서류 열람 화면·프로시저 신설, storageProxy.ts 차단 규칙 변경, 다른 접두사 URL 동작 변경, 운영 데이터 접속, flagGuard·maintenanceGate·db/partnerPortal.ts 수정, push.
- 해도 된다: 기존 storageGetSignedUrl 재사용, owns 시험 목 보강·기존 단언 수정(REPORT 에 이유), public-writes.json 재생성.
