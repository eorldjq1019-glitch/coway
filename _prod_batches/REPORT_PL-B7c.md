# REPORT PL-B7c — 파트너스 운영 안전장치 (1단계)

## 1. 개요 및 intent
- **intent**: PL-B7c — 파트너스 운영 안전장치. 운영 필수 키 1단계(경고 + health 에 키 유무 boolean), 분석 IP 해시의 고정 대체 비밀값 제거, 분석 레이트리밋 장애 시 fail-closed, 서버 Sentry 이벤트 개인정보 가림, Sentry CSP 허용, .env.example 정정.
- **risk**: medium
- **attempt**: 1

---

## 2. 수정한 파일 목록 (`owns` 대조)

| 파일 경로 | `owns` 포함 여부 | 줄 수 | 수정 내용 |
|---|---|---|---|
| `partners-recruiting/server/_core/env.ts` | 포함 | 59줄 (<= 200) | `getKeyReadiness()` 함수 추가, 운영 필수 키(`SENSITIVE_ENVELOPE_KEY`, `IP_HASH_SECRET`) 누락 시 console.error 1회 경고 |
| `partners-recruiting/server/_core/env.test.ts` | 포함 | 183줄 (<= 200) | 운영 필수 키 1단계 시험 (31자 false, 32자 true, 공백32개 false, console.error 키 이름만 출력 등) |
| `partners-recruiting/server/ds/health.ts` | 포함 | 34줄 (<= 200) | 200/503 응답 본문에 `keys: getKeyReadiness()` (boolean 2개) 추가 |
| `partners-recruiting/server/ds/health.test.ts` | 포함 | 173줄 (<= 200) | health 응답 toEqual 기대값에 keys 추가 및 실제 키 값 JSON 노출 방지 단언 추가 |
| `partners-recruiting/server/track.ts` | 포함 | 175줄 (<= 200) | IP 해시 고정 대체값 제거, 미설정 시 운영 unconfigured / 개발 DEV_ONLY_IP_HASH_SECRET 분기, 레이트리밋 장애 시 503 fail-closed |
| `partners-recruiting/server/track.ratelimit.test.ts` | 포함 | 174줄 (<= 200) | 레이트리밋 예외 시 503 `RATE_LIMIT_UNAVAILABLE` 및 Supabase/Firestore 부수효과 0회 단언 |
| `partners-recruiting/server/track.iphash.test.ts` | 포함 (신규) | 144줄 (<= 200) | IP 해시 정상 hex, 운영+미설정 unconfigured, 비운영 hex, 공백 32개 unconfigured 단언 |
| `partners-recruiting/server/_core/monitoring.ts` | 포함 | 152줄 (<= 200) | `scrubServerEvent` 구현: 부분 디코딩(최대3회)+maskTokenPath, 전화번호 `***`, extra/contexts/headers 재귀 `[redacted]`, beforeSend 등록 |
| `partners-recruiting/server/_core/monitoring.test.ts` | 포함 (신규) | 166줄 (<= 200) | 토큰 URL, 변형/깨진 인코딩, headers/extra/contexts 민감키 가림, 전화번호 마스킹, beforeSend 바인딩 단언 |
| `partners-recruiting/vercel.json` | 포함 | 51줄 (<= 200) | CSP `connect-src`에 `https://*.ingest.sentry.io https://*.ingest.us.sentry.io` 추가 |
| `partners-recruiting/server/vercelConfig.test.ts` | 포함 | 83줄 (<= 200) | vercel.json CSP connect-src 내 두 Sentry 호스트 존재 단언 |
| `partners-recruiting/.env.example` | 포함 | 52줄 (<= 200) | `IP_HASH_SECRET=` 추가 및 Sentry DSN 수집 안내 갱신 |
| `_prod_batches/REPORT_PL-B7c.md` | 포함 | 본 문서 | 작업 검증 결과 및 보고서 |

*확인: `owns` 밖 파일은 일절 수정하지 않았으며, 모든 파일이 200줄 단일 책임 원칙을 100% 준수함.*

---

## 3. 항목별 판정 및 커밋 내역

