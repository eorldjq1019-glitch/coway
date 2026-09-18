# REPORT_Q1b: 시드에 siteSettings 컬렉션 추가 및 재덤프·재주입·재export

## 1. 개요 및 4대 의사결정 요약
- **목적**: 관리자 QA 시드에 `siteSettings` 컬렉션(전량)을 추가하고 프로덕션 덤프(`dump.json`), 에뮬레이터 주입·검증, 에뮬레이터 내보내기(`export`)를 일괄 갱신.
- **배경**: 에뮬레이터 실주행에서 `/admin/partner-referrals`가 `partnerSettlement.commissionTable`(`siteSettings` 문서) 부재로 `SERVICE_UNAVAILABLE` 콘솔 에러를 유발함. 빈 DB에 의한 현상이므로 시드 확충으로 해결.
- **4대 의사결정 카드**:
  - **결정 (Decision)**: `scripts/admin-qa/seed.config.mjs`의 `SEED` 배열에 `{ collection: "siteSettings", limit: 200 }` 추가 후 재덤프 및 재주입 실행.
  - **이유 (Reason)**: 파트너 정산 수수료율 테이블 등 필수 사이트 설정 문서가 로컬 에뮬레이터 환경에 시딩되어야 관리자 화면의 실주행 테스트가 정상 동작함.
  - **제약 (Constraint)**: 프로덕션 쓰기 0건(읽기 전용 덤프), `firestore-dump.mjs` 및 `mask.mjs` 무수정(검수 통과분 보존), 포그라운드 동기 실행.
  - **다음 확인 (Next Action)**: 에뮬레이터 실주행(Q2) 시 `/admin/partner-referrals` 및 관련 화면에서 `siteSettings` 관련 런타임 오류 없이 정상 렌더링 확인.

---

## 2. verify 4단계 실행 출력 원문 및 Exit Code

### Step 1: `node scripts/admin-qa/firestore-dump.mjs --dump --out scripts/admin-qa/seed/dump.json`
- **Exit Code**: `0`
- **실행 출력 원문**:
```
◇ injected env (22) from .env // tip: ◈ encrypted .env [www.dotenvx.com]
◇ injected env (2) from .env.local // tip: ⌘ suppress logs { quiet: true }
[dump] users pick [role == pending]: 0건
[dump] users pick [role == agent]: 0건
[dump] users pick [role == manager]: 0건
[dump] users: dumped 2 docs
[dump] consultationRequests pick [status == contacted]: 0건
[dump] consultationRequests pick [status == scheduled]: 0건
[dump] consultationRequests pick [status == completed]: 0건
[dump] consultationRequests pick [status == cancelled]: 0건
[dump] consultationRequests: dumped 2 docs
[dump] consultationActivities: dumped 5 docs
[dump] auditLogs: dumped 20 docs
[dump] systemConfigs: dumped 0 docs
[dump] siteSettings: dumped 8 docs
[dump] legal_docs: dumped 2 docs
[dump] catalogTags: dumped 0 docs
[dump] organizationUnits: dumped 1 docs
[dump] referralCodes: dumped 0 docs
[dump] partnerLeads: dumped 0 docs
[dump] partnerSettlements: dumped 0 docs
[dump] partnerHeroSlides: dumped 0 docs
[dump] partnerCareerCards: dumped 0 docs
✅ [dump] Dump written to C:\tmp\qa-q1\customer-home\scripts\admin-qa\seed\dump.json
```

---

