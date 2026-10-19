> 판정 기준(사장님 취지, 10-18 재확정): "실사용 전이니 한 번에 파이어베이스 의존을 정리하고 Supabase 를 주 DB 로. 손님 데이터 0 손실 + 사이트 계속 동작 + 유입이 몰려도 버틸 것 + 싸게."

# SPEC — 코웨이 저장소 통일 기능명세 · 4판 · 2026-10-18

> 짝 문서 `PRD.md`(4판). 코드 근거 main `7993943` 실측 + 정적 분류기(§2) 결과. **(미확인)** = 확인 안 함, 추측 금지.
> 4판 변경(사장님과 구조 재확정 10-18): ① 3판 "Firestore 호환 어댑터로 전부" → **기계 분류로 정석 저장소 52(Supabase 정식 표 51 + Firebase 비상 큐 1) / 단순 문서 어댑터 56**. ② Firebase 는 로그인 + **독립 비상 큐 `degradedLeads` 하나만** — 보관소·예비 사본은 폐기(`ARCH_v4.md` 대체됨, 코덱스 v4 불합격). ③ 부하는 몰아붓는 시험 대신 **용량 계산서**(부록 A, 전체 개발 완료 뒤 1회).
> 4판 보강(코덱스 4판 검수 "FAIL 조건 추가 후 승인"): 트랜잭션 의미 원장(§3-1), 단순 어댑터 우회 차단(§4), 비상 큐 크래시 지점 전부(§7), 두 앱 공유 migration epoch·release ID(§8), 정적 빌드 폴백(§6) — 필수 FAIL 은 §12-1.
> 3판에서 그대로 가져온 것: 쓰기 잠금 이관, 시각 µs 계약, 연결·요청 시한, 필수 FAIL 조건(이관 해시·rehash·외부 부작용·no-firestore 범위·실 PG 경주·리허설·컷오버 — §12-1 에 옮겨 적음. 3판 본문은 커밋 `a7cc766`).

## 0. 결정 요약
| # | 질문 | 결정 | 이유 | 버린 대안 |
|---|---|---|---|---|
| 1 | 저장 계층 | Supabase 주 DB / Redis 공개 캐시 / R2 암호화 일일 전체 덤프 + 주기 복원 검증 / Firebase = Auth + 비상 큐 | 저장소마다 역할이 하나라 겹치는 사본이 없다 → 파기·검색·중복 문제가 원리적으로 안 생긴다 | Firebase 보관소·매일 예비 사본(ARCH_v4): 무료 쓰기 2만/일은 초당 10건이면 33분에 소진, 예비본은 1일 유실이라 0 손실과 충돌, 두 곳 파기·검색 중복 |
| 2 | 갈아끼우는 경계 | 기계 분류(§2): 정석 기능을 하나라도 쓰면 정석 저장소, 아니면 단순 문서 어댑터 | 사람이 고른 목록(ARCH_v4 "60여 개")은 storeCategories·auditLogs 등 6곳을 틀렸다(코덱스 v4) | 전부 호환 어댑터(3판 — 흉내 표면이 커 의미 차이 위험) / 전부 정식 표(몇 주) |
| 3 | 정석 트랜잭션 | READ COMMITTED + `select … for update` + DB 제약(유일·배타·검사) + `version`(시퀀스) 낙관 잠금. 제약으로 못 막는 다행 불변식만 SERIALIZABLE | 팬텀·중복을 DB 가 막는다(예약 겹침 = exclusion constraint, 중복 접수 = unique) | 전부 SERIALIZABLE(3판 — 호환층이라 74곳을 감사할 수 없던 때의 선택) |
| 4 | 연결 | pg 풀 인스턴스당 1 → Supavisor 6543, `attachDatabasePool`, 요청 시한 20초 | 3판 §1 그대로(코덱스가 공식 권고와 맞다고 확인) | — |
| 5 | 공개 읽기 | 메모리 60초 → Redis 5분(실패 시 24시간 보관본) → 주 DB. **`public_snapshots` 폐기**, 로더 단일 비행·무효화 합치기 | 주 DB 가 Supabase 면 같은 DB 안의 사본은 지연·코드만 늘린다 | 사본 유지(미스 때 사본 → 로더 2단, `publicReadCache.ts:105`) |
| 6 | 비상 큐 | Supabase 장애·쓰기 잠금 중 상담 신청만 Firestore `degradedLeads` 에 받고 복구 뒤 정확히 한 번 재생. `failover_leads` 폐기 | 비상 경로는 다른 회사 장애 영역이어야 한다 | `failover_leads` 유지(3판 — 주 DB 와 같은 Supabase) |
| 7 | 이관 | 15분 쓰기 잠금 → 최종 덤프 → 매퍼로 적재 → 시각 포함 전건 해시 → 원본 재해시 → 해제 | 3판 그대로 | 무중단 2차 복사(삭제 부활) |
| 8 | 부하 | 전체 개발 완료 뒤 용량 계산서 1회 — 실 PG 는 단건 측정만 | 사장님 10-18 | Preview 1,000 동시 시험 |
| 9 | 인증 | Firebase Auth 유지, users·세션·MFA 데이터만 Supabase | 사장님 10-17 | Supabase Auth |

## 1. 저장 계층·요금제
| 저장소 | 역할 | 무료 구간 | 실사용(Pro) |
|---|---|---|---|
| Supabase Postgres | 주 DB — 정석 표 54 + 단순 문서 표 `fs.docs` | DB 500MB·1주 무활동 일시정지·자동 백업 없음·작은 컴퓨트 | Pro + 컴퓨트는 부록 A 로 Micro/Small 결정, 일일 백업 7일 |
| Redis(Upstash) | 공개 화면 캐시·분산 락·레이트리밋(기존) | 그대로 | 그대로 |
| R2 | 암호화 일일 전체 덤프 + 주기 복원 검증 + 보관 수명 규칙 + 파기 원장 사본(§9) | **유일한 백업** | Supabase 백업과 이중 |
| Firebase | Auth + 비상 큐 `degradedLeads` 만 | Spark(쓰기 2만/일) | 비상 큐 한도 해제 위해 Blaze(종량) 권장 |
- 코드는 요금제와 무관하게 같다. 무료 구간 장치: DB 크기 매일 측정(`pg_database_size`) → 50%·80% 알림, 일시정지 방지는 기존 10분 크론의 DB 왕복으로 충분(health 에 실제 쿼리).
- Pro 전환 체크리스트(사장님): Supabase Pro + 컴퓨트 크기(부록 A) / Vercel Pro(Hobby 는 상업 사용 불가 (미확인 — 약관 재확인)) / Firebase Blaze / R2 보관 수명 확인 / 용량 알림 기준 갱신.
- 장기 보관(옛 기록 분리)은 **이번 범위 밖** — 필요해지면 R2 파티션 파일 + Supabase 색인표(PRD "다음 단계").

