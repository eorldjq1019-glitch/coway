> 판정 기준(사장님 10-21): "한쪽만 주로 쓰는 게 아니라 언제든 갈아탈 수 있게 호환해 놓자." Firebase(Blaze) 지금 주, Supabase 상시 동일 사본, 스위치로 언제든 주 교체, Firebase 장애 시 손님 데이터 0 손실·사이트 계속, 로그인은 Firebase.

# 코웨이 저장소 설계 2판 — 양쪽 호환(언제든 주 교체) SPEC_v2 · 2026-10-21

> C4 Level 2 (Container) — 고객 앱·파트너스 앱 / Firestore(주) / Supabase(사본·접수함) / Redis / Cloud Functions(복제)
> 1판 `SPEC.md` 는 코덱스 반려(치명 4·높음 7·중간 1)로 그대로 둔다. 이 판이 대체한다. 지적 대조는 §16.
> 사장님 결정(10-21): ① 범위 = **지금 끝까지 한 번에**(손님 데이터 0 손실 + Supabase 주 모드 전체 + 역복제 + 전환·되돌리기 리허설) ② **Cloud Functions 사용 승인**.
> 4판(`docs/design/supabase-unify/SPEC.md`, 10-18)의 SU0~SU3 은 완료·재사용. SU4~SU32 내용은 §13 DS 단계로 재배치.
> **(미확인)** = 확인 안 함, 추측 금지. 완료 판정은 하네스(`npm run harness`, 파트너스 `check·test·build`)와 에뮬레이터 레인(§12)만 인정.

## 0. 확인된 사실 (main ed9181b 기준)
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

## 1. 결정 요약
| # | 질문 | 결정 | 버린 안 |
|---|---|---|---|
| 1 | 누가 주인가 | 두 저장소 안의 **제어 레코드**(§2) | 환경변수+재배포(두 주인 — 코덱스 치명2) |
| 2 | 주가 아닌 쪽 쓰기 | 모든 쓰기가 주 트랜잭션 안에서 제어 레코드 검사(펜스), 아니면 원자 거부 | 앱 캐시 판단만 |
| 3 | 복제 | 정방향 = Functions Firestore 트리거, 역방향 = PG 트리거 → outbox → 드레이너. 둘 다 **상태 재조회** 후 버전 비교 | 이벤트 내용 그대로·양쪽 동기 쓰기 |
| 4 | Supabase 주 모드 | 도메인 repo 마다 fs·pg 구현 + 양방향 매퍼, 호출부는 repo 만(SU7~24 포함) | 호환 어댑터 하나(3판 반려) |
| 5 | 장애 중 손님 쓰기 | 공개 쓰기 31곳 기계 열거 → '접수함' 또는 '읽기 전용(안내)'(§7) | 상담 신청만(1판) |
| 6 | 장애 중 주 교체 | **안 함.** 주 장애 = 접수함 + 사본 읽기, 교체는 양쪽 건강할 때 계획 전환만 | 강제 승격 |
| 7 | 로그인 | Firebase Auth + 인증 비밀(authSecrets·sessions) Firestore 고정·복제 제외 | 인증 비밀 복제 |

## 2. 제어 레코드·펜스 (스위치)
- 레코드: PG `fs.meta` key `control`(`meta.sql:8` epoch 줄 확장), Firestore `_ds/control`. 값 `{n, primary, open, frozenAtUs, protocol}`.
- 쓰기 허용 = 그 저장소 레코드가 `primary == 자기 && open && protocol == DS_PROTOCOL`, **같은 트랜잭션 안** 검사.
  - PG: `assertWritable`(`epoch.ts:24`) `FOR SHARE` 확장 — 레코드 `UPDATE` 가 진행 중 쓰기를 기다려 전역 배리어.
  - Firestore: `fsGuardedTx`·`fsGuardedBatch` 가 `tx.get(_ds/control)` 후 쓴다(직렬화 가능 → 옛 open 을 읽은 트랜잭션은 변경 뒤 커밋 불가). 일괄 쓰기도 트랜잭션으로(읽기 1 + 쓰기 ≤500, 상한 현황 (미확인) → DS4 실측).
