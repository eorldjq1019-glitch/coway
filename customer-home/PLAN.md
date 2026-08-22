# Firestore 마이그레이션 — 고객용 홈페이지 (MySQL/Drizzle → Firestore)

## 배경 및 결정 사항
- 현재 `server/db.ts`(539줄, export 함수 91개)가 Drizzle ORM + MySQL(`mysql2`)로 30개 테이블을
  다룬다. `DATABASE_URL`이 없으면 `server/_core/env.ts`가 프로덕션에서 fail-fast로 서버를
  죽여서 지금 배포된 사이트가 전부 502/500이 나는 상태다.
- Vercel 서버리스 함수는 요청마다 커넥션을 짧게 열고 닫는 패턴이라 MySQL과 궁합이 나쁘다
  (커넥션 풀 한도 문제). Firestore는 이 문제가 구조적으로 없고, 관리자 로그인에 이미 Firebase
  Auth를 쓰고 있어 인증+DB를 한 벤더로 합칠 수 있다. 무료 티어도 기한 없이 유지된다
  (1GiB, 하루 5만 읽기/2만 쓰기).
- 지금은 실사용 데이터가 거의 없는 시점이라 지금 옮기는 게 나중보다 훨씬 싸다 — 그래서 지금 한다.
- **알려진 트레이드오프**: CRM 칸반/추천/리포트처럼 SQL join·집계에 기대던 부분은 Firestore
  문서 모델로 다시 설계해야 한다. 이 플랜은 최대한 기존 함수 시그니처(이름/파라미터/반환 형태)를
  유지해서 호출부(`routers.ts` 등)를 최소로만 건드리도록 짰다.

## 핵심 설계 결정 (반드시 따를 것)
1. **ID 전략**: MySQL의 `autoincrement()` 숫자 PK는 Firestore에 없다. 모든 숫자 PK(`id: number`)는
   Firestore 문서 ID(`string`, auto-generated via `.doc().id` 또는 `.add()`)로 바꾼다.
   → 이건 함수 시그니처가 `number`에서 `string`으로 바뀌는 몇 안 되는 "허용된 변경"이다.
   나머지 파라미터/반환 필드 이름과 형태는 최대한 그대로 유지한다.
2. **날짜**: Firestore Admin SDK의 `Timestamp`로 저장하되, db.ts 함수의 입출력 경계에서는
   지금처럼 JS `Date` 객체로 변환해서 주고받는다 (`Timestamp.fromDate(date)` / `ts.toDate()`).
   호출부가 `Date`를 기대하는 기존 코드를 안 건드리기 위함.
3. **JSON 컬럼**(`planJson`, `checklistJson`, `conditionsJson` 등): 그대로 Firestore의 네이티브
   map 필드로 저장하면 된다. 별도 직렬화 불필요.
4. **mysqlEnum**: 그냥 문자열 유니온 타입으로 유지, Firestore는 값 제약이 없으니 TypeScript
   타입 레벨에서만 강제한다 (기존과 동일한 리터럴 유니온을 재사용).
5. **유니크 제약** (`users.openId`, `sharedRentalPlans.token`, `catalogTags.slug`,
   `organizationUnits.code`, `consultationRequests.portalToken`): Firestore는 유니크 제약을
   네이티브 지원 안 한다. 쓰기 전에 해당 필드로 쿼리해서 존재 여부 확인 후 insert하는 방식으로
   구현 (지금 트래픽 규모에선 race condition 위험이 무시할 만한 수준이라 트랜잭션까지는 불필요 —
   과설계 금지).
6. **컬렉션 구조**: 최상위 컬렉션으로 테이블당 1개씩 평평하게 둔다 (서브컬렉션 남용 금지).
   컬렉션 이름은 테이블명 그대로 camelCase 사용 (예: `consultationRequests`).
7. **복합 쿼리(정렬+필터)**: Firestore는 복합 인덱스가 없으면 쿼리가 에러를 던지고, 에러
   메시지에 인덱스 자동생성 링크가 포함된다. 코드로 막을 방법이 없으니 이건 정상 동작이다 —
   Phase 2 검증 단계에서 실제 함수를 호출해보고 나오는 인덱스 생성 링크를 모아서 사용자에게
   전달한다 (Firebase 콘솔에서 클릭 한 번이면 생성됨).

## Firebase Admin 초기화 (Phase 0에서 먼저 구축, 모든 Phase 1 작업의 전제조건)
새 파일 `server/_core/firestore.ts`:
```ts
import { initializeApp, cert, getApps, getApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("[CONFIG] FIREBASE_SERVICE_ACCOUNT_JSON is required.");
  return JSON.parse(raw);
}

const app = getApps().length ? getApp() : initializeApp({ credential: cert(loadServiceAccount()) });
export const firestore = getFirestore(app);
```
`server/_core/env.ts`에서 `databaseUrl` 관련 검증을 지우고 `FIREBASE_SERVICE_ACCOUNT_JSON`
필수 체크로 교체한다 (JWT_SECRET 가드는 그대로 유지).

