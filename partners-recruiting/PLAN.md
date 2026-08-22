# Firestore 마이그레이션 — 파트너스 리크루팅 (MySQL/Drizzle → Firestore)

## 배경
customer-home과 동일한 이유(Vercel 서버리스 + MySQL 커넥션 풀 문제, Firestore 무료 티어,
Firebase Auth와 통합)로 이 앱도 Firestore로 옮긴다. customer-home 마이그레이션에서 검증된
설계를 그대로 재사용한다. 규모는 15개 테이블/약 46개 함수로 customer-home(30개 테이블)보다
작다.

## 핵심 설계 결정 (customer-home과 동일, 재확인만 할 것)
1. **ID 전략**: 숫자 autoincrement PK → Firestore 문서 ID(string)로 전환. 이 앱은 `id: number`가
   `consultationId`, `authorUserId`, `assignedToUserId`, `actorUserId` 등 여러 테이블에
   FK처럼 쓰이므로(예: `consultationNotes.consultationId`), 전부 일관되게 string으로 바꿀 것.
2. **날짜**: Firestore `Timestamp` 저장, 함수 입출력 경계에서 JS `Date`로 변환.
3. **JSON/텍스트 컬럼**: 그대로 필드 저장 (이 스키마는 JSON 컬럼이 거의 없고 text가 많음 —
   text는 그대로 string 필드로).
4. **유니크 필드**(`users.openId`, `consultations.completionToken`/`customerToken`,
   `referralCodes.code`, `siteSettings.settingKey`, `messageTemplates.templateKey`,
   `campaigns.slug`, `leadSurveys.accessToken`): 쓰기 전 쿼리로 존재 확인 (트랜잭션 불필요,
   customer-home과 동일한 판단).
5. **role 체계는 이 앱에서 바꾸지 말 것**: customer-home에는 새 승인 워크플로(pending/rejected/
   agent/manager/super_admin)를 만들었지만, 이 앱은 기존 `user/agent/manager/admin` 4단계
   드롭다운 방식(이미 `AdminSettings.tsx`에 구현됨, 사용자가 승인 워크플로 적용 범위를
   customer-home으로만 한정함)을 그대로 유지한다. `upsertUser`의 owner 자동 admin 로직만
   Firestore로 옮기면 됨 — 새 role 값 추가하지 말 것.
6. **복합 쿼리 인덱스**: `listOperationsLeads`(상태/우선순위/담당자 필터 + 정렬),
   `listConsultations` 등에서 Firestore가 인덱스 생성 링크를 에러로 던질 수 있음 — Phase 2
   검증 단계에서 실제 호출해보고 링크 수집.
7. **Storage 키 네이밍 규칙(사용자 요청 — 대분류 폴더 구조 명확히)**: 이 앱이 향후 이미지
   업로드 기능을 붙일 걸 대비해, `storagePut` 호출부는 전부 최상위 대분류 폴더로 구분되게
   경로를 짤 것: `partners-assets/{category}/{entityId}/{fileName}` 형태
   (예: `partners-assets/content/{contentItemId}/cover.jpg`,
   `partners-assets/campaign/{campaignId}/banner.jpg`). 현재 `imageGeneration.ts`가 쓰는
   `storagePut` 호출부가 있으면 이 규칙에 맞게 경로를 점검/정리할 것 (이번 마이그레이션
   스코프에서 실제 업로드 UI를 새로 만들진 않되, 경로 컨벤션만 정리).

## Firebase Admin 초기화 (Phase 0, customer-home과 동일 코드 재사용)
customer-home의 `server/_core/firestore.ts`를 그대로 복사해서 이 프로젝트의
`server/_core/firestore.ts`로 생성 (내용 동일, 프로젝트별로 각자의
`FIREBASE_SERVICE_ACCOUNT_JSON` 환경변수를 읽음 — 사용자가 이미 두 Vercel 프로젝트 모두에
Firebase 환경변수를 넣어뒀음, 이미 확인됨).
`server/_core/env.ts`에서 `databaseUrl` 검증을 `firebaseServiceAccountJson` 필수 검증으로 교체
(customer-home의 env.ts 최종 버전 참고).

## Phase 0 — 순차 (agy 1개)
1. `server/_core/firestore.ts` 생성
2. `server/_core/env.ts` 수정
3. `package.json`에 `firebase-admin` 추가, `npm install`
4. 아직 `drizzle-orm`/`mysql2`/`drizzle-kit`은 지우지 말 것 (Phase 1 동안 기존 코드 계속 동작해야 함)
5. 빌드가 기존 MySQL 경로 그대로 통과하는지만 확인

**Phase 0 완료 후에만 Phase 1(A~D) 병렬 시작.**

## Phase 1 — 병렬 4개 (서로 다른 신규 파일만 생성, 충돌 없음)