## 2. C 경계 — 기계 분류 (질문: 무엇을 정석으로 짓나)
- 규칙: 컬렉션마다 두 앱 런타임 코드(`server`·`shared`·`api`, 시험 제외)에서 **runTransaction·tx.*·create·FieldValue(increment·arrayUnion·arrayRemove·delete·serverTimestamp)·startAfter 커서·collectionGroup·getAll·count** 사용을 정적 추출한다. 하나라도 쓰면 **정석**, 아무것도 안 쓰면 **단순**.
- 도구: TypeScript AST 로 함수 단위 분석 → 기능이 걸린 대상 컬렉션을 호출 사슬·지역 변수·문장으로 정밀 귀속, 실패 시 함수 전체에 보수적으로 귀속. 상수(`CONSULTATIONS` 등)·참조 도우미(`consultationDoc`·`activitiesOf`)·경로 템플릿을 해석한다.
  동적 이름 6곳은 손으로 풀었다: `linkRevokeRunner.ts:65·142`(consultationRequests·partnerPortalTokens, 커서), `retentionScope.ts:86`(intakePackets·sensitiveEnvelopes), `storeSeed.ts:95·112`(storeCategories·storeReviews, create), `metrics.ts:44`(기능 없음).
  수동 정정 1건: `retention_runs` 는 `retention.ts:80` FieldValue.delete 가 같은 함수의 consultationRequests 에 걸린 것이라 단순.
- 결과: 런타임 컬렉션 **113개 = 루트 102 + 하위 11**(ⁿ). (10-18 CAP1 추가: capacityAlerts·capacityState·capacityWebhookSeen, 10-19 AGT1b 추가: agentSmsBudget, 10-19 HED2a 추가: homeLayoutRevisions — 홈 설정 불변 판본). 이전 "107" 은 하위 ID 리터럴이 섞인 grep 수였다. 시험 전용 `_qa_lane`(integration.setup) 은 제외. ᴾ = 파트너스도 쓴다(19개).
- **정석 58**(그중 `degradedLeads` 는 Firebase 비상 큐로 남아 Supabase 정석 표는 57) / **단순 55**. 코덱스가 짚은 storeCategories·storeBanners·operatorNotifications(notifications)·auditLogs·aiJobs·appointments 는 모두 정석.
- 이 분류는 하네스 게이트 `fs-classify` 가 매번 다시 계산한다: 단순 컬렉션에 정석 기능이 생기면 FAIL(정석으로 올리라는 뜻), 표와 결과가 다르면 FAIL.

| 정석 | 근거(기능 파일:줄) | 정석 | 근거(기능 파일:줄) |
|---|---|---|---|
| activitiesⁿ | TX procedures/manualConsultation.ts:116 · create crmActivityOnce.ts:53 · FV.delete retentionScope.ts:123 | agentAttendances | TX crmActivityOnce.ts:39 · inc agentDailyStats.ts:10 |
| agentConfirmEffects | 에이전트 접수 고객 확인 마커(확인 tx 안 create, 호출별 callId) | agentSmsBudget | 에이전트 확인 문자 일일 발송 예산 카운터(TX agentConfirmSms.ts) |
| aiJobs | TX aiJobClaim.ts:13 | appNotificationsᴾ | TX partnerOnboarding.ts:58 · create partnerOnboarding.ts:70 |
| appointments | TX appointments.ts:67 · create appointments.ts:102 · FV.delete retentionScope.ts:104 | auditLogs | TX procedures/updateConsultationRequest.ts:43 · create consultationGuards.ts:70 · cursor auditLogArchive.ts:70 |
| capacityAlerts | TX capacityAlerts.ts:36 | capacityState | TX vercelSpendWebhook.ts:72 |
| capacityWebhookSeen | create vercelSpendWebhook.ts:60 | clientErrors | inc clientErrors.ts:65 |
| consultationEventsᴾ | FV.delete retentionScope.ts:146 | consultationNotesᴾ | FV.delete retentionScope.ts:141 |
| consultationRequestsᴾ | TX crmActivityOnce.ts:39 · create autoAssign.ts:110 · inc autoAssign.dedup.ts:47 외 5 | cron_leases | TX cronLease.ts:27 |
| degradedLeads(Firebase 유지) | create degradedLeads.ts:101 · serverTs degradedLeads.ts:97 | docCounters | TX counters.ts:26 · serverTs counters.ts:33 |
| estimatesⁿ | TX estimates.ts:51 · create estimates.ts:65 · FV.delete retentionScope.ts:134 | homeLayoutRevisions | TX db/homeLayoutStore.ts · create db/homeLayoutStore.ts |
| hqReportBlobs | TX hqReportBlob.ts:47 | — | — |
| intakePackets | TX intakePackets.ts:102 | leadGuards | TX autoAssign.dedup.ts:104 · create autoAssign.ts:109 · FV.delete retentionScope.ts:67 |
| leadSurveysᴾ | TX partnerSurveys.ts:14 · create partnerSurveys.ts:28 | markerClickEvents | serverTs catalogStats.ts:11 · count catalogStats.ts:50 |
| mediaAssets | serverTs catalogMediaAndTags.ts:31 | messageJobsᴾ | TX sms/smsSendService.ts:61 · create sms/smsSendService.ts:137 · inc partnerMessaging.ts:182 외 1 |
| messagesⁿ | create portalMessages.ts:96 · FV.delete retentionScope.ts:128 | messageTemplatesᴾ | create partnerMessaging.ts:30 |
| operatorNotificationsᴾ | TX approvalRequest.ts:17 · create approvalRequest.ts:29 · arrayUnion notifications.ts:103 외 1 | partnerPortalTokens | cursor linkRevokeRunner.ts:73(동적 col.colName) |
| partnerReviews | TX partnerOnboarding.ts:58 | partnerSettlements | TX rewardPayout.ts:120 · FV.delete rewardPayout.ts:49 · cursor partnerSettlements.ts:34 |
| pendingPricingⁿ | group pricingSchedule.ts:103 | productPositions | TX catalog.ts:49 · serverTs catalog.ts:78 |
| productRentalPlans | TX catalog.ts:49 | products | TX catalog.ts:25 · serverTs storeReviewSubmit.ts:91 |
| rate_guard | TX rateGuard.ts:97 | referralCodesᴾ | TX partnerReferrals.ts:55 · create partnerReferrals.ts:132 |
| referralUsagesᴾ | FV.delete retentionScope.ts:110 · count partnerReferrals.ts:153 | rewardAdjustments | TX rewardPayout.ts:120 |
| rewardContractNos | TX rewardLedger.ts:138 | satisfactionSurveys | FV.delete retentionScope.ts:96 |
| scaleAlerts | TX scaleAlertClaim.ts:24 | sceneAnchors | getAll sceneCategories.ts:58 |
| sceneProductOrders | serverTs catalogMediaAndTags.ts:102 | scheduledPublications | TX _core/publicationRecovery.ts:51 · FV.delete _core/publicationRecovery.ts:76 |
| sensitiveEnvelopes | FV.delete sensitiveEnvelopes.ts:50 · cursor sensitiveEnvelopes.ts:82 · getAll sensitiveEnvelopes.ts:184 | serverErrors | inc _core/monitoring.ts:74 |
| settlements | TX rewardLedger.ts:98 · FV.delete rewardPayout.ts:59 | sharedRentalPlans | count catalogStats.ts:52 |
| storeBanners | TX storeBanners.ts:130 | storeCategories | TX storeCategories.ts:124 · create storeCategories.ts:112 |
| storeReviews | create storeReviewSubmit.ts:100 · serverTs storeReviewSubmit.ts:91 | sync_failures | TX syncFailures.ts:28 · create syncFailures.ts:32 · count routers/leadSearch.ts:135 |
| usersᴾ | TX admin.userDocs.ts:9 · getAll userNameLookup.ts:34 | votes | count sharedPlans.ts:78 |

