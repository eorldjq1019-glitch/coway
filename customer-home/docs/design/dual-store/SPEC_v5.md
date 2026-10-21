> 판정 기준(사장님 10-21): "한쪽만 주로 쓰는 게 아니라 언제든 갈아탈 수 있게 호환해 놓자." Firebase(Blaze) 지금 주, Supabase 상시 동일 사본, 스위치로 언제든 주 교체, Firebase 장애 시 손님 데이터 0 손실·사이트 계속, 로그인은 Firebase.

# 코웨이 저장소 설계 4판 — 양쪽 호환(언제든 주 교체) SPEC_v4 · 2026-10-21

> C4 Level 2 (Container) — 고객 앱·파트너스 앱 / Firestore(주) / Supabase(사본·접수함) / Redis / Cloud Functions(복제)
> 1판 `SPEC.md`(코덱스 반려: 치명 4·높음 7·중간 1), 2판 `SPEC_v2.md`(재검수 반려: 치명 2·높음 2 미해결), 3판 `SPEC_v3.md`(재검수 반려: 2판 4건 중 2건 해결, 치명 1·높음 2 지적)는 그대로 둔다. 이 판이 대체한다. 지적 대조는 §16(13~16행 = 3판 수정, 17~19행 = 4판 수정).
> 4판 변경 3건: ① 사장님 콘솔 계정을 평소 쓰기 허용에서 제외 + 비상 권한(break-glass) 절차(§2-2·§2-3) ② 모든 요청 공통 쓰기(context·미들웨어) 열거(§7-1, 표 51~55행) ③ 운영 프로젝트 ID 를 `coway-2026` 상수로 고정(§0·§2-2).
> 사장님 결정(10-21): ① 범위 = **지금 끝까지 한 번에**(손님 데이터 0 손실 + Supabase 주 모드 전체 + 역복제 + 전환·되돌리기 리허설) ② **Cloud Functions 사용 승인** ③ (10-21 저녁) §15 ①②④⑤⑥ 권장안대로 확정, Supabase Pro 전환은 DS39 직전 재확인(개발은 무료).
> 4판(`docs/design/supabase-unify/SPEC.md`, 10-18)의 SU0~SU3 은 완료·재사용. SU4~SU32 내용은 §13 DS 단계로 재배치.
> **(미확인)** = 확인 안 함, 추측 금지. 완료 판정은 하네스(`npm run harness`, 파트너스 `check·test·build`)와 에뮬레이터 레인(§12)만 인정. 운영 IAM 점검(§2-2)은 하네스 밖 운영 점검이다.

## 0. 확인된 사실 (main ed9181b 기준, 3판 추가분은 73d8c98)
- 세컨드잡 지원서: `partners-recruiting/server/routers.ts:80-93` → `server/db/core.ts:95`. 저장 전 출근·직원 목록·count() 를 Firestore 에서 읽는다(core.ts:109·112·114). 장애 대비 없음.
- 고객 후기: `server/db/storeReviewSubmit.ts:98·130` Firestore 단독. 장애 대비 없음.
- 비상 경로는 고객 상담 신청 하나뿐(`server/routers/consultations.ts:181` withDegradedIntake). 두 저장소 동시 쓰기(`degradedLeads.ts:89`·`:94`). 장애 판정은 오류 코드 목록(`firestoreBreaker.ts:31-36`).
- 재생: 대기 건 표 전체 읽기(`failoverReplay.ts:40`), lease 소유자·세대 없음(`failoverReplayState.ts:85·108`), 60초 race 가 작업 취소 안 함(`failoverReplay.ts:165`).
- 추천 코드 조회 장애 = fail-open, 코드 null(`partners-recruiting/server/db/referralLookup.ts:58-61`).
- **공개 프로시저 게이트 구멍**: `consultationPortal.ts:19` `portalCustomerProcedure = publicProcedure` 별칭 → requestCancel·requestDeletion 이 `scripts/harness/public-procedures.json` 에 없다(`scan-public-procedures.mjs:42` 가 글자만 봄). 목록에 죽은 항목 2개(adminOps.createPrivacyRequest·misc.markerClick).
- **교차 import**: `partners-recruiting/server/db/core.ts:7` 이 `customer-home/shared/consultationCore.js` 를 직접 import → DS30 에서 복사본 + 해시 동일 검사로.
- 다문서 트랜잭션: `adminQuotes.ts:111-135`(3문서), 감사로그는 밖(:138). 500건 일괄 삭제 `auditLogArchive.ts:154-156`.
- 트랜잭션 88곳(`server/repo/tx-ledger.json`). Firestore 호출 런타임 파일: 고객 185·파트너스 14.
- 컬렉션 매니페스트 `scripts/db/collections.expected.json` = 113(정석 62/단순 51). 숫자는 이 파일만 인용.
- 메타 시각 의존: `linkRevokeRunner.ts:107`·`syncFailures.ts:113·139`.
- 인증 비밀: MFA 는 users 문서 안 `mfa` 필드(`userMfa.ts:56-64·97-116`), 세션 `users/{uid}/sessions`(`sessions.ts:14-28`). 계좌 암호문(`partnerBankAccounts.ts:36-50`).
- 처리방침 Supabase 위탁 = "상담 데이터 이중 보관·분석 / 성명, 연락처, 상담 정보"(`legalDefaults.privacy.ts:35`) — 전체 사본이면 범위 불일치.
- 함수 시한 `vercel.json` maxDuration 30·icn1, 요청 시한 20초(`server/_core/db/deadline.ts:8`). 크론은 GitHub Actions cron.yml.
- (3판) **쓰기 있는 공개 query**: `consultationPortal.ts:22-33` get 이 `touchConsultationPortal`(`crm.ts:84-85` update)·`recordPortalEvent`(`portalEvents.ts:56` create, 흡수) 를 await. `intake.ts:23-31` getPacket 이 패킷 없으면 `buildOrUpdateIntakePacket`(`intakePackets.ts:102` runTransaction). `rateGuard.ts:36·66` 은 Firestore `rate_guard` 트랜잭션 → 에이전트 GET 3곳이 쓴다. `monitoring.ts:73·80` captureServerError 는 Firestore 쓰기를 try/catch 로 흡수하지만 시한이 없다.
- (3판) PG 트랜잭션: `withTx.ts:13-16` 격리 옵션 `read committed | serializable`, 기본 `BEGIN;`(:78-88) = READ COMMITTED. serializable 사용처 0(grep).
- (4판) 운영 Firestore 프로젝트 ID: **확인됨: `coway-2026`(메모리·`.firebaserc` 아님 — 운영 콘솔 기준).** 저장소에 `.firebaserc` 는 없다. 3판의 `$FS_PROJECT` 변수는 폐기하고 상수 `DS_PROD_PROJECT_ID = "coway-2026"` 로 고정한다(§2-2). 두 앱이 같은 서비스 계정을 쓰는지 (미확인) → iam-audit 첫 실행이 기록.
- (4판) **모든 요청 공통 쓰기**(직접 읽어 확인): `server/_core/context.ts:19` createContext 가 `sdk.authenticateRequest` 를 호출 → `sdk.ts:158` `touchSessionDoc`(`db/sessions.ts:31-37` `users/{uid}/sessions/{sid}` set merge, await 안 함·`.catch` 만·시한 없음), `sdk.ts:161` `touchLastSignedIn`(`sdkLastSeen.ts:23-33` → `upsertUser`, 10분 간격, **await** — 예외가 context 의 catch 로 흡수돼 `user=null`), `sdk.ts:140` 사용자 미존재 시 `upsertUser`(실패는 ForbiddenError). tRPC `requireFirebaseUser`(`trpc.ts:37`)·`misc.me` 가 `resolveFirebaseUser` → `firebaseAuth.ts:59·80·99` `upsertUser`·`:76·96` `createAuditLog`(첫 로그인 생성·owner 자동 승격). `app.ts:188-190` tRPC `onError`·`errorHandler.ts:5` `jsonErrorHandler` 가 `captureServerError`(Firestore 쓰기, 시한 없음). express 앞단 `x-request-id`·`express.json`·`maintenanceGate`(`maintenanceGate.ts:59`) 는 쓰기 호출 0건(grep 확인). 이 쓰기들은 3판 스캐너(핸들러 본문 2단계)가 보지 못했다.

## 1. 결정 요약
| # | 질문 | 결정 | 버린 안 |
|---|---|---|---|
| 1 | 누가 주인가 | 두 저장소 안의 **제어 레코드**(§2) | 환경변수+재배포(두 주인 — 코덱스 치명2) |
| 2 | 주가 아닌 쪽 쓰기 | 모든 쓰기가 주 트랜잭션 안에서 제어 레코드 검사(펜스), 아니면 원자 거부. **펜스 밖 주체는 IAM 으로 막고, 사람 계정은 평소 읽기 전용 + 시한부 break-glass**(§2-2·§2-3) | 앱 캐시 판단만 · 코드 게이트만(2판 반려) |
| 3 | 복제 | 정방향 = Functions Firestore 트리거, 역방향 = PG 트리거 → outbox(신호만) → 드레이너. 둘 다 **상태 재조회** 후 버전 비교. 역방향 버전 = 행 안의 `row_version` | 이벤트 내용 그대로·양쪽 동기 쓰기 · `nextval` 버전(2판 반려) |
| 4 | Supabase 주 모드 | 도메인 repo 마다 fs·pg 구현 + 양방향 매퍼, 호출부는 repo 만(SU7~24 포함) | 호환 어댑터 하나(3판 반려) |
| 5 | 장애 중 손님 쓰기 | 공개 프로시저 **전부(.query 포함)** + 공개 express 라우트(GET 포함) + **모든 요청 공통 쓰기(context·미들웨어)** 의 쓰기를 2단계 호출 추적으로 기계 열거 → '접수함'·'읽기 전용(안내)'·'읽기 계속 + 쓰기 분리'·'생략'(§7) | 상담 신청만(1판) · `.mutation` 만(2판 반려) |
| 6 | 장애 중 주 교체 | **안 함.** 주 장애 = 접수함 + 사본 읽기, 교체는 양쪽 건강할 때 계획 전환만 | 강제 승격 |
| 7 | 로그인 | Firebase Auth + 인증 비밀(authSecrets·sessions) Firestore 고정·복제 제외 | 인증 비밀 복제 |
| 8 | 첫 전환 | READY 와 리허설 허가 분리: `--rehearsal <승인 토큰>` 이 왕복 1회만 허용, 증거 2개 뒤 READY=true(§2-1) | READY 먼저(순환 — 2판 반려) |

