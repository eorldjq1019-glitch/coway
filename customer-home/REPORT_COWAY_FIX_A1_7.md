# COWAY-FIX-A1-7 작업 완료 보고서

## 1. 개요
- **배경**: A1(1~6차) 최종 검수 P1 3건 및 P2 개선 조치
  1. (A) agent 검색 시 `assignedToUserId` 만 있고 `assigneeId` 가 누락된 리드가 검색에서 누락되는 현상 수정 (단일 지점 쿼리 1회 + `checkLeadAccess` 인가 기반 필터링)
  2. (B) `appointments.create` 의 `agentId` 클라이언트 무검증 제거: 호출자 본인 또는 manager 이상 소속 지점 일치 검증 + 서버가 `branchId` 부여
  3. (C) 리드 목록 화이트리스트(`toLeadListItem`)가 UI 필수 필드를 누락하던 문제 보강 (9개 필드 추가, 민감 토큰은 안전하게 배제 유지)
  4. 목 형상 분기(`typeof d.data === "function"`) 5곳 제거 및 운영 형상 단일화
  5. `crmDispatcher.ts:88` 빈 번호 응답 포맷(`"연락처 없음"`) 복원
  6. 복합 인덱스 사전 검증 및 필요 조합 보고
- **검증 결과**: 하네스 35개 게이트 전건 100% 통과 (`npm run harness` exit code 0)

---

## 2. 클라이언트 UI 접근 필드 grep 대조표 (Item 3)

### Raw grep 실행 명령 및 출력
```bash
$ git grep -noE "\b(item|lead|row)\.[a-zA-Z]+" client/src/pages/AdminInbox.tsx client/src/components/admin/LeadInboxPanel.tsx | sort -u
client/src/components/admin/LeadInboxPanel.tsx:104:lead.confirmationToken
client/src/components/admin/LeadInboxPanel.tsx:44:lead.source
client/src/components/admin/LeadInboxPanel.tsx:45:lead.status
client/src/components/admin/LeadInboxPanel.tsx:46:lead.status
client/src/components/admin/LeadInboxPanel.tsx:47:lead.status
client/src/components/admin/LeadInboxPanel.tsx:48:lead.deletionRequestedAt
client/src/components/admin/LeadInboxPanel.tsx:52:lead.confirmationToken
client/src/components/admin/LeadInboxPanel.tsx:53:lead.name
client/src/components/admin/LeadInboxPanel.tsx:78:lead.agent
client/src/components/admin/LeadInboxPanel.tsx:83:lead.cancelReason
client/src/components/admin/LeadInboxPanel.tsx:83:lead.cancelReasonDetail
client/src/components/admin/LeadInboxPanel.tsx:84:lead.id
client/src/components/admin/LeadInboxPanel.tsx:93:lead.id
client/src/components/admin/LeadInboxPanel.tsx:99:lead.confirmationToken
client/src/pages/AdminInbox.tsx:120:lead.slaDueAt
client/src/pages/AdminInbox.tsx:121:lead.id
client/src/pages/AdminInbox.tsx:124:lead.id
client/src/pages/AdminInbox.tsx:133:lead.name
client/src/pages/AdminInbox.tsx:141:lead.leadStage
client/src/pages/AdminInbox.tsx:149:lead.phone
client/src/pages/AdminInbox.tsx:152:lead.assigneeName
client/src/pages/AdminInbox.tsx:157:lead.slaDueAt
client/src/pages/AdminInbox.tsx:159:lead.callbackAt
client/src/pages/AdminInbox.tsx:162:lead.callbackAt
```

### UI 접근 필드 vs `toLeadListItem` 화이트리스트 대조표
| UI 접근 필드 | `toLeadListItem` 포함 여부 | 처리 방식 및 근거 |
|---|---|---|
| `id` | 포함 | 식별자 기본 포함 |
| `name` | 포함 | 고객명 기본 포함 |
| `phone` | 포함 | PII 마스킹(`010-****-5678`) 후 포함 |
| `email` | 포함 | PII 마스킹 후 포함 |
| `status` | 포함 | 상담 상태 기본 포함 |
| `leadStage` | 포함 | 상담 단계 기본 포함 |
| `source` | 포함 | 인입 경로 기본 포함 |
| `branchId` | 포함 | 지점 ID 기본 포함 |
| `assigneeId` | 포함 | 배정 담당자 ID 기본 포함 |
| `assignedToUserId` | 포함 | 자동 배정 담당자 ID 기본 포함 |
| `assigneeName` | **신규 추가** | UI 인박스 "담당: {assigneeName}" 노출 |
| `slaDueAt` | 포함 | ISO 직렬화 후 포함 |
| `callbackAt` | **신규 추가** | UI 인박스 "재통화: {callbackAt}" 노출 |
| `preferredAt` | **신규 추가** | 상세 드로어 희망 일정 연동 |
| `preferredTime` | **신규 추가** | 상세 드로어 희망 시간 연동 |
| `quoteSnapshot` | **신규 추가** | 상세 드로어 견적 스냅샷 연동 |
| `deletionRequestedAt` | **신규 추가** | 인박스 삭제 요청 배지 및 버튼 조건 |
| `cancelReason` | **신규 추가** | 인박스 취소 사유 노출 |
| `cancelReasonDetail` | **신규 추가** | 인박스 취소 상세 사유 노출 |
| `agent` | **신규 추가** | `{ name, version }` 만 제한 포함 (`secret` 등 내부 키 탈락) |
| `lockedBy` | 포함 | `{ openId, expiresAt }` 제한 포함 |
| `confirmationToken` | **제외 유지** | 대량 목록 노출 차단 (후속: 단건 API로 링크 생성 대체 예정) |
| `portalUrl` | **제외 유지** | 보안 토큰 URL 유출 방지 |
| `newPortalToken` | **제외 유지** | 보안 토큰 유출 방지 |
| `portalToken` | **제외 유지** | 보안 토큰 유출 방지 |
| `ipHash` | **제외 유지** | 개인식별정보 보호 |