- `MIGRATION_EPOCH` 비교 → `DS_PROTOCOL` 비교. 구버전 빌드는 protocol 달라 원자 차단.
- 앱은 n 큰 쪽 레코드 5초 캐시, 거부되면 재조회 후 1회 재시도(정확성은 펜스).
- **기동 거부**: 상수 `SUPABASE_PRIMARY_READY=false`(DS40 리허설 통과 커밋에서만 true). 레코드 supabase + false → health 503 `DS_NOT_READY`. 전환 도구도 상수와 `docs/design/dual-store/evidence/readiness.json` 없이는 supabase 로 안 바꿈. `DATA_PRIMARY` 환경변수는 health 대조·경고용.
- 펜스 밖: 복제기(전용 역할, 상대가 주일 때만 씀)와 접수함 행.
- health(두 앱): primary·n·open·protocol·release·복제 지연·접수함 대기 수.

## 3. 전환·되돌리기 (`scripts/ds/switch.mjs`, F=구 주, S=신 주)
1. 사전검사: 두 저장소 건강·차단기 닫힘·두 앱 같은 release·protocol·접수함 대기 0·복제 지연 p99 < 5초·대조(§10) 최근 0.
2. 동결: F 레코드 `open=false` 커밋 = 배리어 T_f. 관리자 쓰기 503 "전환 중(약 3분)", 손님 접수함 종류는 S 접수함으로 계속(손님 중단 0).
3. 대기: T_f + 60초.
4. 검증(전부 0, 아니면 F `open=true` 로 중단): ① 113개 전건 경로·원본 버전·데이터 해시 ② 동결 위반(updateTime > T_f 문서) ③ 그룹 불변식(§5) ④ 복제기 미처리·재시도 대기.
5. 전환: S `{n+1, primary:S, open:true}` → F `{n+1, primary:S, open:false}`.
6. 해제 후: 역방향 복제 시작, S 접수함 재생, 시험 쓰기 재조회, `evidence/switch-<n>.json`.
- 되돌리기 S→F: 같은 절차, 방향만 반대. RPO 0.

## 4. 복제 — 버전·삭제·순서
- **정방향**: Functions 2세대 `onDocumentWritten`, 매니페스트로 트리거 생성(루트 102·하위 11, `**` 지원 (미확인)). 경로만 쓰고 `doc.get()` 재조회 → 있으면 v=`(n, updateTime µs)`, 없으면 툼스톤 v=`(n, readTime µs)`. 정책(§11) 제외 후 매퍼로 행 → PG 한 트랜잭션 `pg_advisory_xact_lock(hash(path))` → 현재 행·`ds.tombstones` 와 비교해 **큰 쪽만** 반영, `SET LOCAL ds.replicator='on'`.
- **역방향**: 관리 표 `AFTER I/U/D` 트리거 → `ds.outbox(path, op, n, v=nextval('ds.ver'))`(replicator 면 건너뜀, 경로별 단조). 드레이너는 경로별 최신 1건: PG 재조회 → Firestore 트랜잭션에서 `_dsv/{sha(path)}` 의 v 보다 클 때만 쓰기·삭제 + `_dsv` 갱신. 실행 = 커밋 뒤 `waitUntil` 1회 + Cloud Scheduler 1분.
- 되울림: S 주일 때 Firestore 이벤트는 PG 행 해시와 비교만 — 다르면 `ds.violations` + 알림.
- 동률: 같은 v·다른 해시 → `ds.conflicts` + 알림(버그 탐지).
- ABA: 재생성은 updateTime > 툼스톤이라 이김. 지연 이벤트도 재조회라 무해.
- 툼스톤 35일 = R2 백업 30일 + 5일(백업 복원 뒤 '삭제됨'·'빠짐' 구분용, 정확성은 재조회에 기댐). Eventarc 재시도 기간 (미확인) 보다 김.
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
- 열거(DS3 `scripts/ds/scan-public-writes.mjs`, 게이트 `ds-public-writes`): ① 두 앱 `server/**/*.ts`(시험 제외)에서 `publicProcedure` 와 별칭(`const X = publicProcedure` 추적) 뒤 `.mutation(` ② `app.(post|put|patch|delete)(`. 결과 = `docs/design/dual-store/public-writes.json`, 분류 없는 새 항목 FAIL. 10-21 실측 tRPC 21 + express 10 = 31.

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
- 접수함 14종(1·2·3·6·7·8·9·10·11·12·18·20·22·23). 읽기 전용 = 503 `{ok:false, retryable:true, code:"DS_READONLY", messageKey}` + 8 로케일 안내.
- 시간 예산(요청 20초): 남은 시간 ≥ 9초면 주 호출 강제 시한 4초, 미만·차단기 열림이면 곧장 접수함(쓰기 시한 4초). 주 호출의 **업무 오류 허용 목록** 외(hang·reset·gRPC 2/13·미분류) 전부 접수함. 1판 오류 코드 판정 폐기. 결과 모름 커밋은 같은 키라 재생 때 '있음·해시 같음'.
- ACK: 200 `{ok:true, id:idempotencyKey, mode:"primary"|"inbox", receivedAt}` 는 커밋 뒤에만, 둘 다 실패면 503 `DS_UNAVAILABLE`.
- 클라이언트(두 앱 복사본 훅): 제출마다 UUID 키를 sessionStorage 에(ACK 까지), 네트워크 오류·5xx·25초 무응답이면 같은 키로 2·5·10초 최대 3회, 입력값 유지.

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
- 메모리 60초 → Redis 5분(실패 시 24시간 보관본) → 주 repo. 주 장애면 **주가 아닌 쪽 repo 읽기**(공개 목록만, DS33) + '기준 시각'.
- 정적 빌드 폴백(4판 §6·SU32) 그대로. 관리자 화면: 주 장애 중 쓰기 503, 읽기는 사본 미사용.