| 단순 | 대표 위치 | 단순 | 대표 위치 | 단순 | 대표 위치 | 단순 | 대표 위치 |
|---|---|---|---|---|---|---|---|
| analytics_eventsᴾ | analyticsEvents.ts:62 | attributionDisputes | partnerReferrals.ts:184 | businessAccounts | business.org.ts:74 | campaignsᴾ | partnerAnalytics.ts:114 |
| catalogTags | catalogMediaAndTags.ts:138 | compliance_flags | partnerCompliance.ts:80 | consultationQualityReviews | crm.ts:187 | consultationQuotes | crm.ts:157 |
| contentItemsᴾ | partnerContent.ts:51 | contractHandoffs | business.org.ts:100 | conversionExperiments | business.rules.ts:148 | cspReports | cspReports.ts:52 |
| customerNotificationJobs | crm.ts:127 | dailyStats | dailyAggregation.ts:85 | historyⁿ | legalDocs.ts:70 | installationAssessments | crm.ts:142 |
| integrationSyncJobs | business.org.ts:134 | legal_docs | legalDocs.ts:46 | llmCache | llmTranslateCache.ts:18 | llmUsages | llmUsage.ts:39 |
| onboardingProgressᴾ | partnerSurveys.ts:94 | operationalIncidents | business.ops.ts:32 | operationNotes | admin.notifications.ts:75 | organizationUnits | business.org.ts:15 |
| partner_documents | partnerDocs.ts:32 | partnerBankAccounts | partnerBankAccounts.ts:40 | partnerCampaigns | partnerCampaigns.ts:28 | partnerCareerCardsᴾ | partnerFrontendContent.ts:84 |
| partnerHeroSlidesᴾ | partnerFrontendContent.ts:51 | partnerLeads | scaleThresholds.ts:108 | partners | partnerPortal.ts:82 | priceHistoryⁿ | pricingHistory.ts:79 |
| pricing_rules_history | pricingHistory.ts:39 | privacy_consents | partnerCompliance.ts:44 | privacyRequests | crm.ts:172 | productCompatibilityRules | business.rules.ts:110 |
| promotionRules | business.rules.ts:68 | publicationVersions | admin.publications.ts:132 | quotesⁿ | adminQuotes.ts:86 | recoveryDrills | business.ops.ts:62 |
| retention_runs | retention.ts:147 | rowsⁿ | hqSettlement.ts:95 | savedFiltersⁿ | savedFilters.ts:18 | sceneCategories | sceneAnchors.ts:18 |
| scheduledPublicationRuns | admin.publications.ts:105 | sessionsⁿ | sessions.ts:16 | settlement_disputes | partnerSettlements.ts:164 | siteSettingsᴾ | partnerSettings.ts:11 |
| special_codes | routers/consultations.ts:47 | specialCodes | specialCodeStats.ts:38 | statusHistoryⁿ | statusHistory.ts:40 | system_feature_flags | featureFlags.ts:82 |
| system_meta | routers/leadSearch.ts:135 | systemConfigs | adminQuotes.ts:37 | systemConfigurations | admin.systemConfig.ts:95 | trackingEventsᴾ | partnerAnalytics.ts:51 |

(파일 경로는 `server/db/` 생략. 정석 표의 "외 N" 은 같은 컬렉션에 걸린 기능이 더 있다는 뜻.)

## 3. 정석 저장소 (도메인 repository + 정식 표)
- 도메인 묶음: **R1 상담**(consultationRequests·activities·estimates·messages·leadGuards·consultationActivities·consultationEvents·consultationNotes·satisfactionSurveys) / **R2 예약·접수**(appointments·intakePackets·sensitiveEnvelopes·agentAttendances) / **R3 직원·운영**(users·docCounters·cron_leases·rate_guard·aiJobs·hqReportBlobs·scheduledPublications) / **R4 정산·추천**(settlements·partnerSettlements·rewardAdjustments·rewardContractNos·referralCodes·referralUsages) / **R5a 카탈로그**(products·productRentalPlans·productPositions·pendingPricing·sceneAnchors·sceneProductOrders·mediaAssets) / **R5b 스토어**(storeCategories·storeBanners·storeReviews·sharedRentalPlans·votes·markerClickEvents) / **R6 알림·메시징**(operatorNotifications·appNotifications·messageJobs·messageTemplates·scaleAlerts·leadSurveys·partnerReviews·partnerPortalTokens) / **R7 감사·오류**(auditLogs·clientErrors·serverErrors·sync_failures).
- 위치 `server/repo/<도메인>/`: `schema.sql`(표·제약·색인) · `repo.ts`(함수 단위 API, 파일당 200줄 이하) · `mapper.ts`(Firestore 문서 ↔ 행) · 시험. 호출부는 Firestore 사슬 대신 repo 함수를 부른다.
- 표 규칙: PK = 기존 문서 ID(text — 멱등 키·링크 유지). 하위 컬렉션은 부모 키 열 + 인덱스(FK 는 두지 않는다 — Firestore 처럼 고아 허용, 파기 경로가 명시적으로 지움).
  **조회·정렬·제약에 쓰는 필드만 타입 열**(분류기가 뽑은 where·orderBy 필드), 나머지는 `doc jsonb`(§4 코덱). 공통 열 `create_us`·`update_us bigint`(µs), `version bigint default nextval('<표>_ver')`.