| 항목 | 커밋 | 판정 | 상세 내용 |
|---|---|---|---|
| **1. 운영 필수 키 1단계** | `68333a9` | **PASS** | `getKeyReadiness()`(envelope, ipHash boolean 2개 반환) 추가. `validateCoreEnv()`에서 운영 환경 시 둘 중 하나라도 false면 `console.error` 1회(키 이름만 출력, 값 미출력, throw 하지 않음). `env.test.ts` 11/11 PASS. |
| **2. health 에 키 유무** | `ef9fe30` | **PASS** | `ds/health.ts` 200/503 응답에 `keys: getKeyReadiness()` 추가. 키 값이 들어가도 응답 JSON에 실제 비밀값이 노출되지 않음을 단언. `health.test.ts` 5/5 PASS. |
| **3. IP 해시 대체 비밀값 제거** | `1ed3481`, `ec6f96a` | **PASS** | `track.ts` 고정 대체 문자열 제거. `IP_HASH_SECRET` 길이 >= 32면 HMAC sha256 hex, 미설정이면서 운영이면 `"unconfigured"` 저장(원 IP 비해시), 비운영이면 `DEV_ONLY_IP_HASH_SECRET` 폴백. `track.iphash.test.ts` 4/4 PASS. |
| **4. 레이트리밋 장애 fail-closed** | `a3a7b7c` | **PASS** | `assertRateLimit` 호출 중 `TOO_MANY_REQUESTS` 외 예외 시 503 `{ error: "RATE_LIMIT_UNAVAILABLE" }` 즉시 반환 및 후속 Supabase fetch / Firestore batch 호출 0회 단언. `track.ratelimit.test.ts` 4/4 PASS. |
| **5. 서버 Sentry 가림** | `80a4b25` | **PASS** | `scrubServerEvent` 구현. 유효 `%XX` 부분 디코딩(최대 3회), `maskTokenPath`, 쿼리 파라미터 민감 키 토큰화, 전화번호(국내/국제형) `***` 마스킹, extra/contexts/headers 재귀적 민감 키(`[redacted]`) 가림, WeakSet 순환 참조 방어. `Sentry.init`에 `beforeSend`/`beforeSendTransaction` 바인딩, `captureServerError` setExtras 적용. `monitoring.test.ts` 6/6 PASS. |
| **6. Sentry CSP** | `17bb8a4` | **PASS** | `vercel.json` CSP `connect-src`에 `https://*.ingest.sentry.io https://*.ingest.us.sentry.io` 추가 (타 지시어 유지). `vercelConfig.test.ts` 6/6 PASS. |
| **7. .env.example 정정** | `7aff1d5` | **PASS** | `IP_HASH_SECRET=` 주석 추가, Sentry 주석을 서버/클라이언트 가림 기능 사실대로 기술, 값은 공백 유지. |

---

## 4. common-security.md 점검표 (§3, §6, §9)

| 조항 | 점검 항목 | 대상 파일:행 | 판정 | 근거 및 구현 상세 |
|---|---|---|---|---|
| **§3. 시크릿·환경변수** | 운영 필수 키 검증 및 런타임 노출 방지 | `server/_core/env.ts:14-20,38-48` | **PASS** | `getKeyReadiness()`로 키 길이 >= 32 검사. 운영 시 console.error에 키 이름만 출력하고 값은 절대 노출하지 않음. |
| **§3. 시크릿·환경변수** | 헬스체크 비밀값 은닉 | `server/ds/health.ts:24,30` | **PASS** | 200/503 응답에 boolean 플래그(`envelope`, `ipHash`)만 반환. 단위 시험에서 `JSON.stringify(res.body)` 내 실제 키 값 부재 확인. |
| **§3. 시크릿·환경변수** | 하드코딩된 폴백 비밀값 제거 | `server/track.ts:57-75,108` | **PASS** | `IP_HASH_SECRET` 미설정 시 운영 환경에서는 고정 문자열 `"unconfigured"`를 사용하여 하드코딩 대체키 해싱을 원천 제거. |
| **§3. 시크릿·환경변수** | 예시 파일 최신화 및 비밀값 공백 | `.env.example:21-22,41-43` | **PASS** | `IP_HASH_SECRET=` 추가 및 안내 주석 반영, 값은 공백 유지. |
| **§6. 남용 방지** | 레이트리밋 장애 시 fail-closed | `server/track.ts:79-87` | **PASS** | `assertRateLimit` 호출 중 `TOO_MANY_REQUESTS` 외 예외(예: Redis 장애) 발생 시 503 `RATE_LIMIT_UNAVAILABLE` 반환 후 즉시 return. |
| **§6. 남용 방지** | 장애 시 부수효과 차단 | `server/track.ratelimit.test.ts:73-92` | **PASS** | 503 반환 시 Supabase fetch 0회, Firestore batch 0회 호출 단언 통과 (장애 시 외부 쓰기 부수효과 0건 보장). |
| **§9. 로그·개인정보** | URL/토큰/쿼리 마스킹 | `server/_core/monitoring.ts:8-34` | **PASS** | `%XX` 부분 디코딩(최대 3회), `maskTokenPath`, 쿼리 파라미터 내 민감 키 토큰화로 URL 인코딩 우회 및 토큰 경로 차단. |
| **§9. 로그·개인정보** | 전화번호 마스킹 | `server/_core/monitoring.ts:11,32` | **PASS** | 국내형 `01[016789]` 및 국제형 `\+82[\s-]?1[016789]` 7~8자리 전화번호를 모두 `***`로 치환. |
| **§9. 로그·개인정보** | Context/Headers 민감 키 재귀 가림 | `server/_core/monitoring.ts:36-64` | **PASS** | extra, contexts, request.headers 대상 `/phone|tel|mobile|token|secret|password|account|email/i` 키를 `[redacted]`로 재귀 가림. WeakSet 순환 참조 방어. |
| **§9. 로그·개인정보** | Sentry 이벤트 전송 필터링 강제 | `server/_core/monitoring.ts:136-137,143` | **PASS** | `Sentry.init`의 `beforeSend`, `beforeSendTransaction`에 `scrubServerEvent` 바인딩, `captureServerError`의 `setExtras`에도 가린 값 적용. |