### A — `server/db/core.ts`
대상: `server/db.ts`의 모든 함수(`upsertUser`, `getUserByOpenId`, `getRoundRobinAssignee`,
`createConsultation`, `getConsultationCompletion`, `recordTrackingEvent`, `listConsultations`,
`updateConsultationStatus`, `listReferralCodes`, `createReferralCode`,
`setReferralCodeEnabled`, `getSetting`, `upsertSetting`, `getAnalytics`).
관련 테이블: `users`, `consultations`, `referralCodes`(컬렉션명 `referralCodes`),
`trackingEvents`, `siteSettings`. **주의**: `getRoundRobinAssignee`는 순수 함수(DB 접근 없음,
그대로 복사). `upsertUser`의 role 기본값은 customer-home과 다르게 그냥 `"user"`
(pending 개념 없음, 스키마 enum 그대로 `user/agent/manager/admin`), owner만
자동 `"admin"`으로.

### B — `server/db/content.ts`
대상: `server/analytics.ts`의 모든 함수(`listContent`, `upsertContent`, `listCampaigns`,
`getCampaign`, `upsertCampaign`, `listAppNotifications`, `createAppNotification`,
`markAppNotificationRead`, `getAdvancedAnalytics`).
관련 테이블: `contentItems`, `campaigns`, `appNotifications`. `getAdvancedAnalytics`는
`consultations`/`trackingEvents` 등을 집계하는 함수라 Group A의 컬렉션도 읽어야 함 —
`../_core/firestore.js`를 통해 직접 컬렉션 접근하면 되고 Group A 파일을 import할 필요는 없음
(순환 의존 방지, 그냥 같은 컬렉션 이름 문자열로 직접 접근).

### C — `server/db/operations.ts`
대상: `server/operations.ts`의 모든 함수(`listStaffUsers`, `listAllUsersForAdmin`,
`setUserRole`, `listOperationsLeads`, `getOperationsLead`, `updateOperationsLead`,
`addOperationsNote`, `getCustomerPortal`, `createLeadSurvey`, `getLeadSurvey`,
`submitLeadSurvey`, `toggleOnboardingTask`). 상수(`leadStatuses`, `leadPriorities`,
`resultTypes`, `onboardingTasks`, 타입들)도 그대로 옮길 것.
관련 테이블: `consultationNotes`, `consultationEvents`, `leadSurveys`,
`onboardingProgress` + `users`/`consultations` 컬렉션 읽기(Group A와 동일하게 직접 접근).

### D — `server/db/messaging.ts`
대상: `server/templates.ts`의 모든 함수(`ensureMessageTemplates`, `listMessageTemplates`,
`upsertMessageTemplate`, `renderMessageTemplate`, `getAutomationSchedule`,
`queueLeadAutomations`, `listMessageQueue`, `updateMessageJobStatus`) + `defaultTemplates` 상수.
관련 테이블: `messageTemplates`, `messageJobs`.
`renderMessageTemplate`/`getAutomationSchedule`는 순수 함수(DB 접근 없음, 그대로 복사).

각 그룹 완료 시 새 파일이 유효한 TypeScript인지만 확인 (아직 barrel에서 안 쓰이므로 전체
빌드는 이 시점에 안 통과해도 정상).

## Phase 2 — 순차 통합 (agy 1개, Phase 1 네 그룹 완료 후)
1. `server/db.ts`를 barrel로 교체: `export * from "./db/core"`, `"./db/content"`,
   `"./db/operations"`, `"./db/messaging"` (기존 `getDb()` 등 MySQL 전용 내부 함수 삭제)
2. `npx tsc --noEmit` → 에러 목록(대부분 id number→string) 확인하고 `server/routers.ts`,
   `client/src/**` 전부 고칠 것. tRPC 프로시저의 `z.number()` id 검증도 `z.string()`으로
3. `drizzle/` 폴더, `drizzle.config.ts` 삭제, `drizzle-orm`/`drizzle-kit`/`mysql2` 의존성 제거
4. Storage 관련 코드(`imageGeneration.ts` 등)의 `storagePut` 호출 경로가 위 6번 규칙
   (`partners-assets/{category}/{entityId}/{fileName}`)을 따르는지 점검, 아니면 정리
5. `npm run check`(tsc) / `npm run build` 0 에러 통과할 때까지 반복
6. 로컬에서 vitest가 있다면 실행해서 기존 테스트가 깨지지 않았는지 확인 (customer-home 때
   테스트 mocking이 실제 auth 미들웨어 경로와 안 맞아 거짓 실패했던 전례가 있으니, 실패하는
   테스트가 있으면 프로덕션 코드가 잘못됐는지 테스트 mocking이 잘못됐는지부터 구분할 것 —
   무작정 테스트를 스킵하거나 프로덕션 코드를 테스트에 맞춰 억지로 고치지 말 것)

## 최종 검증 체크리스트
- [x] `npx tsc --noEmit` 0 에러
- [x] `npm run build` 성공
- [x] `drizzle/`, `DATABASE_URL`, `drizzle-orm`/`drizzle-kit`/`mysql2` 참조가 코드베이스에
      더 이상 없는지 grep 확인
- [x] Storage 경로 컨벤션(`partners-assets/{category}/...`) 적용 확인
- [x] 기존 role 체계(user/agent/manager/admin)가 그대로 유지됐는지, customer-home 스타일
      승인 워크플로가 실수로 섞여 들어가지 않았는지 확인
- [x] Git 상태 확인 (푸시는 분업 규칙에 따라 대기)