- 왕복 정확성: 타입 열은 값이 기대 형일 때만 뽑고(없음·null·다른 형은 `doc` 에 남김) `toDoc(row)` 가 원본 문서를 **바이트 단위 같은 정규 JSON** 으로 되살린다 → 이관 해시(§8)가 매퍼의 정답 검사다.
- 트랜잭션: `withTx(fn)` = READ COMMITTED + 고칠 행 `for update`. 불변식은 DB 제약: 중복 접수 `unique`(leadGuards 전화 해시+날짜), 예약 겹침 `exclude using gist (agent_id with =, tstzrange(start,end) with &&)`, 카운터는 `update … set n=n+1 returning n`.
  제약으로 못 막는 다행 검사는 SERIALIZABLE + 40001 재시도(요청 시한 안). 낙관 잠금은 `where version=$v` — 시퀀스라 삭제→재생성에서도 값이 다시 나오지 않는다(ABA 없음). `lastUpdateTime` 전제조건(`linkRevokeRunner.ts:106`·`syncFailures.ts:113`)은 version 으로 바꾼다.
- 멱등: Firestore `create` 의 "이미 있음(code 6)" 은 `insert … on conflict do nothing returning` 0행 → 기존 행 재조회로 바꾼다(`consultationCore.ts:177` 핵심).
- 외부 부작용: 트랜잭션 안 문자·외부 API·PostgREST 호출 0. 필요하면 같은 트랜잭션에서 `message_jobs`(발송 대기열, 이미 있는 개념)에 결정적 키로 넣고 커밋 뒤 보낸다.
- 콜백 안에서 단순 어댑터·다른 repo 를 부르면 `AsyncLocalStorage` 로 같은 연결에 싣는다(풀 1 교착 방지 — 3판 그대로).

### 3-1. 트랜잭션 의미 원장 (SU2 가 뼈대, SU7~SU14 가 채움 — 코덱스 4판 검수)
- 대상: 옛 코드의 `runTransaction` **74곳 전부**(고객 74·파트너스 0, main `7993943`). `scripts/db/extract-tx-sites.mjs` 가 파일:줄로 뽑는다. 정적 신호(10-18 실측): 트랜잭션 안 쿼리 읽기 8곳(팬텀 위험) · 트랜잭션 안 create 13곳(부재 행) · 같은 문서 읽고-쓰기 62곳 · 변수 경유라 도메인을 손으로 정할 곳 10곳.
- 원장 `server/repo/tx-ledger.json` 한 줄 = 옛 위치 · 새 repo 함수 · **불변식**(무엇이 깨지면 안 되나, 한 문장) · 읽는 행/조건(문서 키·쿼리 조건) · **보장 수단** ∈ {행 FOR UPDATE, unique, exclusion, check, advisory xact lock, SERIALIZABLE} · 경주 시험 이름.
- 규칙: 읽는 대상에 "아직 없을 수 있는 행" 이나 조건 쿼리(팬텀)가 있으면 **행 FOR UPDATE 만으로는 FAIL** — unique·exclusion 제약, 키 advisory lock, SERIALIZABLE 중 하나가 있어야 한다. 쓰기 스큐(두 행을 읽고 각자 다른 행을 씀)는 SERIALIZABLE 또는 두 행 모두 잠금.
- 게이트 `tx-ledger`: 74곳이 원장에 정확히 한 번씩 · 빈 칸 0 · 위 규칙 위반 0 · 줄마다 경주 시험이 실 PG 하네스에 있고 통과(팬텀·쓰기 스큐 시나리오 포함). 새로 생기는 `withTx` 도 원장에 줄이 있어야 한다.

## 4. 단순 문서 어댑터 (`fs.docs`)
- 대상: 단순 56. Firestore 체인 문법의 **부분집합**만 제공한다 → 호출부는 import 만 바뀐다: `collection·doc·get·set(merge)·update(점 경로)·delete·add·where(==·in·<·<=·>·>=·!=null)·orderBy·limit·select·batch`.
  `runTransaction·create·FieldValue·startAfter·count·getAll·collectionGroup` 은 **타입에 없다**(쓰면 tsc 실패) → 필요해지면 그 컬렉션을 정석으로 올린다(`fs-classify` 가 강제).
- 우회 차단: 타입에 없어도 `as any`·별칭(`const c = ref.create`)·동적 접근(`ref["create"]`, `ref[name]`)·구조 분해(`const { runTransaction } = db`)·`Reflect.get`·`.call/.apply` 로 부를 수 있다. 게이트 `fs-adapter-guard`(AST, SU2)가 어댑터를 import 한 파일에서 금지 이름(위 7개 + startAt·endAt·endBefore·aggregate·increment·arrayUnion·arrayRemove·serverTimestamp)의 속성·원소 접근, 문자열 리터럴이 아닌 계산 접근을 FAIL(예외는 파일:줄 허용 목록). 런타임에도 어댑터 객체에 그 메서드가 없어 즉시 오류. `--selftest` 가 6가지 우회 형태를 심어 전부 잡아야 한다.
- 표: 3판 §3 의 `fs.docs`(collection·parent_path·id·data jsonb·create_us·update_us, `partition by list (collection)` + DEFAULT, 하위 컬렉션 = parent_path). 삭제는 물리 삭제(전제조건 API 가 없어 ABA 문제 없음).
- 코덱(두 앱·이관 도구 공통): 시각 = `{"$ts": epoch µs 정수}`, 메타 `create_us/update_us bigint`, 정수는 ±2^53−1 안만, `$` 로 시작하는 키 거부, Timestamp own 필드 `_seconds`·`_nanoseconds`(`client/src/lib/listSort.ts:31`), 해시용 정규 JSON(키 정렬·숫자 최단). timestamptz·JS Date 로 받는 경로 금지.
- 쿼리: 값은 `$n` 파라미터, 필드 경로·컬렉션은 정규식 검증 후 SQL 글자. 정렬 끝 키 = id(오름차순 기본, 부등호 필드 우선) — 에뮬레이터 골든이 기준. `in` 30개·batch 500개 상한, 쓰기 잠금 중 쓰기 = code 14.
- 색인: 컬렉션 파티션마다 코드에서 뽑은 where·orderBy 필드 + `createdAt` 단일 필드 + `firestore.indexes.json` 복합(해당 컬렉션만). 생성기 `scripts/db/gen-fs-schema.mjs`.

## 5. 연결·시한 (3판 §1 요약)
- `new Pool({ max: FSDB_POOL_MAX ?? 1, idleTimeoutMillis: 5000, keepAlive: true, ssl: { ca, rejectUnauthorized: true } })` + `attachDatabasePool`. prepared statement 이름·세션 `SET`·LISTEN 금지.
- 요청 시한 20초(30 − 문장 상한 8 − 여유 2): 남은 1초 미만이면 새 문장 금지(code 4), 트랜잭션은 `SET LOCAL statement_timeout = min(8000, 남은−500)`, 재시도는 남은 2초 이상만. 역할 상한 `statement_timeout 8s`·`idle_in_transaction_session_timeout 10s`.
- 단독 읽기는 연결 오류 시 1회 재시도, 쓰기는 재시도 안 함(정석 트랜잭션은 COMMIT 전 오류만 재시도). 연결 예산은 부록 A ①.

