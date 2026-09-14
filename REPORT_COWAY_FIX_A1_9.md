# COWAY-FIX-A1-9 보고서: 예약 인덱스 + 청크 정렬

## 1. 개요 및 의도 (Intent)
- **작업 목적**: 예약(appointments) 지점 스코프 쿼리의 청크가 `orderBy`·기간 필터 없이 `limit(200)`만 있어 200건 초과 지점에서 문서 ID 순 임의 절단 및 캘린더 누락이 발생하는 문제를 해결.
- **인덱스 추가**: 복합 인덱스 `appointments(agentId ASC, startAt ASC)`를 루트 `firestore.indexes.json`에 추가.
- **청크 쿼리 보완**: `customer-home/server/db/appointments.ts` 청크 쿼리에 `.where("startAt", ">=", from).where("startAt", "<=", to).orderBy("startAt", "asc").limit(500)` 적용 및 병합 뒤 `startAt` 정렬·limit 적용.
- **테스트 추가**: `customer-home/server/appointments.test.ts`에 31명(청크 2개) 병합 정렬 및 기간 밖 문서 제외 테스트 케이스 추가.
- **파일 소유권 (owns)**:
  - `firestore.indexes.json`
  - `customer-home/server/db/appointments.ts`
  - `customer-home/server/appointments.test.ts`
  - `REPORT_COWAY_FIX_A1_9.md`

---

## 2. 추가한 인덱스 JSON 원문 (firestore.indexes.json)

```json
    {
      "collectionGroup": "appointments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "agentId", "order": "ASCENDING" },
        { "fieldPath": "startAt", "order": "ASCENDING" }
      ]
    }
```

JSON 구문 검증:
```
$ node -e "JSON.parse(require('fs').readFileSync('firestore.indexes.json','utf8')); console.log('JSON valid')"
JSON valid
```

### 죽은 인덱스(Dead Index) 현황 기록
- **인덱스 사양**: `appointments(agentId ASC, status ASC, scheduledAt ASC)` (`firestore.indexes.json` 169~176행)
- **사용처 분석**: 서버 내 `appointments` 컬렉션에서는 `scheduledAt` 필드를 사용하지 않으며(실제 스키마는 `startAt`, `endAt`), 서버 코드 내 사용처 0건 확인.
- **조치 사항**: 계약 규칙에 따라 기존 인덱스는 임의 삭제하지 않고 원본 그대로 유지함 (인덱스 배포 및 정리는 클로드/사장님 승인 경로 진행).

---

## 3. 구현 내용 요약

### ① `customer-home/server/db/appointments.ts`
- `listAppointments` 함수에 `limit?: number` 파라미터 지원 추가 (기본값 500).
- `from`/`to` 기간 계산:
  - `from`: `params.start ?? new Date(startOfDayKst().getTime() - 30 * 86400000)` (기본 [오늘-30일] KST)
  - `to`: `params.end ?? new Date(startOfDayKst().getTime() + 91 * 86400000 - 1)` (기본 [오늘+90일] KST)
- 청크 쿼리 보완:
  ```ts
  firestore
    .collection("appointments")
    .where("agentId", "in", chunk)
    .where("startAt", ">=", from)
    .where("startAt", "<=", to)
    .orderBy("startAt", "asc")
    .limit(500)
    .get()
  ```
- 청크 병합 후 인메모리 정렬 및 필터링:
  - 중복 문서 제거 (`seen Set`)
  - 지점 소속 에이전트 귀속 검증 (`agentSet`) 및 기간 필터링 (`app.startAt >= from && app.startAt <= to`)
  - `startAt` 오름차순 정렬 (`items.sort((a, b) => a.startAt.getTime() - b.startAt.getTime())`)
  - `limit` 적용 (`params.branchId ? items.slice(0, limit) : (params.limit ? items.slice(0, params.limit) : items)`)
- **200줄 단일 책임 원칙 준수**: 총 194줄 유지 (200줄 이하 엄격 준수).

### ② `customer-home/server/appointments.test.ts`
- Firestore mock에 `orderBy: vi.fn().mockReturnThis()` 추가.
- `listUsers` 모킹 추가.
- 5번 테스트 추가:
  - 31명 에이전트(청크 2개: 30명, 1명)로 분할 쿼리 실행.
  - 청크 1과 청크 2의 결과를 교차 배치하여 `startAt` 오름차순 정렬 검증.
  - 범위 밖 문서(과거 1건, 미래 1건) 정상 필터링 제외 검증.