## 2. 제어 레코드·펜스 (스위치)
- 레코드: PG `fs.meta` key `control`(`meta.sql:8` epoch 줄 확장), Firestore `_ds/control`. 값 `{n, primary, open, frozenAtUs, protocol, rehearsal, switching}`. `switching` = switch.mjs 가 사전검사 맨 앞에서 쓰고 종료 때 지우는 표식(§2-3 break-glass 거부용). `rehearsal = null | {token, roundTripId, startedAtUs, deadlineUs, phase: "to_s"|"on_s"|"back_f"}`.
- 쓰기 허용 = 그 저장소 레코드가 `primary == 자기 && open && protocol == DS_PROTOCOL`, **같은 트랜잭션 안** 검사.
  - PG: `assertWritable`(`epoch.ts:24`) `FOR SHARE` 확장 — 레코드 `UPDATE` 가 진행 중 쓰기를 기다려 전역 배리어.
  - Firestore: `fsGuardedTx`·`fsGuardedBatch` 가 `tx.get(_ds/control)` 후 쓴다(직렬화 가능 → 옛 open 을 읽은 트랜잭션은 변경 뒤 커밋 불가). 일괄 쓰기도 트랜잭션으로(읽기 1 + 쓰기 ≤500, 상한 현황 (미확인) → DS4 실측).
- `MIGRATION_EPOCH` 비교 → `DS_PROTOCOL` 비교. 구버전 빌드는 protocol 달라 원자 차단.
- 앱은 n 큰 쪽 레코드 5초 캐시, 거부되면 재조회 후 1회 재시도(정확성은 펜스).
- **기동 거부**: 상수 `SUPABASE_PRIMARY_READY=false`(DS40 리허설 증거 2개가 생긴 뒤의 커밋에서만 true, §2-1). 레코드 primary=supabase 이고 READY=false 이면 **리허설 창 안**(`rehearsal != null && now < deadlineUs`)일 때만 S 쓰기 허용, 창 밖이면 health 503 `DS_NOT_READY` + S 쓰기 거부(펜스가 같은 트랜잭션에서 deadlineUs 검사). 전환 도구는 READY=false 일 때 `--rehearsal` 경로(§2-1) 외에는 supabase 로 안 바꾼다. `DATA_PRIMARY` 환경변수는 health 대조·경고용.
- 펜스 밖: 복제기(전용 역할·전용 서비스 계정, 상대가 주일 때만 씀)와 접수함 행. **그 밖의 쓰기 주체는 §2-2 IAM 으로 0 이 되게 한다.** 사장님 콘솔 계정도 평소에는 포함하지 않는다(§2-3 시한부 break-glass 만 예외).
- health(두 앱): primary·n·open·protocol·release·rehearsal·복제 지연·접수함 대기 수.

### 2-1. 리허설 전용 경로 (READY 순환 해소)
- 명령: `node scripts/ds/switch.mjs --rehearsal <토큰>`. 토큰 = `REH-<YYYYMMDDTHHmm>KST`(사장님이 승인한 리허설 시각, §15 남은 결정). 도구는 now 가 그 시각 ±30분 안일 때만 받는다.
- 1회성: 토큰은 두 저장소 레코드의 `rehearsalUsed[]` 에 기록되고 재사용이면 거부. 토큰 1개 = **왕복(F→S→F) 1회**만. 리허설 중 S→F 외 다른 전환 거부.
- 선행 증거(없으면 거부): ① 배포된 release 커밋의 `evidence/lane-<커밋>.json`(ds.switch.*·ds.boot.* 전부 PASS) ② DS39 3일 관찰 A등급 0 ③ `evidence/iam-<날짜>.json` 24시간 이내·위반 0(§2-2) ④ §3-1 사전검사 전부(활성 break-glass 0 포함).
- S 체류 상한 `REHEARSAL_MAX_STAY = 15분`: F→S 커밋 때 `deadlineUs = T_s + 15분` 을 S·F 레코드에 같이 쓴다. 펜스가 deadline 을 같은 트랜잭션에서 검사 → 넘으면 S 쓰기 거부(관리자 503, 손님은 접수함 = Firestore `dsInbox`).
- 되돌리기 자동 예약: ① switch.mjs 가 같은 프로세스에서 S 검증(시험 쓰기 재조회·역복제 지연 p99 < 5초·violations 0·health 정상)을 마치고 곧바로 S→F 실행 ② 프로세스가 죽어도 되도록 F→S 직전에 일회성 작업 `ds-rehearsal-revert`(GitHub Actions `workflow_dispatch` + 지연 실행, 또는 Cloud Scheduler 1회)를 deadline 시각으로 예약하고, 예약 성공 확인 전에는 F→S 를 시작하지 않는다.
- 실패 시 즉시 F 복귀: S 검증 하나라도 실패 → 기다리지 않고 S→F(§3 같은 절차, 방향 반대). S→F 의 검증④가 실패하면 두 레코드 모두 `open=false` 유지(쓰기 0 = RPO 0, 손님 접수함 계속) + 알림 + 사장님 수동 판정.
- READY 확정: `evidence/switch-<n>.json`(F→S)·`switch-<n+1>.json`(S→F) 두 개가 같은 토큰·전 항목 0 이면 `evidence/readiness.json`(두 증거 sha256 포함) 생성 → 그 커밋에서만 `SUPABASE_PRIMARY_READY=true`. 게이트 `ds-readiness`: READY=true 인데 readiness.json 없음·해시 불일치·증거에 0 아닌 값 → FAIL.