## 6. 공개 읽기 경로 (지금 → 통일 후)
- 지금: 메모리 60초 → Redis 5분 → 미스면 Supabase `public_snapshots` 먼저(`publicReadCache.ts:105`) → Firestore 로더. 무효화는 로더를 즉시 실행(`publicRefresh.ts:39`), Redis 장애 땐 분산 락 없이 로더(`loadLock.ts:31`) → 몰리면 로더 폭주.
- 통일 후: 메모리 60초 → Redis 5분(실패 시 24시간 보관본, HOT7 그대로) → **주 DB 로더**. `public_snapshots` 읽기·쓰기·갱신 크론 삭제(SU-P1).
  로더는 키마다 단일 비행(Redis 락, Redis 장애 시 인스턴스 안 단일 비행 + 메모리 보관본 반환). 무효화는 키마다 2초 합치기(관리자 연속 저장 → 로더 1회).
- DB 도달 QPS 는 부록 A ③ 으로 계산한다(Redis 장애·콜드 캐시·무효화 폭주 경우 포함).
- **Supabase 장애 + Redis 에 아직 없는 키 / Supabase·Redis 동시 장애**: 메모리·Redis 에 값이 없으면 살릴 데이터가 없다 → **정적 빌드 폴백**(SU32).
  빌드 때 `export-static-snapshot.mjs`(이미 있음 — `shared/staticSnapshot.json`, 지금은 회사 정보·FAQ·가격대 108바이트)가 주 DB 에서 최소 공개 정보(회사·연락처·카테고리·대표 제품 이름·이미지·가격대·FAQ)를 뽑아 `index.html` 에 넣는다(DB 를 못 읽으면 직전 파일 유지).
  API 가 5xx·시한 초과이고 캐시도 없으면 클라이언트가 이 내장 정보로 첫 화면 + **비상 상담 접수 폼**(서버 → §7 비상 큐)을 보여 준다("일부 정보가 최신이 아닐 수 있습니다").
  시험: ① Supabase 끊고 Redis 키 비움 ② Supabase·Redis 둘 다 끊음 — 두 경우 모두 홈 첫 화면이 뜨고 비상 접수 1건이 큐에 들어가야 한다.

## 7. 비상 큐 — Firebase `degradedLeads` (유일하게 남는 Firestore 데이터)
- 언제 쓰나: 상담 신청 저장이 Supabase 에서 code 14·4(장애·시한 초과)나 쓰기 잠금으로 실패할 때만. 평소 Firestore 쓰기 0.
- 넣기: 문서 ID = 신청 멱등 키, `{payload_enc(기존 봉투 암호화), payload_hash(정규 JSON sha256), status:"pending", attempts:0}` 를 `create`. 이미 있으면 hash 가 같으면 같은 신청(성공 응답), 다르면 "충돌" 로 기록하고 거부(조용히 덮지 않음). 손님 화면에는 "접수됨". 고객·파트너스 두 앱 다(파트너 지원 신청).
- 재생(크론 10분 + 복구 직후 수동 1회, 주 DB 정상·epoch 열림일 때만 — 잠금·장애 중에는 lease·시도 횟수·실패 처리 0):
  ① Firestore 트랜잭션으로 lease — `pending` 이거나 `processing` 이면서 `lease_until < 지금`(만료 회수)일 때만 `processing · lease_owner=무작위 토큰 · lease_until=지금+2분 · attempts+1`.
  ② repo `createLead(키, payload)` = `insert … on conflict do nothing returning` → 0행이면 기존 행의 `source_payload_hash` 와 비교(같으면 이미 반영, 다르면 "충돌" 표시·사람 확인).
  ③ Firestore 트랜잭션으로 완료 — `lease_owner == 내 토큰` 일 때만 문서 삭제. 토큰이 다르면(만료 뒤 남이 회수) 아무것도 안 한다.
- 크래시 지점별 결과(전부 시험): 넣기 직후(손님 재시도 → 같은 hash → 1건) · lease 직후(만료 회수 → 재생) · Supabase 커밋 직후(만료 회수 → on conflict → 같은 hash → 완료) · 완료 직전(같음) · 재생 중 롤백(만료 회수 → 재생) · 두 작업자가 만료 시점에 겹침(한쪽만 완료) → 모두 **리드 1행·큐 0건**, 충돌만 큐에 남고 알림.
- 한도: 1건당 쓰기 2(create·lease) + 삭제 1. 무료 쓰기 2만/일 → 장애 중 약 1만 건/일까지. 실사용 땐 Blaze(§1).
- 리허설용은 `DEGRADED_LEADS_COLLECTION=degradedLeads_rehearsal`(운영 재생 크론이 리허설 건을 집지 않게). 모듈 위치 `server/emergency/degradedQueue.ts` — `firebase-admin/firestore` 를 import 해도 되는 유일한 런타임 파일(파트너스는 복사본 1개).

## 8. 이관·컷오버 (3판 §4 유지, 적재만 매퍼로)
- 도구 `scripts/fs-to-pg/`(D+14 삭제): `count`·`dump`(`useBigInt`, 안전 정수 밖이면 멈춤)·`load`(정석 = 도메인 매퍼, 단순 = fs.docs)·`verify`(문서별 정규 JSON 해시 = 데이터 + create_us + update_us, 정석은 `toDoc(row)` 로 되살려 비교)·`rehash`·`freeze on/off`.
- D-1 리허설: DDL → count → dump → `fs_rehearsal`·정석 표 리허설 스키마 적재 → verify → 두 앱 Preview(리허설 스키마·역할·비상 큐 컬렉션) → 장애 주입·`fs-explain-real`·연결 실측·롤백 연습·비상 큐 E2E.
- **공유 migration epoch(펜싱)**: `fs.meta('epoch') = {n, open}` 한 줄을 두 앱이 같이 본다. 빌드마다 상수 `MIGRATION_EPOCH`(이번 = 2). 모든 쓰기(repo `withTx`·어댑터 쓰기)는 같은 트랜잭션 안에서 `select … for share` 로 읽어 `n == MIGRATION_EPOCH && open` 일 때만 쓴다 — 아니면 code 14(구버전·잠금 원자 거부).
  epoch 를 바꾸는 `update` 는 진행 중인 쓰기가 끝나길 기다리므로, 바뀐 뒤엔 옛 값으로 쓰는 트랜잭션이 없다. 쓰기 잠금 = `open=false`(`freeze on/off` 가 이것). 다음 스키마 변경 때 n 을 올리면 옛 빌드는 저절로 막힌다.
  옛 Firestore 빌드는 Supabase 를 쓰지 않아 epoch 로 못 막는다 → 막는 수단은 배포 전환 + 함수 30초 상한 + rehash 증명 + **두 앱 release ID 확인**(`/api/health` 의 `VERCEL_GIT_COMMIT_SHA`, 파트너스 health 에도 추가).
