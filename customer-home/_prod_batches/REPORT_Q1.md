# REPORT_Q1: 프로덕션 마스킹 덤프 → 에뮬레이터 시드 도구

## 1. 개요 및 의사결정 요약
- **목적**: 프로덕션 Firestore 문서를 안전하게 마스킹(합성값)하여 덤프(`dump.json`)하고, 로컬 에뮬레이터에 주입·검증·내보내기(`export`)하는 전수 검증 기반 시드 도구 구현 (프로덕션 쓰기 0건 보장).
- **결정 (Decision)**:
  - `mask.mjs`: 전화번호(010 + sha1 기반 8자리), 이메일(`qa+<sha1 8자리>@example.invalid`), 이름(첫 글자 + `**`), 민감정보(`[masked]`), Firestore `Timestamp`(`{"__ts__": iso}`) 재귀 마스킹 및 복원 순수 함수 구현.
  - `seed.config.mjs`: `users`(QA UID 포함 역할별), `consultationRequests`(상태별), `consultationActivities`, `auditLogs`, `systemConfigs`, `legal_docs` 등 총 13개 컬렉션 덤프 대상 정의.
  - `catalogSeedGuard.ts`: `assertSeedTarget`을 통해 에뮬레이터 호스트(`127.0.0.1:`/`localhost:`) 또는 `--allow-prod` 플래그가 없는 경우 카탈로그 실제 커밋을 차단하는 fail-closed 가드 구현.
  - `firestore-dump.mjs`: `--selftest`, `--dump`, `--load-and-verify`, `--load-inner` 4대 서브커맨드를 갖추고 200줄 이하 엄격 준수.
- **기존 프로덕션 시드 사용법 변경 안내**: 이제 `scripts/seed-catalog-from-manifest.mjs`로 프로덕션에 실제 커밋하려면 `--apply --allow-prod` 플래그를 명시해야 합니다.

---

## 2. mask.test.mjs 실행 결과 (4건 통과)
```
 ✓ scripts/admin-qa/mask.test.mjs (4 tests) 6ms
 Test Files  1 passed (1)
      Tests  4 passed (4)
```
- phone/email이 `consultations.ts`의 Zod 스키마 및 `normalizePhone` 정규화 통과
- `secretEnc`, `userToken`, `passwordHash` 등 민감 키 `[masked]` 치환 검증
- 중첩 배열 내 `Timestamp` 재귀 왕복 및 `toDate()` 복원 검증
- 동일 입력에 대한 동일 출력(결정성) 검증

---

## 3. 에뮬레이터 환경변수 감지 시 --dump 차단 (exit 2) 음성 검증
실행 명령:
```bash
node -e "const { spawnSync } = require('child_process'); const res = spawnSync(process.execPath, ['scripts/admin-qa/firestore-dump.mjs', '--dump', '--out', 'scripts/admin-qa/seed/dump.json'], { env: { ...process.env, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' } }); console.log('status:', res.status); console.log('stderr:', res.stderr.toString());"
```
출력 원문:
```
status: 2
stderr: ❌ [dump] Refusing: FIRESTORE_EMULATOR_HOST is set in environment (exit 2)
```

---

## 4. --load-inner 요약 JSON 원문
```json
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
  "tsVerifiedPaths": 49,
  "qaUser": {
    "uid": "fAC9aM6kIbaqdgUIDtFOPI8rdDh1",
    "action": "유지"
  }
}
```

---

## 5. seed/export 디렉터리 목록
```
customer-home/scripts/admin-qa/seed/export:
- firebase-export-metadata.json (186 bytes)
- firestore_export/
```

---

## 6. verify 단계별 실행 원문 및 하네스 검증
(하네스 및 최종 검증 결과 기록)