## 10. 대조·비용
- 등급(`scripts/db/ds-policy.json`, 113 키, 게이트 `ds-policy`):
  - **A** 보안·금전·손님 접수(consultationRequests·activities·messages·estimates·quotes·intakePackets·sensitiveEnvelopes·appointments·satisfactionSurveys·storeReviews·leadSurveys·users·auditLogs·privacyRequests·privacy_consents·leadGuards·settlements·partnerSettlements·rewardAdjustments·rewardContractNos·referralCodes·referralUsages·attributionDisputes·settlement_disputes·partnerBankAccounts·partner_documents): 매일 전건 해시, 1건이면 FAIL·알림.
  - **B** 운영·카탈로그·설정: 매일 증분(커서 > 지난 커서 − 10분) + 주 1회 전건. 1건 재복사·경고, 같은 경로 2회 연속 FAIL.
  - **C** 로그·분석·캐시: 매일 `count()` + 주 1회 전건, 0.1% 넘으면 경고.
  - 정확한 목록은 DS2 가 113개마다 확정.
- 수선은 항상 주 → 사본.
- 월 비용: DS2 `scripts/ds/census.mjs` 가 컬렉션별 count()·최근 7일 쓰기량으로 `evidence/census.json`. 정방향 = W×(재조회 1 + 함수 1), 역방향 = W×(Firestore 쓰기 2 + 읽기 1), 대조 = N_A + N_B/7 + 증분 + N_C/1000·일, 전환 1회 = N_total. 단가·무료 구간 공식 표 재확인 (미확인). 상한(§15-4) 50% 넘으면 B 전건 2주 1회 안 보고(A 는 안 줄임).
- Supabase 용량: census 대비 무료 500MB → §15-3.

## 11. 민감 데이터
- 복제 제외: `users.mfa` → `authSecrets/{openId}` 이관(DS5, dry-run → 이관 → 삭제), `users/*/sessions`. Firestore 고정, 사본에 있으면 FAIL.
- 암호문 그대로: sensitiveEnvelopes·partnerBankAccounts·enc:v1 필드·appointments 암호 필드. 앱 암호 키는 Vercel 에만, Functions 는 DB 자격만(Secret Manager 1개). intakePackets 평문 여부 (미확인) → DS36.
- Supabase 권한: ds·도메인 스키마 `revoke all from anon, authenticated`, RLS on·정책 0, 역할 `ds_app`·`ds_replicator`·`ds_audit_ro`. 점검 쿼리는 하네스.
- WORM: auditLogs 사본 `BEFORE UPDATE/DELETE` 거부(예외: ds_replicator 의 보관 삭제 추종, R2 사본·원장 있을 때만).
- 파기: 주 삭제 → 복제 삭제, 접수함 30일, `privacy_deletions` 원장 범위 = 두 저장소 + 접수함 + Redis, 법정 보류(`retention.ts:100`) 두 구현 동일.
- 국외 이전·위탁: 지역 (미확인) → DS2 기록, 처리방침 초안 → §15-2.

