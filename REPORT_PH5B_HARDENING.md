# REPORT PH5b Hardening (형식 검증·방어·테스트 보강)

## 1. 개요 및 의도 (Intent)
PH5 검수에서 확인된 결함을 해결:
- 클라이언트 `attribution.ts`: `REF_RE` 형식 검증(`/^[A-Z0-9_-]{3,32}$/`), UTM 120자 제한, safe stored parsing, 무효 또는 만료 시 원본 문자열 존재 시 localStorage 삭제, window undefined 방어.
- 서버 `referralLookup.ts`: 형식 불가능 코드(`/^[A-Z0-9_-]{1,32}$/` 위반 또는 `__*__` 예약어) Firestore 호출 전 사전 차단(invalid: true).
- 신규 하드닝 테스트 2건 작성 (`attribution.hardening.test.ts`, `referralLookup.hardening.test.ts`). 기존 테스트 파일은 일절 수정하지 않음.
- `leadFlow.parity.test.ts`: trackingEvents referralCode 단언 정확히 2줄 추가 (CWREF01 일치 및 NOPE99 null 확인).

---

## 2. 파일 목록 및 200줄 검증 (`wc -l`)

모든 파일이 200줄 이하 제한을 충족합니다:

```
125 partners-recruiting/client/src/lib/attribution.ts
138 partners-recruiting/client/src/lib/attribution.hardening.test.ts
64 partners-recruiting/server/db/referralLookup.ts
159 partners-recruiting/server/referralLookup.hardening.test.ts
199 partners-recruiting/server/leadFlow.parity.test.ts
```

### Owns 대조표
| 파일 경로 | 작업 내용 | Owns 포함 여부 |
|---|---|:---:|
| `partners-recruiting/client/src/lib/attribution.ts` | 형식 검증, window 가드, 파싱 안전화, 무효 키 삭제 | 포함 (수정) |
| `partners-recruiting/client/src/lib/attribution.hardening.test.ts` | k~r 8개 케이스 신규 하드닝 테스트 | 포함 (신규) |
| `partners-recruiting/server/db/referralLookup.ts` | 형식 불가능 코드 Firestore 조기 차단 | 포함 (수정) |
| `partners-recruiting/server/referralLookup.hardening.test.ts` | 필드조회 전용, 비활성, 형식불가, branchId 방어, 비동기실패 5개 케이스 | 포함 (신규) |
| `partners-recruiting/server/leadFlow.parity.test.ts` | form_submitted trackingEvent referralCode 단언 2줄 추가 | 포함 (수정) |
| `REPORT_PH5B_HARDENING.md` | 결과 보고서 | 포함 (신규) |
| `_prod_batches/PH5b-hardening/PROGRESS.md` | 작업 진행 상태 기록 | 포함 (신규) |
| `_prod_batches/PH5b.agy.log` | verify 로그 기록 | 포함 (신규) |

*기존 `attribution.test.ts` 및 `referralLookup.test.ts`는 전혀 수정하지 않았습니다.*

---

## 3. Verify 명령 실행 결과

**명령어**:
`cd partners-recruiting && npx vitest run client/src/lib/attribution.test.ts client/src/lib/attribution.hardening.test.ts server/referralLookup.test.ts server/referralLookup.hardening.test.ts server/leadFlow.parity.test.ts server/idempotency.test.ts`

**Exit Code**: `0`

**출력 원문**:
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 ✓ client/src/lib/attribution.test.ts (10 tests) 11ms
 ✓ client/src/lib/attribution.hardening.test.ts (8 tests) 11ms
stderr | server/referralLookup.test.ts > resolveReferralCode > Firestore 예외 발생 시 fail-open으로 invalid: false, raw를 보존한다
[resolveReferralCode] Firestore error — fail open: Error: Firestore unavailable
    at Object.collection (C:\Users\cs376\안티그래비티\코웨이\partners-recruiting\server\referralLookup.test.ts:56:43)
    at Module.resolveReferralCode (C:\Users\cs376\안티그래비티\코웨이\partners-recruiting\server\db\referralLookup.ts:28:8)
    at C:\Users\cs376\안티그래비티\코웨이\partners-recruiting\server\referralLookup.test.ts:174:28
...

 ✓ server/referralLookup.hardening.test.ts (5 tests) 7ms
 ✓ server/referralLookup.test.ts (9 tests) 11ms
 ✓ server/idempotency.test.ts (3 tests) 13ms
stderr | server/leadFlow.parity.test.ts
[rateLimit] Redis 미설정: 인메모리 레이트리밋을 사용합니다.

 ✓ server/leadFlow.parity.test.ts (2 tests) 13ms

 Test Files  6 passed (6)
      Tests  37 passed (37)
   Start at  17:55:32
   Duration  7.35s (transform 839ms, setup 106ms, collect 8.29s, tests 65ms, environment 2ms, prepare 2.58s)
```

---

## 4. 미처리 항목 (Open Items)
- 없음. PLAN.md의 A, B, C, D, E, F 모든 항목 100% 완료.

## 5. 범위 밖 발견 사항 (Out-of-scope Findings)
- PLAN.md의 `open`에 명시된 내용(첫 코드가 무효였을 때 이후 유효한 추천 링크가 무시되는 문제, 캠페인 랜딩의 ref와 first-touch 충돌, 승인 시 리드의 유입 referralCode를 발급 코드로 덮어쓰는 기존 동작, 라운드로빈 배정의 지점 무시)은 별도 배치 사항이므로 수정하지 않았습니다.