### Step 2: `node scripts/admin-qa/firestore-dump.mjs --load-and-verify --in scripts/admin-qa/seed/dump.json --export scripts/admin-qa/seed/export`
- **Exit Code**: `0`
- **실행 출력 원문**:
```
[load-and-verify] Spawning firebase emulators:exec in C:/Users/cs376/안티그래비티/코웨이...
i  emulators: Starting emulators: firestore
i  firestore: Firestore Emulator logging to firestore-debug.log
+  firestore: Firestore Emulator was started in standard edition.
+  firestore: Firestore Emulator UI websocket is running on 9150.
i  Running script: node C:/tmp/qa-q1/customer-home/scripts/admin-qa/firestore-dump.mjs --load-inner --in C:/tmp/qa-q1/customer-home/scripts/admin-qa/seed/dump.json
(node:33724) MetadataLookupWarning: received unexpected error = All promises were rejected code = UNKNOWN
(Use `node --trace-warnings ...` to show where the warning was created)
◇ injected env (22) from ..\..\..\..\tmp\qa-q1\customer-home\.env // tip: ⌁ auth for agents [www.vestauth.com]
◇ injected env (2) from ..\..\..\..\tmp\qa-q1\customer-home\.env.local // tip: ⌘ multiple files { path: ['.env.local', '.env'] }
[seed-catalog-from-manifest] Running in APPLY mode (project: coway-2026)...
(node:1332) [DEP0205] DeprecationWarning: `module.register()` is deprecated. Use `module.registerHooks()` instead.
(Use `node --trace-deprecation ...` to show where the warning was created)
[seed-catalog-from-manifest] Summary:
  Total products in manifest: 127
  New products: 124
  Updated existing products: 3
  Skipped (unchanged) products: 0
  Total variants processed (_bg excluded): 391
  기존 제품: Firestore 실조회 3건
  Firestore 확인: 제품 133건(manifest 출처 127건)
[seed-catalog-from-manifest] Successfully applied catalog updates to project coway-2026.

=== [load-inner] Summary JSON ===
{
  "lane": {
    "emulator": "127.0.0.1:8080",
    "status": "Ok"
  },
  "collections": {
    "users": 2,
    "consultationRequests": 2,
    "consultationActivities": 5,
    "auditLogs": 20,
    "systemConfigs": 0,
    "siteSettings": 8,
    "legal_docs": 2,
    "catalogTags": 0,
    "organizationUnits": 1,
    "referralCodes": 0,
    "partnerLeads": 0,
    "partnerSettlements": 0,
    "partnerHeroSlides": 0,
    "partnerCareerCards": 0,
    "products": 133,
    "productRentalPlans": 36,
    "productPositions": 27
  },
  "tsVerifiedPaths": 57,
  "qaUser": {
    "uid": "fAC9aM6kIbaqdgUIDtFOPI8rdDh1",
    "action": "유지"
  }
}
+  Script exited successfully (code 0)
i  Automatically exporting data using --export-on-exit "C:/tmp/qa-q1/customer-home/scripts/admin-qa/seed/export" please wait for the export to finish...
i  Found running emulator hub for project coway-2026 at http://127.0.0.1:4400
i  Exporting data to: C:\tmp\qa-q1\customer-home\scripts\admin-qa\seed\export
i  emulators: Received export request. Exporting data to C:\tmp\qa-q1\customer-home\scripts\admin-qa\seed\export.
+  emulators: Export complete.
+  Export complete
i  emulators: Shutting down emulators.
i  firestore: Stopping Firestore Emulator
!  Firestore Emulator has exited upon receiving signal: SIGINT
i  hub: Stopping emulator hub
i  logging: Stopping Logging Emulator
✅ [load-and-verify] Verified export metadata at C:\tmp\qa-q1\customer-home\scripts\admin-qa\seed\export\firebase-export-metadata.json
```

---

### Step 3: `npx vitest run scripts/admin-qa/mask.test.mjs server/catalogSeedFromManifest.test.ts`
- **Exit Code**: `0`
- **실행 출력 원문**:
```
 RUN  v2.1.9 C:/tmp/qa-q1/customer-home

 ✓ scripts/admin-qa/mask.test.mjs (4 tests) 6ms
 ✓ server/catalogSeedFromManifest.test.ts (9 tests) 69ms

 Test Files  2 passed (2)
      Tests  13 passed (13)
   Start at  03:10:39
   Duration  715ms (transform 99ms, setup 29ms, collect 210ms, tests 75ms, environment 0ms, prepare 303ms)
```

---

### Step 4: `node scripts/check-artifacts.mjs Q1`
- **Exit Code**: `0`
- **실행 출력 원문**:
```
✅ [check-artifacts] Batch Q1: PASS (files, grep, wired, absent, maxLines, minCount verified)
```

---

## 3. siteSettings 건수 확인
- 프로덕션 덤프 결과: **8건** (`[dump] siteSettings: dumped 8 docs`)
- 에뮬레이터 로드 요약: **8건** (`"siteSettings": 8`)
- 판정: **PASS** (`siteSettings` 건수 > 0 확인 완료)

---

## 4. seed/export 디렉터리 목록
```
customer-home/scripts/admin-qa/seed/export
├── firebase-export-metadata.json (186 bytes)
└── firestore_export/
    ├── firestore_export.overall_export_metadata (97 bytes)
    └── all_namespaces/
        └── all_kinds/
            ├── all_namespaces_all_kinds.export_metadata (52 bytes)
            └── output-0 (270,254 bytes)
```

---

## 5. 수정 파일 및 owns 대조
- `scripts/admin-qa/seed.config.mjs` (owns 포함, 81줄 <= 200줄 준수)
- `scripts/admin-qa/seed/dump.json` (owns `scripts/admin-qa/seed/**` 포함)
- `scripts/admin-qa/seed/export/**` (owns `scripts/admin-qa/seed/**` 포함)
- `_prod_batches/REPORT_Q1b.md` (owns 포함)
- `owns` 외 임의 수정 파일: **0건**