## Phase 0 — 순차 작업 (agy 1개, 먼저 완료해야 Phase 1이 가능)
1. `server/_core/firestore.ts` 생성 (위 코드)
2. `server/_core/env.ts`: `databaseUrl` 필드/검증 제거, `firebaseServiceAccountJson` 필수 검증 추가
3. `package.json`: `firebase-admin` 의존성 추가. (`drizzle-orm`, `drizzle-kit`, `mysql2`는
   Phase 2 마지막에 제거 — Phase 1 작업 중엔 기존 `db.ts`가 계속 동작해야 하므로 지금 지우지 말 것)
4. `npm install` 재실행 후 빌드가 여전히 통과하는지만 확인 (아직 Firestore 코드가 없으니 기존
   MySQL 경로 그대로 통과해야 정상)

**Phase 0 완료 후에만 Phase 1(A/B/C/D)을 병렬로 시작할 것.**

## Phase 1 — 병렬 작업 4개 (agy 서브에이전트 4개, 서로 다른 신규 파일만 건드리므로 동시 진행 가능)
각 그룹은 `server/db.ts`에서 지정된 줄 범위의 함수들을 **정확히 같은 이름·파라미터·반환 형태**로
(ID만 number→string) `firestore` 클라이언트를 써서 새 파일에 재구현한다. 기존 `server/db.ts`는
이 단계에서 건드리지 않는다(그대로 둠, Phase 2에서 barrel로 교체).

### A — `server/db/catalog.ts` (제품 카탈로그, 씬, 미디어, 통계)
`server/db.ts`의 다음 함수들을 대상으로: `createMediaAsset`, `listMediaAssets`, `createMarkerClick`,
`upsertSceneProductOrders`, `getPublishedSceneProductOrders`, `listCatalogTags`, `createCatalogTag`,
`updateCatalogTag`, `getMarkerClickStats`, `getConversionFunnelStats`, `DbCatalogProduct` 타입,
`getPublishedProducts`, `listAllAdminProducts`, `upsertProductCatalogItem`, `deleteProductCatalogItem`.
관련 테이블: `mediaAssets`, `markerClickEvents`, `sceneProductOrders`, `catalogTags`, `products`,
`productRentalPlans`, `productPositions`.

### B — `server/db/crm.ts` (상담/리드/견적/설치진단/알림/개인정보요청)
대상 함수: `createConsultationRequest`, `getConsultationRequestByPortalToken`,
`touchConsultationPortal`, `listConsultationRequests`, `updateConsultationRequest`,
`updateConsultationLeadStage`, `createConsultationActivity`, `listConsultationActivities`,
`createCustomerNotificationJob`, `listCustomerNotificationJobs`, `updateCustomerNotificationJob`,
`createInstallationAssessment`, `listInstallationAssessments`, `updateInstallationAssessment`,
`createConsultationQuote`, `listConsultationQuotes`, `updateConsultationQuote`,
`createPrivacyRequest`, `listPrivacyRequests`, `updatePrivacyRequest`,
`listConsultationQualityReviews`, `createConsultationQualityReview`.
관련 테이블: `consultationRequests`, `consultationActivities`, `customerNotificationJobs`,
`installationAssessments`, `consultationQuotes`, `privacyRequests`, `consultationQualityReviews`.
**참고**: `listConsultationRequests`는 `leadStage` 필터 + `priority`/`createdAt` 정렬을 같이 쓰므로
Firestore 복합 인덱스가 필요할 가능성이 높다 — 위 "복합 쿼리" 규칙대로 처리.

### C — `server/db/admin.ts` (사용자, 감사로그, 게시 워크플로우, 시스템 설정)
대상 함수: `upsertUser`, `getUserByOpenId`, `createAuditLog`, `listAuditLogs`,
`createScheduledPublication`, `listScheduledPublications`, `getScheduledPublicationByTaskUid`,
`updateScheduledPublicationStatus`, `addScheduledPublicationRun`, `listScheduledPublicationRuns`,
`updateScheduledPublicationRun`, `createPublicationVersion`, `listPublicationVersions`,
`updatePublicationVersionStatus`, `createOperatorNotification`, `listOperatorNotifications`,
`markOperatorNotificationRead`, `createOperationNote`, `listOperationNotes`, `getSystemConfig`,
`setSystemConfig`, `listPublicSystemConfigs`, `listAllSystemConfigs`.
관련 테이블: `users`, `auditLogs`, `scheduledPublications`, `scheduledPublicationRuns`,
`publicationVersions`, `operatorNotifications`, `operationNotes`, `systemConfigurations`.
**참고**: `systemConfigurations`는 PK가 숫자가 아니라 `key: varchar` 문자열이다 — 이건 원래
Firestore 문서 ID로 쓰기 자연스러우니 ID 전략 예외로 그대로 문자열 키를 문서 ID로 사용.

