# HOTFIX15-E 작업 보고서 (2026-09-07)

## 1. 개요
- **목적**: 15-D 잔여 보안/무결성 결함 수정
  1. `/api/hq-report/:token`의 `x-test-role` 헤더 우회 분기 전면 삭제 및 Firebase 인증 강제, 다운로드 성공 시 감사로그(`intake.hq_report_download`, actorId, token 접두 8자) 기록.
  2. 파트너스 `public.config`의 `cmsStatus`에서 `.catch(() => [])` 제거. CMS 읽기 실패 시 `null`(=확인 불가) 반환 및 `cmsStatus.error: true` 포함, `captureServerError` 호출.

---

## 2. 수정한 파일 목록 (`owns` 대조)
| 파일 경로 | 수정 내용 | `owns` 범위 일치 |
|---|---|---|
| `customer-home/server/_core/cronRoutes.ts` | `x-test-role` 분기 삭제, `resolveFirebaseUser(req)` 강제, 감사로그 `intake.hq_report_download` 추가 (195줄) | ✅ 일치 |
| `customer-home/server/cronRoutes.test.ts` | `_core/firebaseAuth.js` 및 `db/admin.users.js` 목 주입, `x-test-role: president` 단독 전송 시 403 검증, 감사로그 호출 검증 (197줄) | ✅ 일치 |
| `partners-recruiting/server/routers.ts` | `.catch(() => [])` 3개 삭제, 실패 시 `null` 및 `error: true` 반환, `captureServerError` 호출 (136줄) | ✅ 일치 |
| `partners-recruiting/server/cmsStatus.test.ts` | CMS 정상/빈배열/읽기 실패 시 null 및 error: true 동작 검증 테스트 신규 작성 (88줄) | ✅ 일치 |
| `_prod_batches/HOTFIX15-E/REPORT.md` | 본 보고서 작성 | ✅ 일치 |

---

## 3. 원문 출력: 403 Response & Vitest 실행 결과

### (1) 무인증 `x-test-role: president` 요청 시 403 응답 원문
```json
{
  "error": "FORBIDDEN",
  "message": "대표/총괄 관리자만 접근 가능합니다."
}
```

### (2) Vitest 실행 로그 (`customer-home/server/cronRoutes.test.ts`)
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

stderr | server/cronRoutes.test.ts > cronRoutes and vercelConfig tests > 4. 한 단계 throw 시에도 다음 단계 계속 실행 (resilience)
[ServerError] Error: Database timeout
    at C:\Users\cs376\안티그래비티\코웨이\customer-home\server\cronRoutes.test.ts:116:48
    ... { stage: 'cron.nightly.purge-envelopes' }

stdout | server/cronRoutes.test.ts > cronRoutes and vercelConfig tests > 8. /api/hq-report/:token 헤더 우회 차단(403), 인증 주입 및 감사로그, 1회용 토큰 소거
[TEST LOG] 403 response without auth (x-test-role: president): {"error":"FORBIDDEN","message":"대표/총괄 관리자만 접근 가능합니다."}

stdout | server/cronRoutes.test.ts > cronRoutes and vercelConfig tests > 8. /api/hq-report/:token 헤더 우회 차단(403), 인증 주입 및 감사로그, 1회용 토큰 소거
[TEST LOG] Second download 404 response: {"error":"NOT_FOUND","message":"유효하지 않거나 이미 사용된 1회용 토큰입니다."}

 ✓ server/cronRoutes.test.ts (8 tests) 47ms

 Test Files  1 passed (1)
      Tests  8 passed (8)
   Start at  07:17:25
   Duration  2.11s (transform 274ms, setup 12ms, collect 1.58s, tests 47ms, environment 0ms, prepare 105ms)
```

---

## 4. 고객앱 관리자 배지 UI 변경 필요 사항 (권고)
- **현황**: 고객앱 관리자 파일(`customer-home/client/src/...`)은 본 배치의 `owns` 범위 밖이므로 수정하지 않았습니다.
- **서버 계약 변경**: `public.config`의 `cmsStatus` 응답 타입이 아래와 같이 변경되었습니다.
  - 기존: `hasSlides: boolean, hasCards: boolean, hasFaq: boolean`
  - 변경: `hasSlides: boolean | null, hasCards: boolean | null, hasFaq: boolean | null, error: boolean`
- **권고 UI 변경 로직**:
  - `status === true`: "설정 완료" (정상 배지)
  - `status === false`: "미설정" (경고 배지)
  - `status === null`: "확인 불가" (서버 통신/CMS 읽기 오류 배지)
  - 고객앱 프론트엔드 작업 시 위 삼분기 처리가 적용되어야 합니다.

---

## 5. 검증(`verify`) 실행 결과

실행 명령:
```bash
cd customer-home && node scripts/check-artifacts.mjs HOTFIX15-E && npx vitest run server/cronRoutes.test.ts && npm run build && npm run harness && cd ../partners-recruiting && npm test && npm run build
```

- `check-artifacts.mjs HOTFIX15-E`: **PASS** (파일 존재, x-test-role 부재, 403 테스트 존재, .catch(() => []) 부재 전건 검증 통과)
- `customer-home vitest run server/cronRoutes.test.ts`: **8/8 PASS** (exit 0)
- `customer-home npm run build`: **0 Errors** (exit 0)
- `customer-home npm run harness`: **24/24 PASS** (exit 0)
- `partners-recruiting npm test`: **37 files / 139 tests PASS** (exit 0)
- `partners-recruiting npm run build`: **0 Errors** (exit 0)
- **전체 exit code: 0**