---

## 5. 검증 (Verify) 명령 실행 결과

실행 명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`

### 1) `npm run check` (tsc --noEmit)
- **Exit Code: 0** (0 Errors)

### 2) `npm run harness` (하네스 게이트 11종)
- **결과**: 총 11개 게이트 중 10개 통과 / 1개 실패 (소요 시간: 87.28초)
- 출력 요약 (끝 30줄):
```
------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 10개 통과 / 1개 실패 (소요 시간: 87.28초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 11.21s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 3.17s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 3.69s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 2.51s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 2.99s | `node scripts/prebuild.test.mjs && node scripts/harness/line-guard.test.mjs` |
| 6 | build | ✅ PASS | 24.93s | `npm run build` |
| 7 | brand | ✅ PASS | 1.54s | `npm run check:brand` |
| 8 | test | ✅ PASS | 33.41s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.05s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ❌ FAIL | 3.45s | `npm audit high+critical 래칫` |
| 11 | node-engines | ✅ PASS | 0.34s | `node ../customer-home/scripts/check-node-engines.mjs .` |

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다.

  - [audit] high+critical 취약점 1건(high 0, critical 1)이 baseline(0건)을 초과했습니다.
```

### 3) `npm test`
- **Exit Code: 0**
- Test Files: **98 passed (98)**
- Tests: **484 passed (484)**

### 4) `npm run build`
- **Exit Code: 0**
- Vite 클라이언트 빌드 정상 완료 (2518 modules transformed)
- esbuild 서버 번들 정상 완료 (`server-dist/index.js` 83.8kb)
- `copy-dist`, `build-jsonld`, `check-public-artifacts` 정상 통과

---

## 6. 못 한 항목 및 범위 밖 발견 사항

1. **하네스 게이트 10 (`audit`) FAIL**:
   - 내용: `dompurify <=3.4.16` 라이브러리의 critical 취약점(split template expressions bypass 등) 1건이 baseline(0건)을 초과하여 FAIL 발생.
   - 사유: PLAN.md 공통 규칙 1항(`npm install 금지`, `owns 밖 수정 금지`)에 따라 `package.json`, `package-lock.json` 및 `scripts/harness/audit-baseline.json`은 본 작업의 `owns` 범위 밖이므로 임의 패키지 설치 또는 베이스라인 수정을 진행하지 않고 보존함.
2. **`shared/productImageManifest.json` 빌드 시 자동 복사 감지**:
   - `npm test` 및 `npm run build` 시 prebuild 스크립트(`copy-shared.mjs`)에 의해 `partners-recruiting/shared/productImageManifest.json` 파일이 갱신되는 현상이 발생했으나, `owns` 밖 파일이므로 작업 트리 클린 상태 유지를 위해 `git checkout`으로 원복 완료함.