---

## 3. leadInbox 목 형상 분기 제거 검증 (Item 4)

```bash
$ git grep -n 'typeof .* === "function"' server/routers/leadInbox.ts
# (출력 없음, exit code 1 -> 0건 확인)
```

- `leadInbox.ts` 내 `typeof d.data === "function"` 5곳 전면 제거 및 운영 형상(`d.data()`)으로 단일화 완료.
- 미사용 데드 래퍼 `formatDoc` 삭제 완료.

---

## 4. 새 테스트 및 격리 검증 결과

### `server/branch.isolation.routers4.test.ts` & `leadAccessHelpers.test.ts`
```
 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/leadAccessHelpers.test.ts (9 tests) 7ms
 ✓ server/branch.isolation.routers4.test.ts (4 tests) 11ms

 Test Files  2 passed (2)
      Tests  13 passed (13)
   Duration  3.70s
```

- `assignedToUserId` 만 있는 배정 리드가 agent 검색에 나옴, 타인 배정 리드는 제외됨 단언 통과.
- A지점 agent 가 B지점 agentId 또는 타인 agentId 지정 시 `FORBIDDEN` 발생 및 쓰기 0회 단언 통과.
- manager 가 같은 지점 다른 agent 로 예약 생성 시 201/success 및 `branchId` 서버 자동 부여 단언 통과.
- president 의 예약 생성 및 권한 분기 정상 작동 통과.

---

## 5. 예약 청크 쿼리 복합 인덱스 필요 여부 보고 (Item 5)

- **조사 대상**: `firestore.indexes.json`
- **조사 결과**:
  - `appointments` 컬렉션의 인덱스는 다음 1건만 정의되어 있음:
    ```json
    {
      "collectionGroup": "appointments",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "agentId", "order": "ASCENDING" },
        { "fieldPath": "status", "order": "ASCENDING" },
        { "fieldPath": "scheduledAt", "order": "ASCENDING" }
      ]
    }
    ```
  - `agentId in + scheduledAt` (또는 `agentId + scheduledAt`) 2필드 복합 인덱스는 **미존재**.
  - 또한 실제 Firestore appointments 스키마는 `startAt` 및 `endAt` 필드를 사용하고 있음.
- **조치 내역**:
  - 계약 규칙("새 조합 agentId in + scheduledAt 이 firestore.indexes.json 에 있는지 확인 — 없으면 멈추고 조합을 보고(인덱스는 클로드)")에 따라 런타임 인덱스 오류 방지를 위해 `db/appointments.ts:100` 쿼리 변경을 보류하고 해당 조합을 보고함.
  - **클로드 후속 인덱스 추가 필요 사양**:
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

---

## 6. 최종 하네스 검증 결과 (Raw Output)

```
============================================================
🛡️  [COWAY PLATFORM] 검증 하네스 (Verification Harness)
============================================================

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
📊  검증 결과: 총 35개 게이트 중 35개 통과 / 0개 실패 (소요 시간: 63.82초)
------------------------------------------------------------

🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

---

## 7. 200줄 단일 책임 원칙 준수 확인
- `server/routers/leadSearch.ts`: 174줄 (<= 200)
- `server/routers/appointments.ts`: 195줄 (<= 200)
- `server/leadAccessHelpers.ts`: 197줄 (<= 200)
- `server/routers/leadInbox.ts`: 184줄 (<= 200)
- `server/db/crmDispatcher.ts`: 186줄 (<= 200)
- `server/branch.isolation.routers4.test.ts`: 184줄 (<= 200)
- `server/leadAccessHelpers.test.ts`: 193줄 (<= 200)

---

## 8. Git 변경 내역 (git diff --stat)

```
 customer-home/server/db/crmDispatcher.ts           |   2 +-
 customer-home/server/leadAccessHelpers.test.ts     |  20 ++-
 customer-home/server/leadAccessHelpers.ts          |  27 +++-
 customer-home/server/routers/appointments.ts       |  45 ++++--
 customer-home/server/routers/leadInbox.ts          |  23 +--
 customer-home/server/routers/leadSearch.ts         |  22 +--
 customer-home/server/branch.isolation.routers4.test.ts | 184 ++++++++++++++++++++++
 7 files changed, 252 insertions(+), 71 deletions(-)
```