## 12. 시험 — 에뮬레이터 장애 주입 레인
- DS1 `npm run lane:ds` = Firestore·Functions 에뮬레이터 + 로컬 PG + TCP 장애 프록시(hang·reset·지연·끊기) + 두 앱. 기존 레인(화면 28·시나리오 133·연동 19)은 F 주·S 주 각각 통과.
- 펜스·기동: ds.fence.deploySkew · ds.fence.barrierFs · ds.fence.barrierPg · ds.boot.supabaseRefused
- 복제: ds.repl.reorderDupDelay · ds.repl.aba · ds.repl.tie · ds.repl.tombstoneLate · ds.repl.echo · ds.repl.manifest.<컬렉션>.<create|update|delete|sub>.<f2s|s2f>
- 접수함: ds.inbox.<kind>.<fsDown|pgDown>(14×2) · ds.inbox.hang · ds.inbox.reset · ds.inbox.unclassifiedError · ds.inbox.unknownOutcome · ds.inbox.sameKeyDiffBody · ds.inbox.clientRetrySameKey · ds.readonly.notice
- 재생: ds.replay.leaseSteal · ds.replay.heartbeat · ds.replay.crash6 · ds.replay.perTargetOrder · ds.replay.effectsOnce · ds.referral.outageAttribution
- 전환: ds.switch.freezeBarrier · ds.switch.batch500MidFreeze · ds.switch.quoteTxMidFreeze · ds.switch.strayWriteAbort · ds.switch.roundTrip · ds.switch.skewedApps
- 부하: ds.load.10ps10m · ds.load.longDelay
- 개인정보: ds.privacy.deletePropagation · ds.privacy.authSecretsNotReplicated · ds.worm.auditReplicaImmutable · ds.privacy.rlsDenyAnon
- RPO=0 증거 = `evidence/switch-<n>.json` + `evidence/lane-<커밋>.json`. DS39·DS40 선행조건.

## 13. 단계 계약 DS1~DS41 (각 1~3시간, 물결 = 동시 묶음, agy 동시 4)
- 공통 verify: 고객 `HARNESS_SKIP_FACTS=1 npm run harness` + 파트너스 `npm run check && npm run test && npm run build` + 표의 시험(`npm run lane:ds -- -t <이름>`). owns 는 명령으로 열거·개수 대조. 커밋까지.