- **200줄 단일 책임 원칙 준수**: 총 194줄 유지 (200줄 이하 엄격 준수).

---

## 4. 테스트 및 하네스 실행 결과

### ① `appointments.test.ts` 실행 출력
```
$ npx vitest run server/appointments.test.ts

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/appointments.test.ts (5 tests) 21ms

 Test Files  1 passed (1)
      Tests  5 passed (5)
   Start at  14:52:23
   Duration  1.15s (transform 77ms, setup 16ms, collect 552ms, tests 21ms, environment 0ms, prepare 184ms)
```

### ② `npm run harness` 실행 출력 (35/35 전건 통과)
```
> rental-home-experience@1.0.0 harness
> node scripts/harness.mjs

============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ℹ️  줄었으면 baseline을 수동으로 낮추세요: client/src/components/home/1an/MobileProductModelSheet.tsx (153 -> 147), client/src/components/home/ConsultDialog.tsx (182 -> 165), server/db/catalog.ts (183 -> 181), server/db/catalogTypes.ts (205 -> 148), server/db/partnerAnalytics.ts (194 -> 191), server/seedProducts.ts (225 -> 32)
[check-admin-contrast] 스캔 완료: CSS 40개 파일, TSX 172개 파일
[check-admin-contrast] 총 위반 144건 (신규 0건, 베이스라인 65건, 이관 81건, 건너뜀 916건)
[check-locale-script] 8개 로케일 파일, 총 12224개 키 검사 완료 (위반 0건)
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
  ✅ PASS : 가짜 데이터 및 하드코딩 기본값 방지 검사 (check-fake-fallback)
  ✅ PASS : 월 렌탈료 null 가드 미흡 toLocaleString 호출 방지 검사 (check-null-money)
  ✅ PASS : 환경변수 문서 정합성 검사 (check-env-doc)
  ✅ PASS : Firestore 쓰기 경로 undefined 방지 검사 (check-firestore-undefined)
  ✅ PASS : 화면-API 등급 정합성 검사 (check-rbac-parity)
  ✅ PASS : 가격 계산 경로 하드코딩 금액 차단 (check-hardcoded-money)
  ✅ PASS : 쿼리-인덱스 정합 게이트 (check-index-parity)
  ✅ PASS : 관리자 색 대비 검사 (check-admin-contrast)
  ✅ PASS : 지점 격리 스코프 검증 (check-branch-scope)
  ✅ PASS : 테스트 Firestore 격리 검증 (check-test-isolation)
  ✅ PASS : 로케일 문자셋 검사 (check-locale-script)
  ✅ PASS : 폰트 자체 호스팅 및 무결성 검사 (check-fonts)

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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 63.72초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 5. 변경 파일 목록 및 `git diff --stat`

### owns 목록 대조
| 파일 | owns 포함 여부 | 비고 |
|---|:---:|---|
| `firestore.indexes.json` | O | 복합 인덱스 `appointments(agentId ASC, startAt ASC)` 추가 |
| `customer-home/server/db/appointments.ts` | O | 기간 필터 + `startAt` 정렬 + 청크 500 limit 적용 (194줄) |
| `customer-home/server/appointments.test.ts` | O | 청크 2개(31명) 병합 정렬 및 기간 밖 문서 제외 테스트 추가 (194줄) |
| `REPORT_COWAY_FIX_A1_9.md` | O | 본 보고서 작성 |

### `git diff --stat` (owned files)
```
 customer-home/server/appointments.test.ts |  22 +++++
 customer-home/server/db/appointments.ts   | 141 ++++++++++++++++++------------
 firestore.indexes.json                    |   8 ++
 3 files changed, 113 insertions(+), 58 deletions(-)
```

---

## 6. 결론
- PLAN.md에 정의된 COWAY-FIX-A1-9의 모든 요구사항(인덱스 정의, 청크 쿼리 정렬/기간 필터링/limit, 단위 테스트, 200줄 단일 책임 준수)을 완벽히 이행하였습니다.
- 하네스 35개 전 게이트가 100% PASS하였으며, 커밋/push/인덱스 배포/금고 접근 등 금지 규칙을 엄격히 준수하였습니다.