### 2-2. 펜스 밖 쓰기 차단 — IAM 계약
- **프로젝트 ID 고정(4판)**: 상수 `DS_PROD_PROJECT_ID = "coway-2026"`(공용 모듈 `scripts/ds/lib/project.mjs`). `iam-audit`·`switch`·`census`·`breakglass` 전부 이 상수만 쓰고 환경변수·인자로 프로젝트를 받지 않는다(`--project` 옵션 없음). 입력(env·gcloud 활성 프로젝트·서비스 계정 키의 `project_id`)이 `coway-2026` 이 아니면 즉시 거부(exit 2). 증거 JSON 마다 `projectId` 를 기록하고, §3-1 사전검사가 증거의 `projectId === "coway-2026"` 일치를 확인한다(staging 점검 결과를 운영 증거로 쓰는 것 방지). 게이트 `ds-project-pinned`: `scripts/ds/**` 에 `coway-2026` 외 프로젝트 ID 리터럴·`FS_PROJECT` 참조가 있으면 FAIL.
- 원칙: 운영 Firestore 데이터 쓰기 권한(`datastore.entities.create|update|delete`) **상시** 보유 주체 = **앱 서비스 계정 1개**(두 앱 공용, 펜스 코드 경유) + **복제 Functions 런타임 서비스 계정 1개**(전용 생성), **이 2개뿐**이다. 나머지(기본 Compute·App Engine·firebase-adminsdk 기본 계정, 옛 키, 다른 사람·서비스) 는 읽기 전용(`roles/datastore.viewer`) 이하로 축소.
- **사장님 콘솔 계정(4판)**: 평소 허용 목록에서 **뺀다.** 평소 역할 = `roles/datastore.viewer`(읽기 전용) + 프로젝트 관리용 사용자 정의 역할 `dsOps`(데이터 쓰기 권한 없음: IAM 정책 변경·Functions·로그 열람). 비상 수동 수정은 §2-3 break-glass 로만 한다. owner 역할은 데이터 쓰기를 포함하므로 평소 사장님 계정에 두지 않는다(구성 방식 → §15 남은 결정 2).
  - 제약(숨기지 않는다): IAM 정책 변경 권한 보유자는 원리상 도구를 우회해 스스로 영구 바인딩을 만들 수 있다. 이 우회는 막지 못하고 **탐지**한다 — iam-audit 가 `ds_breakglass` 원장에 없는 바인딩·만료 조건 없는 바인딩을 위반으로 잡고, Cloud Audit Logs(Admin Activity)의 `SetIamPolicy` 를 원장과 대조한다.
  - 전환 중·S 주일 때의 콘솔 쓰기는 권한 자체가 없어 원자적으로 거부된다. 만일을 위한 사후 안전망은 그대로 둔다: 동결 위반 검사(§3-4②)·전환 직후 재검사(§3-5')·되울림 비교(§4).
- 전수 열거 명령(읽기 전용, 프로젝트는 항상 `coway-2026`):
  - `gcloud projects get-iam-policy coway-2026 --format=json`
  - `gcloud projects get-ancestors-iam-policy coway-2026 --format=json`(조직·폴더 상속분)
  - 바인딩의 역할마다 `gcloud iam roles describe <역할> --format="value(includedPermissions)"`(사용자 정의 역할은 `--project coway-2026`) → 위 3개 권한 중 하나라도 있으면 '쓰기 주체'.
  - `gcloud iam service-accounts list --project coway-2026` + 계정마다 `gcloud iam service-accounts keys list --iam-account <계정> --managed-by=user`(살아 있는 사용자 관리 키).
  - Firestore 보안 규칙: 저장소 `firestore.rules` 전면 거부 확인 + 배포된 규칙 조회 명령 (미확인) → DS36 확정.
- Supabase 같은 원칙: 관리 스키마(ds·도메인)에 INSERT/UPDATE/DELETE/TRUNCATE 권한 = `ds_app`·`ds_replicator` 만, `ds_audit_ro` 는 SELECT 만, 그 밖 0. 점검 쿼리: `information_schema.role_table_grants` 에서 위 권한·관리 스키마·`grantee not in ('ds_app','ds_replicator')` 행 0 + `pg_roles where rolsuper or rolbypassrls` 목록을 허용 목록(플랫폼 소유 역할 = 긴급 수동 쓰기, 대시보드 SQL 편집기 포함)과 대조. 앱이 `service_role` 키를 쓰는 곳(`server/_core/supabase.ts`·`env.ts` 에 참조 있음) 제거·교체는 DS5, 사용처 0 은 하네스 게이트.
- 스크립트: `scripts/ds/iam-audit.mjs`(**읽기 전용**, 하네스 밖 운영 점검). 위 명령·쿼리를 돌려 `evidence/iam-<YYYYMMDD>.json`(주체·역할·쓰기 권한 여부·허용 목록 대조) 저장(`projectId` 포함), 허용 목록 밖 쓰기 주체가 있으면 exit 1 + 축소용 `gcloud projects remove-iam-policy-binding coway-2026 …` 명령안 출력(적용 안 함). **허용 주체 = 앱 서비스 계정 · 복제 서비스 계정 2개 + (유효한 break-glass 시한 안의 사장님 계정)** 뿐이다. 사장님 계정의 쓰기 권한 바인딩은 (a) 조건식 `request.time < <만료>` 가 있고 (b) `ds_breakglass` 원장의 열린 grant 와 만료 시각이 일치하고 (c) now < 만료 일 때만 허용, 그 외는 위반. 만료된 조건부 바인딩 잔재는 실효 권한은 없지만 '정리 필요' 경고 + `breakglass.mjs revoke` 안내. 적용은 사장님 계정으로, §15 'IAM 축소 적용 시각'에.
- 판정 함수는 순수 함수로 떼어 하네스 단위 시험(`ds.iam.auditDetectsStrayWriter`: 가짜 정책 JSON 에 editor·datastore.user·사용자 정의 역할 바인딩, **상시 쓰기 권한이 있는 사장님 계정**을 심으면 FAIL, 허용 2주체만이면 PASS · `ds.iam.projectIdMismatchRefused`: `coway-2026-staging` 등 다른 ID 입력은 exit 2·증거 미생성).
- 선행조건: DS39 배포 전 iam-audit 0 + 축소 적용 완료, switch.mjs 사전검사(§3-1)도 24시간 이내 iam-audit 0 이고 증거 `projectId` 가 `coway-2026`.

### 2-3. 비상 권한(break-glass) — 시한부 콘솔 쓰기
- 목적: '펜스 밖 쓰기 0' 을 상시 권한 없이 지키면서, 정말 필요한 수동 수정 길은 남긴다. 사장님 계정에 Firestore 쓰기 역할을 **시한부 IAM 조건**으로 잠깐 부여한다.
- 명령(사장님 PC·사장님 gcloud 계정): `node scripts/ds/breakglass.mjs grant --minutes 30 --reason "<사유>"`. 기본 30분, 상한 60분, `--reason` 필수(빈 값 거부). 프로젝트는 상수 `coway-2026`(§2-2).
- grant 순서(기록 먼저, 권한 나중): ① 거부 조건 검사 → ② `ds_breakglass`(PG, 1차 원장) 행 + Firestore `auditLogs`(WORM)에 grant 기록(어느 하나라도 쓰기 실패면 grant 중단) → ③ `gcloud projects add-iam-policy-binding coway-2026 --member=user:<사장님> --role=roles/datastore.user --condition="expression=request.time < timestamp('<만료>'),title=ds-breakglass-<id>"` → ④ 제어 레코드 재확인(그 사이 `switching`·동결이 시작됐으면 즉시 회수).
- **거부 조건(제어 레코드 확인)**: Firestore 가 주(`primary == firestore`)이고 `open == true` 이며 `switching` 이 비어 있고 `rehearsal == null` 일 때만 grant. 즉 **S(Supabase) 가 주일 때, 전환 동결 중(`open=false`), 전환 진행 중(`switching`), 리허설 창 안에서는 grant 를 거부**한다. 두 저장소 레코드가 서로 다르거나 읽을 수 없으면 거부(보수적). 이유: 그 상태의 Firestore 직접 쓰기는 펜스가 막지 못해 전환 검증을 깨뜨리거나 S 주 상태에서 되울림 위반이 된다.
- **전환과의 경주 제거**: switch.mjs 는 사전검사 맨 앞에서 두 레코드에 `switching=true` 를 쓰고, 그 뒤에 활성 grant(원장 + IAM 정책 양쪽) 0 을 확인한다(있으면 전환 거부·`revoke` 안내). grant 쪽 ④ 재확인과 이 순서가 맞물려 동시에 시작해도 한 쪽은 반드시 상대를 본다.
- 만료·회수: 조건식 때문에 만료 시각 이후 권한은 **자동으로 효력이 없다.** 바인딩 잔재는 `breakglass.mjs verify`(GitHub Actions 5분 주기 + grant 때 만료 시각에 1회 예약)가 `remove-iam-policy-binding … --condition=…` 으로 제거하고 원장 `revoked_at` 을 기록, 제거 뒤 `get-iam-policy` 재조회로 잔재 0 확인. 회수 실패는 알림 + 다음 grant·전환 거부.
- 사용 중 쓰기: F 주·open 상태이므로 콘솔 쓰기도 정방향 트리거가 복제한다(평상시 경로와 같다). 사용 뒤 `breakglass.mjs report` 가 grant 구간의 변경 문서 수를 원장에 붙인다.
- 감사 원장 `ds_breakglass`: `id, member, reason, granted_at, expires_at, revoked_at, control_snapshot(두 레코드 값), docs_changed`. 쓰기는 도구 계정만, 삭제 불가(WORM 트리거).

## 3. 전환·되돌리기 (`scripts/ds/switch.mjs`, F=구 주, S=신 주)
1. 사전검사: 두 저장소 건강·차단기 닫힘·두 앱 같은 release·protocol·접수함 대기 0·복제 지연 p99 < 5초·대조(§10) 최근 0·**iam-audit 24시간 이내 0 + 증거 `projectId == "coway-2026"`(§2-2)**·**`switching` 표식을 먼저 쓴 뒤 활성 break-glass 0 확인(§2-3)**·READY=true 또는 유효한 `--rehearsal` 토큰(§2-1).
2. 동결: F 레코드 `open=false` 커밋 = 배리어 T_f. 관리자 쓰기 503 "전환 중(약 3분)", 손님 접수함 종류는 S 접수함으로 계속(손님 중단 0).
3. 대기: T_f + 60초.
4. 검증(전부 0, 아니면 F `open=true` 로 중단): ① 113개 전건 경로·원본 버전·데이터 해시 ② 동결 위반(updateTime > T_f 문서 — 콘솔·펜스 밖 주체 쓰기 포함. 4판부터 사장님 계정은 평소 쓰기 권한이 없고 break-glass 는 동결 중 거부되므로 정상 상태에서는 0) ③ 그룹 불변식(§5) ④ 복제기 미처리·재시도 대기.
5. 전환: S `{n+1, primary:S, open:true, rehearsal?}` → F `{n+1, primary:S, open:false, rehearsal?}`. 리허설이면 두 레코드에 `rehearsal{token, deadlineUs}` 를 같이 쓴다.
   5'. 전환 직후 재검사: T_f 이후 F updateTime 문서 0건 재확인. 1건이라도 있으면 S `open=false` → 두 쪽 동결 + 알림 + 수동 판정(쓰기 0 = RPO 0).
6. 해제 후: 역방향 복제 시작, S 접수함 재생, 시험 쓰기 재조회, `evidence/switch-<n>.json`(리허설이면 토큰 포함).
- 되돌리기 S→F: 같은 절차, 방향만 반대. RPO 0.
- 순서: DS39(배포·IAM 축소·적재·3일 관찰) → DS40 `--rehearsal` F→S → S 검증(≤15분) → 자동 S→F → 증거 2개 → readiness.json → READY=true 커밋·배포. 그 뒤의 계획 전환은 READY=true 로 일반 경로.

## 4. 복제 — 버전·삭제·순서
- **정방향**: Functions 2세대 `onDocumentWritten`, 매니페스트로 트리거 생성(루트 102·하위 11, `**` 지원 (미확인)). 경로만 쓰고 `doc.get()` 재조회 → 있으면 v=`(n, updateTime µs)`, 없으면 툼스톤 v=`(n, readTime µs)`. 정책(§11) 제외 후 매퍼로 행 → PG 한 트랜잭션 `pg_advisory_xact_lock(hash(path))` → 현재 행의 정방향 버전 열(`ds_src_v`)·`ds.tombstones.fwd_v` 와 비교해 **큰 쪽만** 반영, `SET LOCAL ds.replicator='on'`. 정방향 버전과 역방향 `row_version` 은 열을 따로 둔다(버전 공간 섞지 않음).
- **역방향 버전 = 행 안의 단조 열**(3판): 관리 표마다 `row_version bigint not null`.
  - 트리거(BEFORE I/U/D, 행 단위)는 맨 앞에서 `pg_advisory_xact_lock(hashtext(path))` 로 경로를 직렬화한다(같은 PK 의 삭제·재삽입 경주까지).
  - INSERT: `row_version = coalesce(ds.tombstones.rv_next(path), 0) + 1`, 툼스톤이 있으면 그 행의 `reborn_at` 갱신 → **재생성은 툼스톤 버전 + 1 부터**. UPDATE: `NEW.row_version = OLD.row_version + 1`(앱이 준 값은 덮어씀, PK 변경은 거부). DELETE: `ds.tombstones` upsert `rv_next = OLD.row_version + 1`. upsert(ON CONFLICT DO UPDATE)는 INSERT 트리거 뒤 UPDATE 트리거가 OLD 기준으로 +1.
  - 같은 경로의 UPDATE·DELETE 는 행 잠금으로, INSERT 는 advisory lock 으로 직렬화되고 버전은 잠금을 쥔 채 정해지므로 **버전 순서 = 커밋 순서**. A 가 늦게 커밋하면 B 는 A 커밋까지 대기했다가 A 버전 + 1 을 받는다.
  - 격리 수준: 트리거는 READ COMMITTED 전제(plpgsql 문장마다 새 스냅샷 → 잠금 뒤 읽은 툼스톤이 최신). `current_setting('transaction_isolation') <> 'read committed'` 이면 `DS_ISOLATION` 으로 거부(현재 serializable 사용처 0, §0). 게이트 + 시험 `ds.repl.isolationRefused`.
  - outbox: `ds.outbox(path, n, enq_at)` 는 **'이 경로를 다시 보라' 신호만**(replicator 면 건너뜀), 버전 값을 싣지 않는다. 드레이너는 경로별 최신 신호 1건: PG 에서 커밋된 행(또는 툼스톤)을 다시 읽어 v=`(n, row_version | rv_next)` → Firestore 트랜잭션에서 `_dsv/{sha(path)}` 의 v 보다 클 때만 쓰기·삭제 + `_dsv` 갱신. 실행 = 커밋 뒤 `waitUntil` 1회 + Cloud Scheduler 1분.
  - 2판 `nextval('ds.ver')` 폐기(번호 발급 순서 ≠ 커밋 순서 — 코덱스 높음).
- 되울림: S 주일 때 Firestore 이벤트는 PG 행 해시와 비교만 — 다르면 `ds.violations` + 알림.
- 동률: 같은 v·다른 해시 → `ds.conflicts` + 알림(버그 탐지).
- ABA: 정방향 재생성은 updateTime > 툼스톤이라 이김, 역방향 재생성은 `rv_next + 1` 이라 이김. 지연 이벤트도 재조회라 무해.
- 툼스톤 35일 = R2 백업 30일 + 5일(백업 복원 뒤 '삭제됨'·'빠짐' 구분용, 정확성은 재조회에 기댐). Eventarc 재시도 기간 (미확인) 보다 김. 35일 지난 툼스톤 파기 뒤 재생성은 `row_version = 1` 이지만 `_dsv` 도 같은 주기로 파기해 비교 기준이 함께 사라진다(파기 순서: `_dsv` 먼저).
- 메타 시각 금지: 비교는 `canonicalJson(encodeDoc(data))`(`codec.ts:143`) 해시만. `updateTime` 등은 repo `fs.ts` 안에서만(게이트 `ds-fs-access`). `linkRevokeRunner.ts:107`·`syncFailures.ts:113·139` 는 repo version 전제조건으로.

## 5. 다문서 트랜잭션
- 사본 반쪽 상태는 생기지만 전환은 §3 동결 + 전건 대조 뒤에만 → 전환 시점엔 없음. 반쪽은 장애 중 사본 읽기(공개 화면, '기준 시각')에만.
- 불변식 검사기 `scripts/ds/invariants.mjs`: tx-ledger 에서 쓰기 2문서 이상 줄마다 불변식 1개(예: `lead.quoteRevision == estimates/latest.quoteRevision` + 그 rev quotes 존재). 전환 §3-4③·매일 대조 A등급. 빈 줄 = 게이트 FAIL.
- 시험: 500건 배치·견적 3문서 트랜잭션을 동결 순간에 겹침 → 전부 반영 또는 전부 거부, 전환 뒤 불변식 0.

## 6. Supabase 주 모드 전체 (SU4~SU24 → DS13~DS30)
- `server/repo/<도메인>/`: `fs.ts`(fsGuardedTx) · `pg.ts`(withTx·assertWritable) · `mapper.ts`(왕복 바이트 동일) · `index.ts`(제어 레코드로 선택) · 시험.
- 도메인은 4판 §3 R1~R7. 단순 51은 어댑터 하나(fs.docs PG + Firestore 통과).
- 매퍼는 복제기(Functions 복사본)·대조기·이관 공용, 복사본 해시 검사 `ds-copy-parity`.
- tx-ledger 88줄마다 fs·pg 경주 시험 + 불변식 열.
- 인증: `firebaseAuth.ts:52` getUserByOpenId = users repo, MFA·세션 = authSecrets(Firestore 고정).
- 게이트 `ds-fs-access`: Firestore 접근은 `server/repo/**/fs.ts`·단순 어댑터 fs·`server/ds/**`·authSecrets·`functions/**` 만.

## 7. 공개(손님) 쓰기 전수 — 장애 시 계약
- 열거(DS3 `scripts/ds/scan-public-writes.mjs`, 게이트 `ds-public-writes`):
  ① 두 앱 `server/**/*.ts`(시험 제외)에서 `publicProcedure` 와 별칭(`const X = publicProcedure` 추적) 뒤 **`.mutation(` 과 `.query(` 전부**
  ② express `app.(get|post|put|patch|delete)(` 전부(GET 포함)
  ②' **(4판) 모든 요청 공통 경로**: `createContext`(`createExpressMiddleware({createContext})` 로 등록된 함수) · tRPC `t.middleware(` 체인(`requireUser`·`requireFirebaseUser`·역할 미들웨어) · `createExpressMiddleware` 의 `onError` · `app.use(` 로 등록된 express 앞단 미들웨어·에러 핸들러. 이 진입점들도 핸들러와 같은 방식으로 2단계 추적해 쓰기를 찾고, 공통 쓰기는 핸들러마다 중복 행을 만들지 않고 §7-1 행 하나로 올린다.
  ③ ①②의 핸들러 본문과, 본문이 호출하는 함수(import·`export *` 재수출 따라감)를 **2단계 깊이**까지 정적 추적해 Firestore 쓰기(`.set`·`.update`·`.create`·`.delete`·`.add`·`.batch(`·`.runTransaction(`)를 찾는다. `.mutation`·POST 류는 쓰기 유무와 상관없이 전부 행, `.query`·GET 은 쓰기가 잡힌 것만 행. 쓰기 경로(호출 사슬)를 json 에 같이 적는다.
  - 결과 = `docs/design/dual-store/public-writes.json`, 분류 없는 새 항목 FAIL. 함정 심기 시험: 별칭 query 안 2단계 아래 `update` 를 심으면 FAIL, `createContext`·`t.middleware`·`onError` 아래 2단계에 `update` 를 심어도 FAIL(`ds.publicQuery.scannerCoversContextAndMiddleware`).
  - 10-21 실측: 2판 31행(tRPC mutation 21 + express 10) + 3판 추가 19행(쓰기 있는 공개 query 13 + 쓰기 있는 공개 GET 6) + 4판 공통 쓰기 5행(51~55) = **55행**. 3판·4판 수치는 조사용 추적(2단계)과 직접 읽기 결과이며 DS3 스캐너가 다시 열거해 확정, 다르면 이 표를 고친다. 공개 query 총 42개 중 쓰기 있는 것 13.
- 'best-effort 쓰기' = 실패해도 응답이 성공해야 하는 부수 기록(열람 기록·이벤트·오류 기록·절약 모드 알림). 공용 래퍼 `bestEffortWrite(fn, {timeoutMs: 1000})`(시한 1초 + 예외 흡수 + 장애·차단기 열림이면 호출 안 함)로만 부른다. 게이트: 표에서 '쓰기 분리'·'생략(흡수)'·'생략(무음)' 행의 쓰기 사슬이 이 래퍼를 지나지 않으면 FAIL. captureServerError 도 같은 래퍼 안으로(지금은 시한 없음, §0).

| # | 앱 | 쓰기(파일:줄) | 분류 | kind / 안내 |
|---|---|---|---|---|
| 1 | 고객 | consultations.create (consultations.ts:161) | 접수함 | lead (resendSms 는 읽기 전용) |
| 2 | 고객 | store.submitReview (storeRouter.ts:41) | 접수함 | review(requestId 필수화) |
| 3 | 고객 | portalMessages.send (portalMessages.ts:15) | 접수함 | portal_message(clientMessageId) |
| 4 | 고객 | portalMessages.markRead (:60) | 읽기 전용(무음) | 다음 열람 때 기록 |
| 5 | 고객 | consultationPortal.recordEvent (:46) | 생략 | 분석(§15-5) |
| 6 | 고객 | consultationPortal.reschedule (:57) | 접수함 | reschedule |
| 7 | 고객 | consultationPortal.reissueLink (:97) | 접수함 | reissue |
| 8 | 고객 | consultationPortal.requestCancel (:150, 별칭) | 접수함 | cancel_request |
| 9 | 고객 | consultationPortal.requestDeletion (:157, 별칭) | 접수함 | deletion_request(기한 기산 = 접수 시각) |
| 10 | 고객 | intake.updatePacket (intake.ts:42) | 접수함 | intake_packet |
| 11 | 고객 | intake.storeSensitive (:94) | 접수함 | sensitive(봉투 암호문만) |
| 12 | 고객 | appointments.submitSatisfaction (appointments.ts:159) | 접수함 | satisfaction |
| 13 | 고객 | sharePlan.create (sharePlan.ts:10) | 읽기 전용(안내) | 링크 즉시성 |
| 14 | 고객 | sharePlan.vote (:87) | 읽기 전용(안내) | |
| 15 | 고객 | partnerPortal.uploadDoc (partnerPortal.ts:106) | 읽기 전용(안내) | 파일 |
| 16 | 고객 | partnerPortal.saveBankAccount (:166) | 읽기 전용(안내) | 금전 |
| 17 | 고객 | misc.logout (misc.ts:77) | 읽기 전용(무음) | 쿠키 삭제만 |
| 18 | 파트너스 | submitConsultation (routers.ts:80) | 접수함 | partner_application(원 추천 코드 §8) |
| 19 | 파트너스 | onboardingToggle (:116) | 읽기 전용(안내) | |
| 20 | 파트너스 | submitSurvey (:131) | 접수함 | lead_survey |
| 21 | 파트너스 | track (:136) | 생략 | 분석 |
| 22 | 고객 | POST /api/agent/consultations (agentIntakeRoutes.ts:8) | 접수함 | agent_lead |
| 23 | 고객 | POST /api/agent/confirm, /:token (:11·12) | 접수함 | agent_confirm |
| 24 | 고객 | POST /api/agent/quote (agentCatalogRoutes.ts:137) | 읽기 전용 | 계산, rate_guard 는 Redis 대체 |
| 25 | 고객 | POST /api/track (app.ts:150) | 생략 | 분석 |
| 26 | 고객 | POST /api/csp-report (app.ts:81) | 생략 | |
| 27 | 고객 | POST /api/client-error (clientErrorRoute.ts:32) | 생략 | |
| 28 | 고객 | POST /api/webhooks/vercel-spend (cronPublicRoutes.ts:10) | 읽기 전용 | 503 → 재전송(미확인) |
| 29 | 고객 | POST /api/__qa/reads/reset (qaReadCounter.ts:164) | 해당 없음 | QA 전용 |
| 30 | 파트너스 | POST /api/track | 생략 | 분석 |
| 31 | 파트너스 | POST /api/csp-report | 해당 없음 | 로그만 |
| 32 | 고객 | consultationPortal.get **query** (consultationPortal.ts:22) → touchConsultationPortal (crm.ts:84) · recordPortalEvent (portalEvents.ts:56) | 읽기 계속 + 쓰기 분리 | 토큰 해시로 사본 조회(DS33) + '기준 시각'. touch·이벤트는 bestEffortWrite, 장애 중 생략(다음 열람 때 기록) |
| 33 | 고객 | intake.getPacket **query** (intake.ts:23) → buildOrUpdateIntakePacket (intakePackets.ts:102) | 읽기 계속 + 쓰기 분리 | 사본 조회, 패킷 없으면 빈 기본값을 **저장 없이** 반환(장애 중), 저장은 #10 접수함 |
| 34 | 고객 | featureFlags.publicFlags **query** (featureFlagsRouter.ts:10) → notifySavingModeTriggered (savingMode.ts:50) | 읽기 계속 + 쓰기 분리 | 플래그 기본값(이미 `.catch`), 알림은 bestEffortWrite·장애 중 생략 |
| 35 | 고객 | adminQuotes.getLatest **query** (adminQuotes.ts:68) → captureServerError (monitoring.ts:73·80) | 생략(흡수) | 오류 기록만 |
| 36 | 고객 | appointments.getLatestEstimate **query** (appointments.ts:140) → captureServerError | 생략(흡수) | |
| 37 | 고객 | appointments.getSatisfaction **query** (:178) → captureServerError | 생략(흡수) | |
| 38 | 고객 | misc.me **query** (misc.ts:14) → resolveFirebaseUser → captureServerError | 생략(흡수) | |
| 39 | 고객 | partnerPortal.summary **query** (partnerPortal.ts:74) → captureServerError | 생략(흡수) | |
| 40 | 고객 | partnerPortal.inbox **query** (:90) → captureServerError | 생략(흡수) | |
| 41 | 고객 | partnerPortal.docs **query** (:152) → captureServerError | 생략(흡수) | |
| 42 | 고객 | partnerPortal.getBankAccount **query** (:159) → captureServerError | 생략(흡수) | |
| 43 | 고객 | pricingRules.get **query** (pricingRules.ts:23) → captureServerError | 생략(흡수) | |
| 44 | 고객 | systemConfigs.intakeSchema **query** (systemConfigs.ts:65) → getIntakeSchema → captureServerError | 생략(흡수) | |
| 45 | 고객 | GET /api/agent/products (agentCatalogRoutes.ts:135) → checkRateGuardLimit (rateGuard.ts:66) | 읽기 계속 + 쓰기 분리 | rate_guard 는 Redis 대체(#24 와 같음) |
| 46 | 고객 | GET /api/agent/products/:id (:136) → checkRateGuardLimit | 읽기 계속 + 쓰기 분리 | 같음 |
| 47 | 고객 | GET /api/agent/confirm/:token (agentIntakeRoutes.ts:10) → checkRateGuardLimit | 읽기 계속 + 쓰기 분리 | 사본 조회(DS33) + rate_guard Redis 대체 |
| 48 | 고객 | GET /api/oauth/callback (oauth.ts:19) → upsertUser (admin.users.ts:15) | 읽기 전용(안내) | 로그인 = Firebase 고정(§1-7), 장애 중 로그인 불가 안내 |
| 49 | 고객 | GET /api/hq-report/:token (cronRoutes.ts:166) → createAuditLog | 해당 없음(관리자) | 대표·총괄 인증, 주 장애 중 503 |
| 50 | 고객 | GET 스토어 SEO 페이지 (storeSeoRoutes.ts:163) → captureServerError | 생략(흡수) | |
| 51 | 고객 | **모든 요청** createContext (context.ts:19) → sdk.authenticateRequest → touchSessionDoc (sdk.ts:158 → sessions.ts:31-37) | 생략(무음) | 세션 마지막 접속 갱신. 장애 중 생략, bestEffortWrite 1초(지금은 await 없이 `.catch` 만이라 시한이 없고 서버리스에서 응답 뒤 잘릴 수 있음) |
| 52 | 고객 | **모든 요청** createContext → authenticateRequest → touchLastSignedIn → upsertUser (sdk.ts:161 → sdkLastSeen.ts:23-33) | 생략(무음) | 10분 간격 접속 시각 갱신. **지금은 await 이고 예외가 context catch 로 흡수돼 user=null** → 장애 중 로그인이 풀린 것처럼 보임. bestEffortWrite 로 바꿔 인증 결과 유지 |
| 53 | 고객 | **모든 요청** authenticateRequest 사용자 미존재 시 upsertUser (sdk.ts:140) | 읽기 전용(안내) | 최초 동기화. 로그인 = Firebase 고정(§1-7), 장애 중 신규 동기화 불가 안내(ForbiddenError 유지) |
| 54 | 고객 | 인증 프로시저 requireFirebaseUser (trpc.ts:37) · misc.me → resolveFirebaseUser → upsertUser·createAuditLog (firebaseAuth.ts:59·80·99, :76·96) | 읽기 전용(안내) | 첫 로그인 사용자 생성·owner 자동 승격. 로그인 = Firebase 고정, 생략하지 않고 '잠시 후 다시' 안내 |
| 55 | 고객 | **모든 요청** tRPC onError (app.ts:188-190) · jsonErrorHandler (errorHandler.ts:5) → captureServerError | 생략(무음) | 오류 기록만, bestEffortWrite 1초 |
- 접수함 14종(1·2·3·6·7·8·9·10·11·12·18·20·22·23). 모든 요청 공통 쓰기 5곳(51~55)은 §7-1. 읽기 전용 = 503 `{ok:false, retryable:true, code:"DS_READONLY", messageKey}` + 8 로케일 안내. 읽기 계속 + 쓰기 분리 6곳(32·33·34·45·46·47) = 읽기는 성공해야 하고 부수 쓰기는 응답을 막지 않는다.
- 시간 예산(요청 20초): 남은 시간 ≥ 9초면 주 호출 강제 시한 4초, 미만·차단기 열림이면 곧장 접수함(쓰기 시한 4초). 주 호출의 **업무 오류 허용 목록** 외(hang·reset·gRPC 2/13·미분류) 전부 접수함. 1판 오류 코드 판정 폐기. 결과 모름 커밋은 같은 키라 재생 때 '있음·해시 같음'.
- ACK: 200 `{ok:true, id:idempotencyKey, mode:"primary"|"inbox", receivedAt}` 는 커밋 뒤에만, 둘 다 실패면 503 `DS_UNAVAILABLE`.
- 클라이언트(두 앱 복사본 훅): 제출마다 UUID 키를 sessionStorage 에(ACK 까지), 네트워크 오류·5xx·25초 무응답이면 같은 키로 2·5·10초 최대 3회, 입력값 유지.

### 7-1. 모든 요청 공통 쓰기 (4판)
- 대상: 라우트 핸들러가 아니라 **모든 tRPC·express 요청이 통과하는 공통 코드**의 쓰기. 열거 범위 = `createContext`, tRPC `t.middleware(` 체인, `createExpressMiddleware` `onError`, `app.use(` 앞단 미들웨어·에러 핸들러(§7 열거 ②'). 직접 읽은 결과 쓰기가 있는 곳은 표 51~55, 쓰기 0건 확인은 `x-request-id`·`express.json/urlencoded`·`maintenanceGate`(§0).
- 계약: ① 세션·접속 시각 갱신(51·52)·오류 기록(55)은 장애 시 **생략(무음)** — `bestEffortWrite`(시한 1초, 예외 흡수, 차단기 열림이면 호출 안 함)로만 부르고, 생략돼도 인증 결과(`user`)는 바뀌지 않는다. ② 사용자 생성·승격(53·54)은 로그인 = Firebase 고정이므로 생략하지 않고 안내(읽기 전용 응답). ③ 인증 읽기(`getUserByOpenId`·`isSessionValid`)가 Firestore 장애로 실패하면 공개 프로시저는 `user=null` 로 계속하고(현행 context catch), 인증 필요 프로시저는 로그인 불가 안내.
- 새 공통 쓰기가 생기면 게이트 `ds-public-writes` 가 분류 없는 행으로 FAIL 시킨다(스캐너 범위에 context·middleware 체인 포함).
- 시험 `ds.publicQuery.contextWrite.fsDown`: 유효한 세션 쿠키로 공개 query(`legal.get` 등)를 Firestore 끊김(hang·reset) 중 호출 → 응답 200, 부수 쓰기는 시한 1초 안에 포기, `user` 유지(51·52 의 await 가 응답을 막지 않음), 응답 지연 ≤ 시한, 접수함·사본 쓰기 0건.

## 8. 비상 접수함·재생
- 위치 = 항상 주가 아닌 쪽(F 주 → PG `ds.inbox`, S 주 → Firestore `dsInbox`). 1판 동시 쓰기 폐기.
- 행: `id = idempotencyKey`(PK 하나), kind, payload_hash(별도 열), payload_enc, ref_raw, target_id, status, lease_owner, lease_gen, lease_until, heartbeat_at, attempts, received_at, verified.
- 넣기: PG `on conflict (id) do nothing returning` / Firestore `create()`. 이미 있으면 hash 원자 비교 → 같으면 같은 ACK, 다르면 409 `DS_KEY_REUSED`(저장 안 함·알림).
- 주 문서에도 `sourcePayloadHash`(평상시 경로 포함, `consultationCore.ts:104`).
- 포털 토큰: 접수 때 사본으로 확인(verified), 없으면 false 로 받고 재생 때 주에서 확인, 불일치 rejected.
- 재생(크론 10분 + 복구 직후 1회, 주 open 일 때만): `status in (pending, processing∧lease_until<now) order by received_at limit 50`. 건별 `lease_gen += 1`·owner 무작위·`lease_until = now+2분`, heartbeat 30초(gen 같을 때만 연장), 작업 상한 60초.
- fencing: 주 쓰기 트랜잭션이 `ds.replay_fence(key)`(F 주면 `_dsFence/{key}`) 를 읽어 `gen > 내 gen` 이면 중단, 아니면 갱신 후 씀. 완료 표시도 gen 같을 때만.
- 대상별 순서: 같은 target_id 는 received_at 순 하나씩, `received_at > target.lastCustomerActionAt` 아니면 superseded.
- 부수효과 outbox: 문자·배정 알림·운영 알림·추적 이벤트는 결정적 event ID `sha256(kind|key|effect)` 로 주 트랜잭션 안 create-if-absent, 발송기가 커밋 뒤 발송. 평상시도 같은 ID.
- 추천 코드: 장애·조회 오류 때 정규화 원 코드를 ref_raw 에(fail-open 은 '오류 = 주 불능 → 접수함' 으로). 재생 때 주에서 유효·활성·지점 재검증(오류면 재시도, fail-open 금지) 후 리드 create + 귀속(referralUsages)·branchId 같은 트랜잭션. 무효면 귀속 없이 `referralCheckNeeded`.
- 세컨드잡 배정: 접수함 모드에서 직원·출근·count 읽기(core.ts:109-114) 안 함, 재생 때 배정.
- 보존: done 30일 뒤 파기, conflict·rejected 는 사람 확인까지.

## 9. 공개 읽기
- 메모리 60초 → Redis 5분(실패 시 24시간 보관본) → 주 repo. 주 장애면 **주가 아닌 쪽 repo 읽기**(공개 목록 + §7 '읽기 계속' 행의 토큰 조회 32·33·47, DS33) + '기준 시각'.
- 정적 빌드 폴백(4판 §6·SU32) 그대로. 관리자 화면: 주 장애 중 쓰기 503, 읽기는 사본 미사용.

## 10. 대조·비용
- 등급(`scripts/db/ds-policy.json`, 113 키, 게이트 `ds-policy`):
  - **A** 보안·금전·손님 접수(consultationRequests·activities·messages·estimates·quotes·intakePackets·sensitiveEnvelopes·appointments·satisfactionSurveys·storeReviews·leadSurveys·users·auditLogs·privacyRequests·privacy_consents·leadGuards·settlements·partnerSettlements·rewardAdjustments·rewardContractNos·referralCodes·referralUsages·attributionDisputes·settlement_disputes·partnerBankAccounts·partner_documents): 매일 전건 해시, 1건이면 FAIL·알림.
  - **B** 운영·카탈로그·설정: 매일 증분(커서 > 지난 커서 − 10분) + 주 1회 전건. 1건 재복사·경고, 같은 경로 2회 연속 FAIL.
  - **C** 로그·분석·캐시: 매일 `count()` + 주 1회 전건, 0.1% 넘으면 경고.
  - 정확한 목록은 DS2 가 113개마다 확정.
- 수선은 항상 주 → 사본.
- 월 비용: DS2 `scripts/ds/census.mjs` 가 컬렉션별 count()·최근 7일 쓰기량으로 `evidence/census.json`. 정방향 = W×(재조회 1 + 함수 1), 역방향 = W×(Firestore 쓰기 2 + 읽기 1), 대조 = N_A + N_B/7 + 증분 + N_C/1000·일, 전환 1회 = N_total. 단가·무료 구간 공식 표 재확인 (미확인). 상한(§15 확정 ④) 50% 넘으면 B 전건 2주 1회 안 보고(A 는 안 줄임).
- Supabase 용량: census 대비 무료 500MB → §15 남은 결정 ①(Pro 전환 재확인).

## 11. 민감 데이터
- 복제 제외: `users.mfa` → `authSecrets/{openId}` 이관(DS5, dry-run → 이관 → 삭제), `users/*/sessions`. Firestore 고정, 사본에 있으면 FAIL.
- 암호문 그대로: sensitiveEnvelopes·partnerBankAccounts·enc:v1 필드·appointments 암호 필드. 앱 암호 키는 Vercel 에만, Functions 는 DB 자격만(Secret Manager 1개). intakePackets 평문 여부 (미확인) → DS36.
- Supabase 권한: ds·도메인 스키마 `revoke all from anon, authenticated`, RLS on·정책 0, 역할 `ds_app`·`ds_replicator`·`ds_audit_ro`. 쓰기는 앞 둘만(§2-2). 점검 쿼리는 하네스(시험 DB) + iam-audit(운영).
- WORM: auditLogs 사본 `BEFORE UPDATE/DELETE` 거부(예외: ds_replicator 의 보관 삭제 추종, R2 사본·원장 있을 때만).
- 파기: 주 삭제 → 복제 삭제, 접수함 30일, `privacy_deletions` 원장 범위 = 두 저장소 + 접수함 + Redis, 법정 보류(`retention.ts:100`) 두 구현 동일.
- 국외 이전·위탁: 지역 (미확인) → DS2 기록, 처리방침 개정 게시 → §15 확정 ②.

## 12. 시험 — 에뮬레이터 장애 주입 레인
- DS1 `npm run lane:ds` = Firestore 에뮬레이터(Functions 에뮬레이터는 DS8 에서 추가 — §17-5) + 로컬 PG + TCP 장애 프록시(hang·reset·지연·끊기) + 두 앱. 기존 레인(화면 28·시나리오 133·연동 19)은 F 주·S 주 각각 통과.
- 펜스·기동: ds.fence.deploySkew · ds.fence.barrierFs · ds.fence.barrierPg · ds.boot.supabaseRefused · ds.boot.rehearsalWindow(창 안 S 쓰기 허용·deadline 지나면 같은 트랜잭션에서 거부)
- 복제: ds.repl.reorderDupDelay · ds.repl.aba · ds.repl.tie · ds.repl.tombstoneLate · ds.repl.echo · ds.repl.pgCommitOrder(A 가 먼저 row 를 갱신·커밋 3초 지연, B 는 같은 행 갱신 → B 는 A 커밋까지 대기·A 버전+1, 드레이너를 A·B 커밋 사이와 뒤에 돌려도 최종 Firestore 해시 = PG 해시) · ds.repl.recreateAfterDelete(삭제·같은 PK 재삽입을 동시에 → 재삽입 row_version = 툼스톤 rv_next + 1, 최종 Firestore 에 재생성 문서 존재) · ds.repl.isolationRefused · ds.repl.manifest.<컬렉션>.<create|update|delete|sub>.<f2s|s2f>
- 접수함: ds.inbox.<kind>.<fsDown|pgDown>(14×2) · ds.inbox.hang · ds.inbox.reset · ds.inbox.unclassifiedError · ds.inbox.unknownOutcome · ds.inbox.sameKeyDiffBody · ds.inbox.clientRetrySameKey · ds.readonly.notice
- 공개 query·GET(3판): ds.publicQuery.<32·33·34·45·46·47>.fsDown(6곳: Firestore 끊김 중 읽기 200·부수 쓰기 0건·응답 ≤ 시한) · ds.bestEffort.hang(부수 쓰기 hang 이어도 1초 뒤 응답)
- 공통 쓰기(4판): ds.publicQuery.contextWrite.fsDown(§7-1) · ds.publicQuery.scannerCoversContextAndMiddleware(스캐너 함정 심기, §7)
- 재생: ds.replay.leaseSteal · ds.replay.heartbeat · ds.replay.crash6 · ds.replay.perTargetOrder · ds.replay.effectsOnce · ds.referral.outageAttribution
- 전환: ds.switch.freezeBarrier · ds.switch.batch500MidFreeze · ds.switch.quoteTxMidFreeze · ds.switch.strayWriteAbort · ds.switch.consoleWriteAbort(동결 중 펜스 우회 admin 직접 쓰기 = 콘솔 모사 → 전환 중단, 검증④ 뒤·커밋 전 틈에 심으면 §3-5' 가 두 쪽 동결) · ds.switch.roundTrip · ds.switch.skewedApps · ds.switch.rehearsalRoundTrip(READY=false 에서 토큰으로 F→S→F, 증거 2개 → readiness.json) · ds.switch.rehearsalTokenReuse(같은 토큰 2회째 거부) · ds.switch.rehearsalNoReadyNoToken(토큰 없으면 거부) · ds.switch.rehearsalFailFastBack(S 검증 실패 → 즉시 S→F) · ds.switch.rehearsalDeadlineRevert(switch.mjs 를 S 체류 중 죽임 → 예약 작업이 deadline 에 S→F)
- IAM: ds.iam.auditDetectsStrayWriter(하네스 단위 시험, §2-2, 상시 쓰기 권한 있는 사장님 계정 포함) · ds.iam.projectIdMismatchRefused(`coway-2026` 외 ID 거부) · **ds.iam.breakglassExpires**(grant 30분 → 만료 시각 이후 조건식이 false 가 되어 쓰기 거부 모사, `verify` 가 바인딩 잔재 제거, 원장 `revoked_at` 기록, 재조회 잔재 0) · **ds.iam.breakglassRefusedWhenSupabasePrimary**(제어 레코드 primary=supabase 면 grant 거부, 동결 중·`switching`·리허설 창에서도 거부, 사유 없으면 거부, 원장 기록 실패 시 거부)
- 부하: ds.load.10ps10m · ds.load.longDelay
- 개인정보: ds.privacy.deletePropagation · ds.privacy.authSecretsNotReplicated · ds.worm.auditReplicaImmutable · ds.privacy.rlsDenyAnon
- RPO=0 증거 = `evidence/switch-<n>.json` + `evidence/lane-<커밋>.json`. DS39·DS40 선행조건.

## 13. 단계 계약 DS1~DS41 (각 1~3시간, 물결 = 동시 묶음, agy 동시 4)
- 공통 verify: 고객 `HARNESS_SKIP_FACTS=1 npm run harness` + 파트너스 `npm run check && npm run test && npm run build` + 표의 시험(`npm run lane:ds -- -t <이름>`). owns 는 명령으로 열거·개수 대조. 커밋까지.

| 단계 | 물결 | 내용 | 의존 | 완료 판정 |
|---|---|---|---|---|
| DS1 | W0 | 장애 주입 레인 틀 | — | 프록시 자체 시험, 빈 레인 = FAIL |
| DS2 | W0 | ds-policy.json(113) + 게이트 + census.mjs | — | 키 1개 빼면 FAIL, census 113행·월 비용 표 |
| DS3 | W0 | scan-public-writes.mjs(.query·GET 포함 + 2단계 쓰기 추적 + **context·middleware·onError·app.use 체인 포함**) + public-writes.json + bestEffortWrite 경유 게이트 + 허용 목록 별칭 구멍·죽은 항목 정리 + 게이트 `ds-project-pinned`(`coway-2026` 외 ID 금지) | — | 별칭·새 POST·2단계 아래 쓰기 있는 query·context/middleware 아래 쓰기 심으면 FAIL, **55행**(다르면 §7 표 갱신) |
| DS4 | W0 | 제어 레코드(rehearsal 필드 포함)·펜스·DS_PROTOCOL·fsGuardedTx/Batch·기동 거부·리허설 창·health | — | ds.fence.*·ds.boot.supabaseRefused·ds.boot.rehearsalWindow |
| DS5 | W1 | authSecrets 이관·sessions 제외·Supabase 권한 기본값·service_role 키 사용 제거 | DS2 | MFA 시험, authSecretsNotReplicated·rlsDenyAnon, service_role 사용처 0 게이트 |
| DS6 | W1 | 접수함 v2(두 앱 복사본): DDL·insert-compare·ACK·시간 예산·허용 목록 | DS4 | ds.inbox.hang·reset·unclassifiedError·unknownOutcome·sameKeyDiffBody, ds-copy-parity |
| DS7 | W1 | 재생기 v2: 조건 조회·lease gen·heartbeat·fence·대상별 순서·effect ID | DS4 | ds.replay.* |
| DS8 | W1 | functions/ 패키지·트리거 생성기·재조회 워커·버전·툼스톤·동률·violations | DS2·DS4 | ds.repl.reorderDupDelay·aba·tie·tombstoneLate |
| DS9 | W2 | 손님 쓰기 A: lead·partner_application·agent_lead·agent_confirm·review | DS6·DS7 | ds.inbox.{5종}, ds.referral.outageAttribution |
| DS10 | W2 | 손님 쓰기 B: portal_message·reschedule·reissue·cancel_request·deletion_request | DS6·DS7 | ds.inbox.{5종} |
| DS11 | W2 | 손님 쓰기 C: intake_packet·sensitive·satisfaction·lead_survey + 읽기 전용·생략·쓰기 분리 41곳(36 + 공통 쓰기 51~55, bestEffortWrite 적용, captureServerError 시한, touchLastSignedIn await 제거) | DS3·DS6·DS7 | ds.inbox.{4종}, ds.readonly.notice, ds.bestEffort.hang, ds.publicQuery.contextWrite.fsDown |
| DS12 | W2 | 클라이언트 계약(두 앱 훅): 키·재시도·ACK·안내 8 로케일 | DS6 | clientRetrySameKey + 브라우저 FLOW |
| DS13 | W3 | 단순 어댑터(SU4) | DS4 | SU3 골든 28 두 백엔드 동일 |
| DS14 | W3 | repo R1 상담 + 접수함 핸들러 repo 로 | DS4·DS9 | 매퍼 왕복 해시, 원장 경주 fs·pg |
| DS15 | W3 | repo R3 직원·운영 | DS4·DS5 | 같음 |
| DS16 | W3 | repo R4 정산·추천 | DS4 | 같음 + outageAttribution |
| DS17 | W4 | repo R5a 카탈로그 | DS4 | 같음 |
| DS18 | W4 | repo R5b 스토어 | DS4 | 같음 |
| DS19 | W4 | repo R6 알림·메시징 | DS4·DS7 | 같음 + effectsOnce |
| DS20 | W4 | repo R2 예약·접수 | DS4 | 같음 |
| DS21 | W5 | repo R7 감사·오류(WORM) | DS4 | 같음 + auditReplicaImmutable |
| DS22 | W5 | 호출부 R1 단일 앞 절반(SU16) | DS14 | ds-fs-access 0, 두 모드 시험 |
| DS23 | W5 | 호출부 R1 단일 나머지(SU17) | DS14 | 같음 |
| DS24 | W5 | 호출부 R2·R3·R7(SU18) | DS15·DS20·DS21 | 같음 |
| DS25 | W6 | 호출부 R4·R6(SU19) | DS16·DS19 | 같음 |
| DS26 | W6 | 호출부 R5a·R5b(SU20) | DS17·DS18 | 같음 |
| DS27 | W6 | 단순 전용 파일(SU21) | DS13 | 같음 |
| DS28 | W6 | 여러 도메인 파일 A(SU22) | DS14~21 | 같음 |
| DS29 | W7 | 여러 도메인 파일 B(SU23) | DS14~21 | 같음 |
| DS30 | W7 | 파트너스 호출부 + 복사본, 교차 import 해소 | DS14·DS6 | 파트너스 3명령 + copy-parity + 교차 import 0 |
| DS31 | W7 | 역복제: row_version 열·I/U/D 트리거(advisory lock·격리 검사)·outbox(신호만)·tombstones(rv_next)·드레이너·_dsv·되울림 억제 | DS8·DS14~21 | ds.repl.echo·pgCommitOrder·recreateAfterDelete·isolationRefused + 역방향 reorder·aba·tie |
| DS32 | W7 | 정방향 정석 62 매퍼 + invariants.mjs | DS8·DS14~21 | manifest 113×4×2, 불변식 빈 줄 0 |
| DS33 | W8 | 공개 읽기·사본 읽기(§7 32·33·47 토큰 조회 포함)·정적 폴백(SU15·SU32) | DS11·DS14~21 | 장애 중 홈·제품 200 + 기준 시각, ds.publicQuery.*.fsDown 6 |
| DS34 | W8 | 대조기(등급·증분·count·동결 위반·수선·Actions·알림) | DS32 | 심기 → 0·재실행 0, A 1건 FAIL |
| DS35 | W8 | switch.mjs(일반 + `--rehearsal`·체류 상한·되돌리기 예약·즉시 복귀·§3-5' 재검사)·되돌리기·증거 JSON·readiness.json·게이트 ds-readiness | DS31·DS32·DS34 | ds.switch.* 전부(리허설 5종·consoleWriteAbort 포함) |
| DS36 | W8 | 개인정보: 민감 점검·파기 전파·접수함 파기·처리방침 개정안 + `scripts/ds/iam-audit.mjs`(읽기 전용)·`scripts/ds/breakglass.mjs`(grant·verify·revoke·report)·`ds_breakglass` 표·판정 단위 시험·배포 규칙 조회 명령 확정 | DS4·DS5·DS8 | deletePropagation, 권한 점검 0행, ds.iam.* 4종(auditDetectsStrayWriter·projectIdMismatchRefused·breakglassExpires·breakglassRefusedWhenSupabasePrimary) |
| DS37 | W9 | 배선·QA 두 모드(SU25·SU26) | DS22~33 | 기존 레인 3종 F·S 각각 0 |
| DS38 | W9 | 부하·장기 지연 + 비용 실측 | DS35·DS37 | ds.load.*, 실측 ≤ 전망 × 1.5 |
| DS39 | W10 | 운영 배포(Functions·DDL·권한) + 초기 적재 → 3일 관찰 | DS38 + **선행: iam-audit 1차 → 사장님 IAM 축소 적용(사장님 계정 viewer 화, §2-2) + break-glass grant·만료 동작 확인 1회 → iam-audit 0**(§2-2·§2-3) + §15 남은 결정 ①(Pro 재확인) | 적재 직후 0, 3일 A 0, iam-audit 0 증거 |
| DS40 | W11 | 운영 리허설: 승인 토큰 → `switch.mjs --rehearsal` F→S → S 검증(≤15분) → 자동 S→F → 증거 2개 → readiness.json → READY=true 커밋 | DS39 + §15 확정 ①·남은 결정 ③(토큰) | switch 증거 2개 0(같은 토큰), readiness.json 해시 일치, 접수함 재생, ds-readiness PASS |
| DS41 | W12 | 옛 장치 정리 | DS40 + 7일 0 | 참조 0, 두 모드 |
- 병렬: W0(1~4)·W1(5~8)·W2(9~12)·W3(13~16)·W4(17~20)·W5(21~24)·W6(25~28)·W7(29~32)·W8(33~36)·W9(37·38), W10~12 하나씩.

## 14. 예상 기간
- 물결당 2~3시간 × W0~W9 = 작업 약 25~30시간(agy 약 80시간). W10 IAM 점검·축소 1시간 + 배포·적재 2시간 + 관찰 3일 + W11 리허설 1~2시간 → 리허설 완료까지 약 7~8일(하루 8시간 디스패치 기준). W12 정리는 그 뒤 7일.

## 15. 사장님 결정
### 확정 (10-21 저녁, 권장안대로)
1. 운영 전환 리허설 시각(DS40): 평일 16:00 KST 이후, 전환 2회(F→S→F 왕복 1회) = 회당 관리자 쓰기 약 3분 정지·손님 접수 계속, S 체류 상한 15분.
2. 처리방침 개정 게시(DS36 초안 → 게시).
4. 복제 경로 월 비용 상한: 월 3만 원.
5. 장애 중 분석 기록: 생략.
6. 장애 중 강제 승격: 안 함.

### 남은 결정
1. (구 ③) Supabase Pro 전환(월 $25): **운영 적재(DS39) 직전에 다시 확인.** 개발(DS1~DS38)은 무료로 진행. 확인 자료 = census 용량·무료 500MB 대비.
2. IAM 축소 적용 시각(DS39 선행): iam-audit 1차 결과의 축소 명령안을 사장님 계정으로 적용할 시각. 권장 DS39 배포 하루 전 평일 낮(기본 계정 권한 축소로 깨지는 것이 있으면 업무 시간에 발견). **이 시각에 'break-glass 방식 동의'를 함께 받는다**: ① 사장님 콘솔 계정은 평소 읽기 전용(viewer + 데이터 쓰기 없는 관리 역할) ② 비상 수동 수정은 `breakglass.mjs grant --minutes 30 --reason …`(최대 60분)로만, Supabase 주·전환 중에는 거부 ③ 사장님 계정의 owner 역할 제거 방식 (미확인: 결제·조직 관리 기능 영향 → 적용 전 확인).
3. 리허설 승인 토큰(DS40): 확정 ①의 범위 안에서 구체 날짜·시각 `REH-<YYYYMMDDTHHmm>KST` 1개.

## 16. 코덱스 지적 대조
| # | 지적 | 해결 절 |
|---|---|---|
| 1 | Supabase 주 모드 범위 밖(치명) | §6, DS13~32·37·40, §2 기동 거부 |
| 2 | 전환 순서(치명) | §1-1·2, §2 펜스, §3 (2판 재검수 미해결분 → 14행) |
| 3 | 버전·삭제·동률·ABA·툼스톤(높음) | §4 (2판 재검수 미해결분 → 15행) |
| 4 | 다문서 트랜잭션·500건(높음) | §5, §12 |
| 5 | 공개 mutation 누락(치명) | §7, DS3·9~11 (2판 재검수 미해결분 → 16행) |
| 6 | 추천 코드 귀속(높음) | §8 |
| 7 | 큐 ID·hash(높음) | §8 |
| 8 | lease·fencing·부수효과(높음) | §8 |
| 9 | 시간 예산·재시도·ACK(높음) | §7 |
| 10 | 113개 검증·양방향·부하·RPO(높음) | §12, DS39·40 |
| 11 | 민감 데이터(높음) | §11, §15 확정 ② |
| 12 | 비용·증분·등급(중간) | §10, §15 확정 ④ |
| 13 | (3판) READY=false·readiness.json 부재가 DS40 리허설 자체를 막는 순환(치명) | §1-8, §2 기동 거부, §2-1 리허설 경로(토큰·왕복 1회·체류 15분·되돌리기 예약·즉시 복귀·증거 2개 → READY), §3-1·순서, DS4·35·40, §12 리허설 5종 |
| 14 | (3판) 펜스가 콘솔·다른 서비스 계정 직접 쓰기를 못 막음(치명) | §2-2 IAM 계약(gcloud 열거 명령·허용 3주체·Supabase 쓰기 역할 2개), §3-4②·5' 재검사, iam-audit.mjs(DS36)·DS39 선행, §12 consoleWriteAbort·auditDetectsStrayWriter, §15 남은 결정 ② |
| 15 | (3판) 역복제 `nextval('ds.ver')` ≠ 커밋 순서(높음) | §4 row_version(행 잠금·advisory lock 직렬화, 재생성 = 툼스톤 rv_next + 1, READ COMMITTED 강제), outbox 신호만, DS31, §12 pgCommitOrder·recreateAfterDelete·isolationRefused |
| 16 | (3판) 스캐너가 `.mutation` 만 봐서 쓰기 있는 공개 query 누락(높음) | §7 스캐너(.query·GET + 2단계 추적), bestEffortWrite, 표 31 → 50행(32~50 추가), §9, DS3·11·33, §12 ds.publicQuery·bestEffort |
| 17 | (4판) IAM 허용 목록에 사장님 owner 쓰기가 남아 '펜스 밖 쓰기 0' 과 모순(치명) | §2-2 사장님 계정 평소 viewer·상시 쓰기 주체 앱·복제 2개뿐, §2-3 break-glass(시한부 IAM 조건·`ds_breakglass`+auditLogs 원장·만료 후 자동 회수·S 주·동결·전환 중 거부), §3-1 활성 grant 0, DS36·39, §12 ds.iam.breakglassExpires·breakglassRefusedWhenSupabasePrimary, §15 남은 결정 2 |
| 18 | (4판) 공개 쓰기 스캐너가 공통 context·middleware 쓰기를 놓침(높음) | §0 직접 읽기 결과, §7 열거 ②'·표 51~55(50 → 55행), §7-1, DS3·11, §12 ds.publicQuery.contextWrite.fsDown·scannerCoversContextAndMiddleware |
| 19 | (4판) 운영 프로젝트 ID 를 변수로 둬 staging 증거가 운영 전환에 쓰일 수 있음(높음) | §0 확인됨 coway-2026, §2-2 상수 고정·거부·증거 projectId 기록, §3-1 일치 확인, 게이트 ds-project-pinned(DS3), §12 ds.iam.projectIdMismatchRefused |
| 20 | (5판) grant·switch 상호배제 없음(치명) | §17-1 |
| 21 | (5판) break-glass 원장 기록 주체 없음(높음) | §17-1 |
| 22 | (5판) bestEffortWrite 가 앞선 읽기 hang 을 못 막음(높음) | §17-2 |

## 17. 5판 보정 (§2-3·§7-1 을 아래로 대체 — 충돌하면 이 절이 우선)
### 17-1. break-glass 도구 폐기 → '탐지하면 전환 중단' 으로 단순화
- `scripts/ds/breakglass.mjs`·`ds_breakglass` 표·grant 경로를 **만들지 않는다**(DS36 에서 제외). 사장님 계정은 평소 viewer. 콘솔 직접 수정이 꼭 필요하면 사장님이 GCP 콘솔에서 직접 역할을 붙였다 떼며(IAM 변경은 Cloud Audit Logs 에 자동 기록), 데이터 수정은 원칙적으로 관리자 앱(펜스 안)으로 한다.
- 상호배제는 도구가 아니라 **전환 쪽 검사**로 보장한다: `switch.mjs` 가 iam-audit(허용 주체 = 앱·복제 2개뿐)를 ① 사전검사 ② 동결 직후 ③ 검증 끝(전환 직전) ④ 전환 직후 네 번 돌리고, 하나라도 다른 쓰기 주체가 보이거나 ②~④ 사이 Cloud Audit Logs 에 `SetIamPolicy` 가 있으면 **F `open=true` 로 되돌리고 전환 중단**. 동결 위반 검사(§3-4②, updateTime > T_f) 가 같은 구간의 콘솔 쓰기를 잡는다. 중단 시 F 가 그대로 주이므로 데이터 손실 0(RPO 0 유지 — 쓰기가 들어간 쪽이 계속 주).
- 시험: ds.switch.iamChangedMidFreezeAbort(전환 중 IAM 바인딩 추가 → 중단·F 유지), ds.switch.consoleWriteAbort(기존).
### 17-2. 공개 요청의 공통 읽기 시한
- createContext 의 세션·사용자 조회(`server/_core/sdk.ts:136·149·184` getUserByOpenId·isSessionValid)에 **읽기 시한 1초**(공통 `withReadDeadline`). 시한 초과·장애 오류면: 공개 프로시저는 비로그인(user=null)으로 계속, 보호 프로시저는 503 `DS_UNAVAILABLE`. bestEffortWrite(1초)는 그대로.
- 시험: ds.publicQuery.contextReadHang(유효 쿠키 + Firestore hang → legal.get 이 1.5초 안에 응답, user=null).

### 17-3. 5판 재검수 보정 (17-1·17-2 를 아래로 고침 — 이 절이 최우선)
- **주가 아닌 쪽 쓰기 = 무효·덮어쓰기(상시)**: 주 저장소만 진실이다. 주가 아닌 쪽에 들어온 쓰기(콘솔·직접 스크립트 등 펜스 밖)는 복제기가 탐지하는 즉시(§4 되울림 비교: S 주일 때 Firestore 이벤트 해시 ≠ PG 행 → `ds.violations`) **주 상태로 다시 덮어쓰고**(드레이너 재전송) 알림. F 주일 때 Supabase 직접 쓰기도 같다(대조기가 주 → 사본 수선). 그래서 전환 뒤 어느 시점의 콘솔 수정도 분기를 남기지 않는다(그 수정만 버려지고 기록된다). 사장님 콘솔 수정이 필요하면 지금 주 저장소 쪽에서 해야 한다는 안내를 운영 문서에.
- **전환 뒤 검사 실패 = 정식 되돌리기**: §17-1 의 ④(전환 직후) 실패 시 `F open=true` 가 아니라 **§3 되돌리기 절차 전체**(S 동결 → 대기 → 전건 대조·위반 0 → 레코드 n+2 로 primary:F → 해제)를 자동 실행. 되돌리기 자체가 실패하면 S 를 주로 둔 채 쓰기 동결 유지 + 즉시 알림(사람 판단) — 데이터는 S 에 온전.
- **로그인 확인 불가 표시**: createContext 의 읽기 시한 초과·장애 시 `user=null` 과 함께 `authUnavailable=true` 를 컨텍스트에 둔다. 보호 프로시저 미들웨어(protectedProcedure 계열 전부)는 `authUnavailable` 이면 UNAUTHORIZED 가 아니라 503 `DS_UNAVAILABLE`. 공개 프로시저는 비로그인으로 계속. 시험: ds.publicQuery.contextReadHang 에 '같은 쿠키로 보호 프로시저 호출 → 503' 추가.
- **폐기 정리(문서 전체에 적용)**: `breakglass.mjs`·`ds_breakglass`·break-glass grant 관련 서술·시험(ds.iam.breakglassExpires, ds.iam.breakglassRefusedWhenSupabasePrimary)·DS36 의 breakglass 산출물·DS39 의 '활성 grant 0' 선행조건·§2-2 허용 주체의 '유효한 break-glass 시한 안의 사장님' 은 **모두 무효**. iam-audit 허용 주체 = 앱·복제 2개뿐. 대체 시험 = ds.switch.iamChangedMidFreezeAbort·ds.repl.nonPrimaryWriteOverwritten(콘솔 수정 → 덮어쓰기·violations 1). 계약서는 이 절 기준으로 쓴다.

### 17-4. 남은 위험(수용) — 설계 확정 2026-10-21
- 미승인 계정에 Firestore 쓰기 권한이 붙는 것은 이중화 이전부터 있는 IAM 위생 문제다(지금도 그 계정은 주 저장소에 쓸 수 있다). 대응: iam-audit 를 **매일**(대조와 같은 Actions) 돌려 허용 주체(앱·복제 2개) 밖 쓰기 주체가 보이면 즉시 알림 + 전환 도구 잠금(해제 전 사람 확인). 전환 중·직후 탐지 시에는 §17-3 정식 되돌리기 후에도 **전환 잠금 유지**·알림(권한 회수는 사람이 GCP 콘솔에서 — 자동 IAM 회수는 하지 않음). 시험 ds.iam.dailyAuditAlertsAndLocksSwitch.
- 코덱스 검수 5회(1판~5판 보정) 경과: 1판 12건 + 이후 신규 지적 해결, 이 항목만 위험 수용으로 확정. 이후 세부 결함은 단계 계약별 코덱스 사전 검수에서 걸러낸다.

### 17-5. 단계 조정: Functions 에뮬레이터는 DS1 이 아니라 DS8(functions/ 생성 단계)에서 레인에 붙인다.