- D 컷오버(16:00 KST 뒤, 사장님 승인): ① 두 앱 동시 배포(epoch `{n:2, open:false}`) → 60초 → 옛 배포 로그에 T_f+30초 뒤 요청 0 + 두 앱 release ID = 새 커밋 ② 최종 dump → load → verify → rehash ③ 모두 통과해야 `open=true` → 확인(health DB 왕복·홈·관리자 로그인·리드 목록·시험 리드 쓰기 재조회·계정 비활성화·잠금 중 비상 큐 건 정확히 한 번 재생).
- 되돌리기: 해제 전이면 이전 배포로(Firestore 는 잠금 시점 그대로, 손실 0). 해제 뒤면 이전 배포 + 컷오버 뒤 14일 동안 켜 두는 **변경 기록 트리거**(표·키·동작·시각, 내용 없음) 목록을 사람이 다시 입력. 14일 뒤 트리거 제거.
- 읽기 예산: 리허설 날 dump N, 컷오버 날 dump N + rehash N(하루 5만 안 — 넘으면 하루 Blaze).

## 9. 백업·복원·개인정보 파기
- 일일 백업(GitHub Actions 03:00 KST): Supabase 공식 절차대로 roles·schema·data 를 따로 덤프 → 압축·암호화(키는 GitHub 비밀값) → R2 `backups/YYYY/MM/DD/` + 표별 행 수·SHA256 목록. 매번 완결성 검사(파일 크기·표 목록·체크섬) 실패면 알림.
- 복원 검증(매주 + 스키마 바뀐 날): 같은 워크플로가 임시 Postgres 컨테이너에 복원 → 행 수 = 목록, 제약 유효(`not valid` 0), 핵심 조회 5개(최근 리드·제품 목록·직원 로그인 조회·정산 월별·비상 큐 재생 경로) 성공. 실패면 알림.
- 보관 수명(R2 lifecycle): 일일 30일, 매월 1일 것 6개월(권장값 — 사장님 정책 확인). 수명이 지나면 R2 가 자동 삭제.
- **삭제 원장** `privacy_deletions`(대상 종류·키 해시·범위·시각·법적 근거, 개인정보 없음): 파기 작업이 지울 때마다 한 줄 + R2 `ledger/` 에 같은 줄(덤프와 따로, 추가만). 범위 = 주 DB 정석·단순 표 + 비상 큐 + Redis 키.
- 복원 후 재파기: 덤프 시각 이후 원장 줄을 R2 에서 읽어 다시 지운 뒤에만 복원 DB 를 연다. 백업 파일 안의 옛 사본은 수명 규칙으로 소멸(파기 요청 안내문에 명시 — 법무 확인 (미확인)).
- 법정 보존: `retentionLegalHold`(`retention.ts:100`) 분기를 repo 파기 경로에 그대로 옮긴다 — 계약 리드는 5년 보존, 보류 중이면 원장에 "보류" 로만 남긴다.

## 10. 인증 — Firebase Auth 유지 (3판 §5 그대로)
- `firebase/auth`(클라이언트)·`firebaseToken.ts`(jose + Google JWKS)·`firebase-admin/auth`(계정 비활성화·QA 커스텀 토큰) 유지. users·세션·MFA·역할 데이터는 R3 repo·단순 어댑터(sessions)로.
- `initializeApp` 을 `_core/firestore.ts:53` 에서 `server/_core/firebaseAdmin.ts` 로 옮기고 `getAuth(getFirebaseAdminApp())` — 안 하면 `getAuthClient()`(`routers/admin.ts:15`)가 조용히 실패해 퇴사자 계정이 Firebase 에서 안 막힌다(시험 1 + 컷오버 확인).

## 11. 시험·게이트
- 골든(에뮬레이터 녹화): 단순 어댑터 API 범위 + 이관 해시·rehash 시나리오. 정석은 repo 별 행동 시험(실제 Postgres)으로 대신한다.
- 기존 목 시험: 단순 파일은 그대로(import 만), 정석 파일의 시험은 그 파일을 고치는 C 배치가 repo 목 또는 PGlite 실 DB 로 함께 바꾼다.
- 실 PG 경주(로컬 실 Postgres, 하네스, 건너뛰면 FAIL): 같은 키 상담 동시 2건 → 1행·두 번째는 기존 행 반환, 예약 겹침 → 배타 제약 위반, 카운터 동시, version 낙관 잠금 충돌·삭제→재생성 뒤 옛 version 거부, 외부 부작용 tripwire.
- 색인 시험(SU7 대체 — 정식 표/어댑터별): repo 의 모든 쿼리 + 어댑터 대표 쿼리를 `enable_seqscan=off` EXPLAIN 으로 기대 색인 사용 확인(하네스), 리허설에 운영 규모 `EXPLAIN (ANALYZE, BUFFERS)`(100ms·1만 행 순차 스캔 FAIL).
- `no-firestore` → **허용 목록 외 Firestore 접근 0**: 허용 = `firebase/auth`·`firebase-admin/app`·`firebase-admin/auth`·`server/emergency/degradedQueue.ts`(두 앱 각 1)·`scripts/fs-to-pg/**`(D+14). 범위(파일 시스템 전체·확장자·동적 로드·selftest)는 §12-1.
  런타임 모듈 로드 기록: 평상 QA 흐름에서 Firestore 모듈 로드 0, 비상 큐 E2E 에서는 `degradedQueue.ts` 경유만.
- 비상 큐 E2E(Firestore 에뮬레이터 + 로컬 PG): 주 DB 끊기 → 신청 → `degradedLeads` 1건 → 잠금·장애 중 재생 크론 2회 → 그대로 → 복구 → 1회 재생에 리드 1건·큐 0건 → 다시 돌려도 1건.
- 양 저장소 삭제·복원 시험: 시험 대상자를 주 DB + 비상 큐에 만든 뒤 파기 → 둘 다 0건 + 원장 1줄(+R2 사본) → 파기 전 덤프를 임시 DB 에 복원 → 원장 재적용 → 대상자 0건.

