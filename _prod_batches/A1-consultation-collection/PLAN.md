---
intent: 상담 데이터가 두 컬렉션으로 갈라져 있다 — 고객 신청·관리자 목록은 consultationRequests(정본)에 쓰고 읽는데, 전화번호 마스킹 해제·리드 락·활동 이력·자동 배정·수동 리드 생성·파트너 리드/추천/메시지/설문/분석 17곳은 consultations를 본다. 그래서 번호 해제와 락이 항상 실패하고 파트너 성과가 비어 있다. 컬렉션 이름을 상수 한 곳으로 모으고 전부 정본으로 통일한다
risk: high
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/collections.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/crm.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/crmActivities.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/crmDispatcher.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/partnerAnalytics.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/partnerLeads.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/partnerMessaging.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/partnerReferrals.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/db/partnerSurveys.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/adminOps.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/routers/consultationLocks.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/server/collections.test.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/migrate-consultations.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/harness/01-static-guard.mjs
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm test -- server/collections.test.ts && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - 기존 consultations 컬렉션에 실데이터가 있는지는 서비스계정이 살아 있는 환경에서 dry-run으로 확인해야 한다(로컬 .env의 서비스계정은 private key 파싱 실패 상태)
---

# A1 — 상담 컬렉션 일원화 (consultations → consultationRequests)

> 하네스는 마지막에 한 번만. `PROGRESS.md` 체크포인트. 커밋·push·세컨드브레인 쓰기 금지. **200줄 초과 금지**(래칫 baseline보다 늘면 FAIL).

## 사실(직접 확인함)
- 정본: `server/db/crm.ts:41,54,58,65,70` 등 9곳이 `consultationRequests`. 고객 신청(`routers/consultations.ts`)과 관리자 목록(`adminOps.consultationRequests`)이 여기.
- `consultations`를 쓰는 곳(17):
  - `server/db/crmActivities.ts:42,60`(+ `activities` 서브컬렉션 `:44,62`)
  - `server/db/crmDispatcher.ts:38`(자동 배정 `.set`)
  - `server/db/partnerAnalytics.ts:57,87`
  - `server/db/partnerLeads.ts:27,96,180`
  - `server/db/partnerMessaging.ts:83,134`
  - `server/db/partnerReferrals.ts:35,60,79,84`
  - `server/db/partnerSurveys.ts:41`
  - `server/routers/adminOps.ts:74`(**수동 리드 생성이 여기에 쓴다** — 두 번째 쓰기 경로) `+ :78` activities, `:105`(번호 마스킹 해제)
  - `server/routers/consultationLocks.ts:11,37,52`(락/해제/강제 해제)

## 할 일
1. **상수 파일** `server/db/collections.ts`: `export const CONSULTATIONS = "consultationRequests" as const;` `export const ACTIVITIES = "activities" as const;` `export const consultationDoc = (id: string) => firestore.collection(CONSULTATIONS).doc(id);` `export const activitiesOf = (id: string) => consultationDoc(id).collection(ACTIVITIES);`(`firestore`는 `../_core/firestore.js`에서 import, ESM `.js` 확장자).
2. **전수 교체**: 위 17곳과 `crm.ts`의 9곳 모두 리터럴 대신 상수/헬퍼 사용. 문서 필드·쿼리 조건은 바꾸지 않는다(이름만). `adminOps.ts:74` 수동 리드 생성도 정본에 쓰되, `createConsultationRequest`(crm.ts)가 요구하는 필수 필드(`status:"new"`, `leadStage`, `priority`, `slaDueAt`, `idempotencyKey`(수동 리드는 `manual-<uuid>`), `portalToken`은 없음)와 **같은 스키마**로 맞춘다(관리자 목록에서 고객 신청과 동일하게 보이도록). 다르게 저장되는 필드가 있으면 보고.
3. **재발 방지 게이트**: `scripts/harness/01-static-guard.mjs`에 검사 추가 — `server/**/*.ts`에서 `collection("consultations")` 또는 `collection('consultations')` 리터럴이 1건이라도 있으면 FAIL(이름 "상담 컬렉션 리터럴 금지"). `collections.ts` 자체는 예외.
4. **이관 스크립트** `scripts/migrate-consultations.mjs`: 기본 **dry-run**. `consultations` 전 문서를 읽어 `consultationRequests`에 같은 ID가 없으면 복사 대상으로 표시(있으면 skip). `activities` 서브컬렉션도 함께. `--apply`일 때만 배치 쓰기(500건 단위). 원본 삭제 금지. 결과를 `scripts/migrate-consultations.report.json`(대상 수·복사 수·skip 수·오류)에 기록. 서비스계정 파싱 실패 시 "자격증명 없음" 메시지와 exit 2. **이번 계약에서는 실행하지 않는다**(사장님이 살아 있는 서비스계정 환경에서 dry-run → apply).
5. **테스트** `server/collections.test.ts`: (a) `CONSULTATIONS === "consultationRequests"`; (b) `server/` 소스 파일을 읽어 `collection("consultations")` 리터럴이 0건(게이트와 같은 검사, vitest에서도).
6. verify 통과. 기존 테스트가 컬렉션 이름을 모킹하면 상수 기준으로 갱신.

## 하지 말 것
- 클라이언트 수정 금지. 필드 스키마 변경·프로시저 등급 변경(A2) 금지. 원본 컬렉션 삭제·rename 금지. 하네스 게이트를 약화하지 않는다.

## 보고
교체한 파일·줄 수 / 수동 리드 생성 스키마 정합 결과 / 게이트 추가 diff / 테스트·하네스 출력 / 이관 스크립트 사용법 3줄(dry-run → apply)