| 단계 | 물결 | 내용 | 의존 | 완료 판정 |
|---|---|---|---|---|
| DS1 | W0 | 장애 주입 레인 틀 | — | 프록시 자체 시험, 빈 레인 = FAIL |
| DS2 | W0 | ds-policy.json(113) + 게이트 + census.mjs | — | 키 1개 빼면 FAIL, census 113행·월 비용 표 |
| DS3 | W0 | scan-public-writes.mjs + public-writes.json + 허용 목록 별칭 구멍·죽은 항목 정리 | — | 별칭·새 POST 심으면 FAIL, 31행 |
| DS4 | W0 | 제어 레코드·펜스·DS_PROTOCOL·fsGuardedTx/Batch·기동 거부·health | — | ds.fence.*·ds.boot.supabaseRefused |
| DS5 | W1 | authSecrets 이관·sessions 제외·Supabase 권한 기본값 | DS2 | MFA 시험, authSecretsNotReplicated·rlsDenyAnon |
| DS6 | W1 | 접수함 v2(두 앱 복사본): DDL·insert-compare·ACK·시간 예산·허용 목록 | DS4 | ds.inbox.hang·reset·unclassifiedError·unknownOutcome·sameKeyDiffBody, ds-copy-parity |
| DS7 | W1 | 재생기 v2: 조건 조회·lease gen·heartbeat·fence·대상별 순서·effect ID | DS4 | ds.replay.* |
| DS8 | W1 | functions/ 패키지·트리거 생성기·재조회 워커·버전·툼스톤·동률·violations | DS2·DS4 | ds.repl.reorderDupDelay·aba·tie·tombstoneLate |
| DS9 | W2 | 손님 쓰기 A: lead·partner_application·agent_lead·agent_confirm·review | DS6·DS7 | ds.inbox.{5종}, ds.referral.outageAttribution |
| DS10 | W2 | 손님 쓰기 B: portal_message·reschedule·reissue·cancel_request·deletion_request | DS6·DS7 | ds.inbox.{5종} |
| DS11 | W2 | 손님 쓰기 C: intake_packet·sensitive·satisfaction·lead_survey + 읽기 전용·생략 17곳 | DS6·DS7 | ds.inbox.{4종}, ds.readonly.notice |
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
| DS31 | W7 | 역복제: PG 트리거·outbox·tombstones·드레이너·_dsv·되울림 억제 | DS8·DS14~21 | ds.repl.echo + 역방향 reorder·aba·tie |
| DS32 | W7 | 정방향 정석 62 매퍼 + invariants.mjs | DS8·DS14~21 | manifest 113×4×2, 불변식 빈 줄 0 |
| DS33 | W8 | 공개 읽기·사본 읽기·정적 폴백(SU15·SU32) | DS14~21 | 장애 중 홈·제품 200 + 기준 시각 |
| DS34 | W8 | 대조기(등급·증분·count·동결 위반·수선·Actions·알림) | DS32 | 심기 → 0·재실행 0, A 1건 FAIL |
| DS35 | W8 | switch.mjs·되돌리기·증거 JSON | DS31·DS32·DS34 | ds.switch.* |
| DS36 | W8 | 개인정보: 민감 점검·파기 전파·접수함 파기·처리방침 초안 | DS5·DS8 | deletePropagation, 권한 점검 0행 |
| DS37 | W9 | 배선·QA 두 모드(SU25·SU26) | DS22~33 | 기존 레인 3종 F·S 각각 0 |
| DS38 | W9 | 부하·장기 지연 + 비용 실측 | DS35·DS37 | ds.load.*, 실측 ≤ 전망 × 1.5 |
| DS39 | W10 | 운영 배포(Functions·DDL·권한) + 초기 적재 → 3일 관찰 | DS38 + §15-3 | 적재 직후 0, 3일 A 0 |
| DS40 | W11 | 운영 전환 리허설 F→S→F → readiness.json·READY=true | DS39 + §15-1 | switch 증거 2개 0, 접수함 재생 |
| DS41 | W12 | 옛 장치 정리 | DS40 + 7일 0 | 참조 0, 두 모드 |
- 병렬: W0(1~4)·W1(5~8)·W2(9~12)·W3(13~16)·W4(17~20)·W5(21~24)·W6(25~28)·W7(29~32)·W8(33~36)·W9(37·38), W10~12 하나씩.

## 14. 예상 기간
- 물결당 2~3시간 × W0~W9 = 작업 약 25~30시간(agy 약 80시간). W10 배포·적재 2시간 + 관찰 3일 + W11 리허설 2~3시간 → 리허설 완료까지 약 7~8일(하루 8시간 디스패치 기준). W12 정리는 그 뒤 7일.

## 15. 사장님 결정
1. 운영 전환 리허설 시각(DS40, F→S→F 2회, 회당 관리자 쓰기 약 3분 정지·손님 접수 계속). 권장 평일 16:00 KST 이후.
2. 처리방침 개정 게시(DS36 초안).
3. Supabase Pro 전환 시점(월 $25). 권장 DS39 전.
4. 복제 경로 월 비용 상한. 권장 월 3만 원.
5. 장애 중 분석 기록 생략. 권장 생략.
6. 장애 중 강제 승격 안 함. 권장 안 함.

## 16. 코덱스 지적 대조
| # | 지적 | 해결 절 |
|---|---|---|
| 1 | Supabase 주 모드 범위 밖(치명) | §6, DS13~32·37·40, §2 기동 거부 |
| 2 | 전환 순서(치명) | §1-1·2, §2 펜스, §3 |
| 3 | 버전·삭제·동률·ABA·툼스톤(높음) | §4 |
| 4 | 다문서 트랜잭션·500건(높음) | §5, §12 |
| 5 | 공개 mutation 누락(치명) | §7, DS3·9~11 |
| 6 | 추천 코드 귀속(높음) | §8 |
| 7 | 큐 ID·hash(높음) | §8 |
| 8 | lease·fencing·부수효과(높음) | §8 |
| 9 | 시간 예산·재시도·ACK(높음) | §7 |
| 10 | 113개 검증·양방향·부하·RPO(높음) | §12, DS39·40 |
| 11 | 민감 데이터(높음) | §11, §15-2 |
| 12 | 비용·증분·등급(중간) | §10, §15-4 |