## 12. 배치 계획 — 계약 `SU<n>`, verify 는 전부 `npm run harness` + 아래, owns 는 명령으로 열거·개수 대조
| 물결 | 배치(병렬 최대 3) | 내용 | 필수 FAIL 조건 |
|---|---|---|---|
| W0 | SU0 | 의존성(pg·@types/pg·@vercel/functions·dev pglite) | — |
| W1 | SU1 공통 DB 층 · SU2 분류기·생성기 · SU3 골든 | `server/_core/db/`(풀·시한·withTx·ALS·epoch 확인·오류 매핑·코덱) / `scripts/db/classify-collections.mjs`·`gen-fs-schema.mjs`·`extract-tx-sites.mjs`·`fs-classify`·`fs-adapter-guard` 게이트 / 에뮬레이터 녹화 | SU2: 분류 = §2 표(52/56), `fs-adapter-guard` selftest 6종, 원장 뼈대 74줄(파일:줄) |
| W2 | SU4 단순 어댑터 · SU5 이관 틀 · SU6 비상 큐 | `fs.docs` 어댑터(쓰기마다 epoch) / count·dump·load(단순)·verify·rehash·freeze / `server/emergency/degradedQueue.ts` | SU5 = §12-1 이관 / SU6 = §12-1 비상 큐 |
| W3 | SU7 R1 상담 · SU8 R3 직원·운영 · SU9 R4 정산 | 도메인마다 schema·repo·mapper·시험(새 파일만) + 자기 도메인 원장 줄 채우기 | 매퍼 왕복 해시 = 원본, **§3-1 원장 줄마다 경주 시험(팬텀·쓰기 스큐)**, 색인 시험 |
| W4 | SU10 R5a 카탈로그 · SU11 R5b 스토어 · SU12 R6 알림 | 같음 | 같음 |
| W5 | SU13 R2 예약·접수 · SU14 R7 감사·오류 · SU15 공개 읽기 | 같음 / §6(사본 폐기·단일 비행·무효화 합치기) | SU15: Redis 끊고 같은 키 동시 50 → 로더 인스턴스당 1회 |
| W6 | SU16 호출부 R1 단일(38파일 중 앞 19) · SU17 R1 단일(나머지 19) · SU18 R2·R3·R7 단일(20) | Firestore 사슬 → repo 호출 + 그 파일의 시험 | 남은 Firestore 사슬 0(그 파일들), §12-1 외부 부작용 |
| W7 | SU19 R4·R6 단일(15) · SU20 R5a·R5b 단일(17) · SU21 단순 전용(24) | 같음 / 단순은 import 교체 | 같음 |
| W8 | SU22 여러 도메인 파일 A(23) · SU23 여러 도메인 파일 B(22) · SU24 파트너스(13 + repo·비상 큐 복사본) | 같음 / 복사본 해시 동일 검사 | 같음 + 파트너스 하네스 |
| W9 | SU25 배선 · SU26 QA 레인 실 PG · SU32 정적 빌드 폴백 | `_core/firestore.ts` 제거·`firebaseAdmin.ts`·health(DB 왕복·release ID)·시드 가드·시한 미들웨어·integration.setup·`no-firestore` 허용 목록 / 레인·경주 하네스 단계·비상 큐 E2E·모듈 로드 기록 / §6 내장 최소 정보·비상 접수 폼 | §12-1 `no-firestore`·QA / SU32: §6 두 장애 경우 홈 첫 화면 + 비상 접수 1건 |
| W10 | SU27 백업·원장 · SU28 스크립트 정리 | §9 워크플로·원장·재파기·삭제·복원 시험 / 일회성 스크립트 | 복원 검증 1회 통과, 삭제·복원 시험 |
| — | 리허설 → 컷오버 | §8 | §12-1 리허설·컷오버(부하 시험 제외) |
| W11 | SU29 이중화 정리 · SU30 옛 백업 삭제 | failover_leads·lead_vault·consultation_leads 미러·reconcile 크론 삭제 / 새 백업·복원 성공 기록 확인 뒤 Firestore 백업 워크플로·`firebase.json`·`firestore.rules` 삭제 | SU30 은 SU27 기록 파일이 있어야 시작 |
| W12 | SU31 용량 계산서 | 부록 A 채우기(단건 측정만 실 PG) | 표 ④ 의 Pro 목표 충족 근거 |
- 임계 경로 13물결, 배치 33개. 물결당 약 1.2~1.6시간(가장 큰 배치 agy 45~90분 + 클로드 하네스·코덱스 검수 20분, W3~W5 는 원장 경주 시험만큼 길어짐) → **작업 약 17~20시간 + 리허설 2시간 + 컷오버 1시간(추정)**. W3~W8 은 도메인·파일 묶음이 겹치지 않아 3개씩 병렬.
- 파일 묶음 수(정적 분석): 컬렉션을 쓰는 런타임 파일 172개 = 고객 159(단일 도메인 90 · 단순 전용 24 · 여러 도메인 45) + 파트너스 13. 계약 때 다시 뽑아 개수를 대조한다.

### 12-1. 3판에서 이어받은 필수 FAIL 조건 (하나라도 어기면 합류·진행 금지)
- **이관(SU5)**: `useBigInt` 로 읽은 정수가 ±2^53−1 밖이면 FAIL(목록 출력). 해시 = 정규 JSON(데이터 + create_us + update_us) — 시험에서 메타 1µs·정수 1 차이를 심으면 FAIL 이 나야 한다. `rehash` 는 경로 추가·삭제·내용 1바이트 변경을 각각 잡는다. 정석 표는 `toDoc(row)` 로 되살려 같은 해시.
- **외부 부작용(SU16~SU24)**: 모든 트랜잭션 본문(repo `withTx`, 남은 `runTransaction` 은 0)에서 `fetch`·`axios`·`http(s).request`·문자(aligo)·카카오·메일·PostgREST(`/rest/v1`) 호출 0 — 목록 보고만으로는 불합격. 시험·QA 에서는 트랜잭션 중 나가는 HTTP(Sentry·Upstash 제외)가 예외를 던진다(tripwire).
- **`no-firestore`(SU25)**: 두 앱·저장소 루트 파일 시스템 전체(추적 안 됨·ignored 포함, 제외 폴더 `node_modules`·`.git`·`dist`·`server-dist`·`.vercel`·`_prod_batches`·`_archive`), 확장자 `.ts .tsx .js .jsx .mjs .cjs .json .yml .yaml .sh .ps1 .bat`(`.md` 제외).
  금지 문자열 `firebase-admin/firestore`·`@google-cloud/firestore`·`firebase/firestore`·`firestore.googleapis.com` — §11 허용 목록만 예외. 문자열 리터럴이 아닌 `require(`·`import(`·`createRequire` 는 허용 목록 밖이면 FAIL. vitest `resolve.alias` 로 금지 모듈을 "불러오면 던지는" 가짜로.
  `--selftest` 가 임시 폴더에 정적 import·require·REST 주소·`require("firebase-admin/"+"firestore")`·템플릿 import·createRequire 6가지를 심어 전부 잡아야 하고, 하네스가 매번 돈다. 실제 우회 사례 `provision.cjs:10`(미추적)·`ops-firestore-index-ttl.mjs:13`(REST).