### D — `server/db/business.ts` (공유 플랜, 프로모션, 조직/B2B, 운영 부가 기능)
대상 함수: `isSharePlanExpired`, `createSharedRentalPlan`, `getActiveSharedRentalPlan`,
`listPromotionRules`, `createPromotionRule`, `updatePromotionRule`,
`listProductCompatibilityRules`, `createProductCompatibilityRule`, `updateProductCompatibilityRule`,
`listConversionExperiments`, `createConversionExperiment`, `updateConversionExperiment`,
`listOrganizationUnits`, `createOrganizationUnit`, `listBusinessAccounts`, `createBusinessAccount`,
`listContractHandoffs`, `createContractHandoff`, `updateContractHandoff`,
`listIntegrationSyncJobs`, `createIntegrationSyncJob`, `updateIntegrationSyncJob`,
`listOperationalIncidents`, `createOperationalIncident`, `updateOperationalIncident`,
`listRecoveryDrills`, `createRecoveryDrill`, `updateRecoveryDrill`.
관련 테이블: `sharedRentalPlans`, `promotionRules`, `productCompatibilityRules`,
`conversionExperiments`, `organizationUnits`, `businessAccounts`, `contractHandoffs`,
`integrationSyncJobs`, `operationalIncidents`, `recoveryDrills`.
**참고**: `sharedRentalPlans.token`은 짧은 opaque 토큰이라 문서 ID로 그대로 써도 되지만, 기존처럼
별도 랜덤 토큰 생성 + `token` 필드로 저장하는 방식을 유지해도 무방 (호출부가 token 문자열만
알면 되므로 내부 구현 자유).

각 그룹 작업 완료 시 자체적으로 `npx tsc --noEmit -- 새 파일만` 문법 체크는 어렵더라도, 최소
새 파일이 파싱 가능한 유효 TypeScript인지, import 경로가 맞는지 확인할 것. 이 시점엔 아직
`db.ts`에서 새 파일을 안 쓰므로 전체 빌드는 통과 안 해도 정상(다음 Phase에서 연결).

## Phase 2 — 순차 통합 (agy 1개, Phase 1 네 그룹 전부 완료 후 시작)
1. `server/db.ts`를 barrel 파일로 교체: `export * from "./db/catalog"`,
   `export * from "./db/crm"`, `export * from "./db/admin"`, `export * from "./db/business"`
   형태로 4개 파일의 함수를 그대로 재노출. (기존 `getDb()` 같은 MySQL 전용 내부 함수는 삭제)
2. `npx tsc --noEmit` 실행 → 여기서 나오는 타입 에러가 진짜 작업 목록이다. 대부분
   "숫자로 기대한 id에 문자열이 들어옴" 종류일 것. 에러 나는 곳(`server/routers.ts`,
   `server/seedProducts.ts`, `server/sharePreview.ts`, `server/_core/oauth.ts`,
   `server/_core/sdk.ts`, 그리고 `client/src/**`의 관련 타입)을 전부 `string` 기준으로
   맞춰서 고친다. tRPC 프로시저의 `z.number()` id 입력 검증도 `z.string()`으로 변경.
3. `server/seedProducts.ts`: `db.insert(...)` 같은 Drizzle 직접 호출이 있다면 barrel의
   `upsertProductCatalogItem` 등 새 함수 호출로 교체.
4. `drizzle/` 폴더(schema.ts, relations.ts, migrations/, meta/) 전체 삭제.
   `drizzle.config.ts`, `drizzle-kit`/`drizzle-orm`/`mysql2` 의존성 제거.
5. `.env.example`: `DATABASE_URL` 줄 제거.
6. `npm run check`(tsc) / `npm run build` 둘 다 0 에러로 통과할 때까지 반복.
7. 로컬에서 실제 Firestore 프로젝트(coway-8b64e, 또는 사용자가 확인해준 실제 프로젝트)에
   `FIREBASE_SERVICE_ACCOUNT_JSON`을 로컬 `.env`에 임시로 넣고, 핵심 함수 몇 개
   (`getPublishedProducts`, `createConsultationRequest`, `listConsultationRequests`)를
   직접 호출해보는 스모크 테스트 스크립트를 하나 작성해 실행. Firestore가 "인덱스 필요"
   에러를 던지면 그 콘솔 링크들을 전부 수집해서 최종 보고에 포함.
8. 이 로컬 테스트용 `.env`와 스모크 테스트 스크립트는 커밋하지 말 것 (또는 `.env`는
   `.gitignore`로 이미 막혀있는지 재확인).

## 최종 검증 체크리스트 (Phase 2 담당 agy가 보고할 것)
- [ ] `npx tsc --noEmit` 0 에러
- [ ] `npm run build` 성공
- [ ] Firestore 스모크 테스트 통과 (또는 필요한 인덱스 링크 목록 제출)
- [ ] `drizzle/`, `DATABASE_URL`, `drizzle-orm`/`drizzle-kit`/`mysql2` 참조가 코드베이스에
      더 이상 없는지 grep으로 확인
- [ ] Git 상태 확인 후 커밋 (푸시는 하지 말 것 — Claude가 직접 검토 후 푸시함)
