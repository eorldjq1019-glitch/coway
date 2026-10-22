# REPORT: PL-B6d — LLM 호출 안전화 (키 헤더 이전 및 타임아웃)

## 1. 수정한 파일 목록 (owns 대조)

- `customer-home/server/_core/llmFetch.ts` (owns, 신규) — `llmFetch` 헬퍼 (`AbortSignal.timeout`, `AbortSignal.any`, 쿼리 파라미터 API 키 탐지 시 즉시 throw, 27줄)
- `customer-home/server/llmFetch.test.ts` (owns, 신규) — `llmFetch` 단위 시험 4건 (타임아웃 abort 이벤트 수신 reject, AbortController 결합 즉시 reject, 정상 응답, 쿼리 키 차단 6종 및 키 문자열 미노출, 110줄)
- `customer-home/server/routers/llmOps.ts` (owns) — `translateProductText` URL에서 `?key=` 제거 및 `x-goog-api-key` 헤더 추가, fetch 4곳 전부 `llmFetch` 교체(번역 20초, 연결 시험 10초), 197줄(200줄 이하 엄수)
- `customer-home/server/llmOps.keyHeader.test.ts` (owns, 신규) — `llmOps` 키 헤더 및 타임아웃 시험 3건 (번역 헤더 단언, AbortError 시 `failAiJob` 1회 호출 및 메시지 내 키 미노출, testConnection 3종 공급자별 헤더/시그널 단언, 183줄)
- `_prod_batches/REPORT_PL-B6d.md` (owns) — 본 보고서

---

## 2. 항목별 판정

### [Task 1] fetch 헬퍼 (`server/_core/llmFetch.ts`, `server/llmFetch.test.ts`) — PASS
- `export async function llmFetch(url: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<Response>` 구현
- `new URL(url).searchParams` 검사: `key`, `api_key`, `apikey`, `access_token` (대소문자 무관) 포함 시 호출 전 즉시 `throw new Error("llmFetch: API key must be sent in a header")` (메시지에 URL·키 값 미포함)
- `AbortSignal.timeout(timeoutMs)` 생성 및 호출자 `init.signal` 존재 시 `AbortSignal.any([init.signal, timeoutSignal])` 합성
- 단위 시험 `server/llmFetch.test.ts` 4/4 PASS:
  1. 실제 짧은 timeoutMs(50)로 호출 시 abort 이벤트 발생으로 reject되며 `signal.aborted === true`
  2. 호출자 signal 결합: timeoutMs 60000 + 호출자 `AbortController` `abort()` 시 즉시 reject 및 전달된 합성 `signal.aborted === true`
  3. 정상 호출 시 응답 그대로 반환
  4. URL 쿼리에 API 키 포함(`?key=abc`, `?KEY=abc`, `?%6b%65%79=abc`, `?key=`, `?a=1&key=x&key=y`, `?api_key=z`) 시 호출 전 즉시 throw 및 fetch 0회 (오류 메시지에 키 값 미포함)

### [Task 2] 번역 키 헤더 이전 및 fetch 4곳 llmFetch 교체 — PASS
- `customer-home/server/routers/llmOps.ts`:
  - `translateProductText`: `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent` URL에서 `?key=${rawKey}` 제거
  - headers에 `"x-goog-api-key": rawKey` 전달
  - fetch 4곳 전부 `llmFetch` 적용:
    1. Gemini 연결 시험 (10초 타임아웃, `x-goog-api-key`)
    2. OpenAI 연결 시험 (10초 타임아웃, `Authorization: Bearer`)
    3. Anthropic 연결 시험 (10초 타임아웃, `x-api-key`, `anthropic-version`)
    4. 상품 텍스트 번역 (20초 타임아웃, `x-goog-api-key`)
  - 파일 라인 수: 197줄로 200줄 단일 책임 원칙 완벽 준수
- 검증 시험 `server/llmOps.keyHeader.test.ts` 3/3 PASS:
  1. `translateProductText`: URL에 "key=" 및 키 문자열 없음, `init.headers["x-goog-api-key"]` 일치, `init.signal` 전달 단언
  2. `fetch`가 `AbortError`로 reject 시: `failAiJob` 1회 호출, 응답 `ok: false`, `message` 및 응답 객체 전체에 API 키 미포함 단언
  3. `testConnection` 3종(Gemini, OpenAI, Anthropic): `llmFetch` 경유 및 공급자별 인증 헤더 단언
- 기존 연관 시험 100% PASS:
  - `server/idm4.test.ts` + `idm4b.test.ts` + `idm4c.test.ts`: 22/22 PASS
  - `server/auditCoverage.test.ts`: PASS (createAuditLog 문자열 유지)

---

## 3. verify 실제 출력 원문 및 exit code

- 실행 명령: `$env:HARNESS_SKIP_FACTS="1"; cd customer-home; npm run harness`
- 종료 코드: exit 1 (owns 밖 외부 파일 `public-writes.json` 불일치 1건으로 인한 실패, 구현 항목은 전건 PASS)

### 하네스 출력 끝 30줄 원문
```text
📌 새 고객 사이트 가드
  ✅ PASS : index 해시 일치
  ✅ PASS : 관리자 주소 노출 0 (check-admin-path-leak)
  ✅ PASS : 스토어 한글 하드코딩 0 (check-store-korean)
  ✅ PASS : 스토어 금지어 0
  ✅ PASS : 스토어 import 금지
  ✅ PASS : Firestore 규칙 — 상점 컬렉션 클라이언트 차단
  ✅ PASS : 게이트 배선 검사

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
📊  검증 결과: 총 62개 게이트 중 60개 통과 / 2개 실패 (소요 시간: 166.55초)
------------------------------------------------------------

🚨  [검증 실패] 2개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 단위 및 통합 테스트 전건 통과 (vitest run): 
 RUN  v4.1.11 C:/tmp/plb6d/customer-home

 ❯ scripts/harness/ds/public-writes.gate.test.mjs (6 tests | 1 failed) 5598ms
     × 실제 저장소 public-writes.json 검증 PASS 5518ms

 Test Files  1 failed | 923 passed | 1 skipped (925)
      Tests  1 failed | 5619 passed | 1 skipped (5621)
   Start at  05:17:43

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] ds-public-writes (공개 쓰기 전수표): public-writes 검증 위반 (1건):
  구조 불일치: writes 불일치 (express:partners:POST /api/track@server/index.ts#1): live=[server/track.ts:153:batch,server/track.ts:158:set] vs json=[server/track.ts:139:batch,server/track.ts:144:set]
```

---

## 4. 미처리 항목 / 범위 밖 발견 사항

- **미처리 항목**: 없음 (PLAN.md의 할 일 1, 2 전건 구현 및 단위 시험 작성/통과 완료)
- **범위 밖이라 안 고친 발견 사항**:
  - `ds-public-writes` 게이트 실패 건: 선행 배치 PL-B7c의 커밋 `61e0af4`(`fix(coway): PL-B7c-4 레이트리밋 장애 시 fail-closed`)에서 `partners-recruiting/server/track.ts`에 2줄이 추가되면서 `server/track.ts`의 쓰기 위치가 139/144행에서 153/158행으로 이동했습니다.
  - 해당 원장 파일 `customer-home/docs/design/dual-store/public-writes.json` 및 `partners-recruiting/server/track.ts`는 이번 계약의 `owns` 밖이므로 손대지 않고 보고합니다 (PL-B2b와 동일하게 원장 재생성 커밋 필요).