- **원장(SU7~SU14)**: §3-1 게이트 `tx-ledger` — 74줄 전부·빈 칸 0·"부재 행/조건 쿼리인데 행 잠금만" 0·줄마다 실 PG 경주 시험(팬텀·쓰기 스큐) 통과.
- **단순 어댑터 우회(SU2)**: `fs-adapter-guard` 가 `as any`·별칭·동적 접근·구조 분해·`Reflect.get`·`.call/.apply` 6형태를 일부러 심은 selftest 에서 전부 FAIL 을 내야 한다.
- **비상 큐(SU6·SU26)**: §7 크래시 지점 전부(넣기 직후·lease 직후·Supabase 커밋 직후·완료 직전·재생 중 롤백·두 작업자 만료 겹침) + lease 만료 회수 + 토큰 소유권 + payload_hash 충돌 — 각각 "리드 1행·큐 0건(충돌은 큐에 남고 알림)". SU6 은 에뮬레이터·로컬 PG 단위, SU26 은 실제 서버를 끼운 E2E.
- **QA(SU26)**: §11 경주 시험 전부 로컬 실 PG 통과(건너뛰면 FAIL), 모듈 로드 기록에서 허용 밖 Firestore 로드 0, 비상 큐 E2E 통과, §6 정적 폴백 두 장애 경우 통과.
- **리허설**: 장애 주입 — 소량 요청 중 `pg_terminate_backend`(리허설 역할만) → 오류율 1% 미만 / `FSDB_POOL_MAX=1` 동시 요청 → 대기만, 5초 넘으면 code 14 / 역할 `statement_timeout 50ms` → code 4 로 빨리 실패·함수 30초 안 / 요청이 끝난 뒤 5분 안 연결 감쇠. + `fs-explain-real`·연결 실측 기록·롤백 연습·비상 큐 E2E(리허설 컬렉션). 몰아붓는 부하 시험은 없음(부록 A).
- **컷오버**: ① 옛 배포 로그에 T_f+30초 뒤 요청 0 + **두 앱 release ID = 새 커밋** ② verify 차이 0 ③ `rehash` 차이 0 + count 재집계 일치 — 모두 통과해야 epoch `open=true`. ④ 해제 뒤 10분 안 잠금 중 비상 큐 건(최소 시험 리드 1건) 정확히 한 번, 다시 돌려도 그대로. ⑤ epoch 펜싱 확인: `MIGRATION_EPOCH` 가 다른 빌드(시험용)로 쓰기 1건 → code 14 로 거부되고 행 0.

## 13. 양쪽 정렬 (customer-home ↔ partners-recruiting)
- 같은 Supabase·같은 표. 파트너스가 쓰는 19개(정석 11·단순 8)는 customer 의 repo·어댑터·비상 큐 모듈 **복사본**을 쓴다(관리 개별 원칙). 복사본 해시 = 원본 해시를 파트너스 하네스가 검사.
- 컷오버·잠금·되돌리기·Preview 는 두 앱 동시. `consultationCore.ts` 는 db 주입 대신 repo `createLead` 를 받도록(기존 교차 import 는 범위 밖, 손대지 않음).

## 14. 위험·미해결
- (10-19 클로드) **코드가 더 이상 쓰지 않는 옛 컬렉션**: 분류는 코드 기준이라 CAP1 이후 `partnerLeads` 가 표에서 빠졌다(파트너스의 'partnerLeads' 는 화면 주소일 뿐). 운영 Firestore 에 옛 데이터가 남아 있을 수 있으므로 SU5 이관 count 는 **코드 분류표가 아니라 운영 DB 의 실제 컬렉션 목록**(listCollections)으로 세고, 표에 없는 컬렉션은 보관·폐기를 사장님 확인 뒤 정한다.
1. 정석 52 는 호출부 재작성이 크다(파일 172개, 목 시험 다수 함께) — 그래서 repo 를 먼저 새 파일로 짓고(W3~W5) 호출부를 파일 묶음으로 나눠 병렬로(W6~W8).
2. 매퍼 왕복이 1비트라도 틀리면 이관 해시가 잡는다 — 그 대신 리허설 전에 매퍼 버그가 다 나와야 한다(리허설 FAIL 이면 컷오버 연기).
3. 비상 큐 무료 한도(장애 중 약 1만 건/일) — 실사용 땐 Blaze. 주 DB 장애 중 관리자 저장은 불가(화면 읽기는 캐시로 동작).
4. 분류기 정적 추출의 한계: 동적 이름은 손 풀이(6곳). 새 동적 이름이 생기면 `fs-classify` 가 "미해석" 으로 FAIL.
5. 백업 파일 속 파기 대상의 옛 사본은 수명(30일·6개월)까지 남는다 → 안내문·법무 확인 (미확인).
- 미확인: 운영 문서 수·크기, Supabase 지역·`datcollate`·풀 크기·클라이언트 한도, Vercel Fluid 여부, Supavisor 사용자 정의 역할 접속, embedded-postgres(윈도우), btree_gist 사용 가능 여부(Supabase 는 지원으로 알려짐, PGlite 는 미확인 → 배타 제약 시험은 실 PG).

## 부록 A. 용량 계산서 (전체 개발 완료 뒤 1회 — SU31 이 채움)
- 목표: 동시 방문 1,000 · 상담 신청 초당 10 · 화면 응답 p95 2초 · 신청 유실 0. 몰아붓는 부하 시험은 하지 않는다. **실 PG 단건 측정**(같은 지역, 10회 중앙값)만 한다.
- 컴퓨트별 연결 한도(공식 표, 코덱스 v4 인용 — 작성 시 재확인): Nano(무료)·Micro 60 DB / 200 풀러 클라이언트, Small 90/400, Medium 120/600, XL 240/1,000.
- ① 연결 예산: 동시 API 요청 R = 방문자 × 방문자당 초당 요청 × 평균 처리 시간. Vercel 인스턴스 I ≈ R(Fluid 아니면) 또는 R ÷ 인스턴스당 동시성(Fluid). 클라이언트 연결 = Σ앱 I × 풀 1 ≤ 풀러 한도의 50%. 동시 DB 작업 ≤ Supavisor Pool Size ≤ `max_connections` − 내부 예약.
- ② 쓰기 처리량: 상담 신청 1건 = SQL 문 S개·트랜잭션 시간 T(단건 측정). 쓰기에 쓸 수 있는 서버 연결 K → 초당 최대 K ÷ T 건 ≥ 10 인가. 배타·유일 제약 대기 포함.
- ③ 읽기: 공개 요청 초당 Q × (1 − 메모리 적중) × (1 − Redis 적중) = DB 도달 QPS. 적중률 가정: 메모리 60초 TTL·Redis 5분 TTL·키 수·인스턴스 수로 계산. 경우 3개 — 평상 / Redis 장애(메모리만) / 콜드 캐시·무효화 폭주(단일 비행·2초 합치기 적용 후). 쿼리당 시간(단건 측정) × QPS ≤ 컴퓨트 CPU 의 50%.
- ④ 결론 표: 행 = Free(Nano)·Pro Micro·Pro Small, 열 = ①연결 ②쓰기 ③읽기(3경우) ④DB 용량(현재 크기·월 증가) → 각 칸 충족/미충족 + 숫자. 미충족이면 다음 컴퓨트로.
