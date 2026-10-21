# 코웨이 저장소 5판 — 양쪽 호환(Firebase 주 + Supabase 상시 사본) SPEC 초안 · 2026-10-21

> C4 Level 2 (Container) — 고객 앱·파트너스 앱 / Firestore(coway-2026, 주) / Supabase(사본·비상 접수함) / Redis(차단기) / Cloud Functions(복제 트리거)
> 판정 기준(사장님 10-21): "한쪽만 주로 쓰는 게 아니라 언제든 갈아탈 수 있게 호환해 놓자." Firebase Blaze 가 지금 주, Supabase 는 늘 같은 데이터, Firebase 장애 시 손님 데이터 0 손실·사이트 계속 동작, 트래픽이 늘면 스위치로 주를 바꾼다. 로그인은 Firebase 그대로.
> 대체: docs/design/supabase-unify 4판(10-18, Supabase 주)의 방향. SU0~3 결과물은 재사용.

## 0. 확인된 사실
- 세컨드잡 지원서(partners-recruiting server/routers.ts:88 → server/db/core.ts:95)는 장애 대비 없음. 저장 전 직원 목록·count() 를 Firestore 에서 읽음(core.ts:107-108). 고객 후기(storeReviewSubmit.ts:100·130)도 Firestore 단독.
- 비상 큐: Supabase failover_leads + Firestore degradedLeads 둘 다 씀(degradedLeads.ts:89·94). 재생 lease 소유자 토큰 없음(failoverReplayState.ts:85), 대기 건 표 전체 읽기(failoverReplay.ts:40).
- 컬렉션 분류 정답 파일 scripts/db/collections.expected.json(113 = 정석 62 / 단순 51). 숫자는 이 파일을 인용한다.

## 1. 주 저장소 스위치
- 사람이 바꾸는 것: 환경변수 `DATA_PRIMARY=firestore|supabase`(두 앱 공통) + 바꿀 때마다 `MIGRATION_EPOCH`(env.ts:34, epoch.ts:5-16) 올림. /api/health 에 주 저장소·epoch·배포 커밋 노출, 두 앱 대조.
- 자동 전환 = 기존 Redis 차단기(firestoreBreaker.ts:4, 10분 TTL, 60초 시험 요청 :107). **주 저장소는 자동으로 바꾸지 않는다**(부분 장애에서 서버마다 판단이 갈려 split-brain). 차단기 열림 = 손님 접수만 비상 접수함, 공개 화면은 사본 읽기.
- 수동 전환 = 환경변수 → 재배포 → epoch → 쓰기 잠금(fs.meta open=false, meta.sql:8) → 밀린 복제 0·대조 0 → 해제(4판 §8 재사용).
- 버린 안: 설정 문서(한쪽 장애 때 안 보임·요청당 읽기·캐시 불일치), 코드 상수(운영 조작에 커밋 필요).

## 2. 쓰기 경로
- 양쪽 동기 쓰기 안 함. 주에만 쓰고 사본은 **문서 상태 비동기 복제**: Cloud Functions 2세대 onDocumentWritten → Supabase fs.docs upsert(SU4 jsonb 표, 113개 전체). 서버 코드 약 680곳 무수정, 스크립트·콘솔·TTL 삭제까지 포착. 시각은 SU1 코덱 create_us/update_us(codec.ts:166).
- 멱등: `on conflict … do update … where fs.docs.update_us < excluded.update_us`(늦게 온 옛 내용이 새 내용을 못 덮음). 삭제는 7일 툼스톤(deleted_us). 비상 접수 문서 ID = 손님 idempotencyKey + payload_hash.
- 반대 방향(Supabase 주일 때): Postgres 트리거 → outbox → Firestore 가드 문서(3단계 SPEC §3) — 전환 준비 때 만든다.
- 버린 안: 양쪽 동기 쓰기(지연·반쪽 성공, 10-16 사본 실패 누적 원인), 앱 안 아웃박스(680곳·스크립트 우회), Proxy 감싸기(커밋-기록 사이 서버 사망 빈틈 — 트리거 미승인 시 예비안).

## 3. 장애 감지·되옮기기
- 장애 판정: isFirestoreOutageError(firestoreBreaker.ts:31, 14·4·8/RESOURCE_EXHAUSTED). SU1 DbError 도 같은 번호(errors.ts:3-6). 색인 오류(9)는 차단기 안 열고 접수만 비상함(degradedLeads.ts:162).
- 비상 접수함 = 항상 '주가 아닌 쪽'. 지금은 Supabase failover_leads + 열 kind(lead|review)·lease_owner·payload_hash.
- 되옮기기: 차단기 닫힘·시험 성공 → cronLease → pending 을 created_at 오름차순 조건 조회 → 건별 lease(토큰·2분) → 주에 같은 ID create(consultationCore.ts:177) → lease_owner=내 토큰일 때만 완료. 문자·배정 부수효과는 재생 때 주 경로에서 1회.
- 충돌: 같은 ID 있음 → hash 같으면 완료, 다르면 conflict 로 남기고 알림(덮어쓰지 않음). 장애 중 관리자 로그인 불가(firebaseAuth.ts:52)라 합치기 규칙 불필요.
- 공개 화면: 차단기 열림 중에만 사본 나이 제한 무시(supabaseSnapshots.ts:147 ignoreAge) + '기준 시각' 문구.

## 4. 매일 대조
- backupReconcile.ts 는 재사용 불가(consultation_leads 한 컬렉션·3일치). checkSupabaseCanary(:176)·purgeExpiredFailoverLeads(:136)만 살림.
- 새 GitHub Actions(firestore-backup.yml 틀) 매일: 컬렉션별 Firestore select() 빈 투영으로 (경로, updateTime) ↔ fs.docs(경로, update_us). 주간 1회 전건 정규 JSON 해시. 주가 정답 — 사본 없음/옛 내용 → 재복사, 사본에만 → 삭제. 하루 50건 또는 0.5% 초과면 트리거 고장 알림.

## 5. 10-18 SU 계획 처리
SU0~3 그대로 / SU4 바꿈(113개 전체 사본, 읽기 API 먼저) / SU5 바꿈(초기 적재+매일 대조+주간 해시) / SU6 바꿈('주가 아닌 쪽' 접수함 + 토큰 lease) / SU7~14·15·16~24 보류(전환 준비 때) / SU25 바꿈(health 노출만) / SU26 바꿈(에뮬레이터 장애 주입 레인) / SU27 바꿈 / SU28 버림 / SU29 바꿈(consultation_leads 미러·lead_vault·sync_failures 재시도 삭제, failover_leads 유지) / SU30 버림 / SU31·32 그대로.

## 6. 단계 계약(9개)
| # | 내용 | 완료 판정(장애 주입) |
|---|---|---|
| RP1 | fs.docs DDL(gen-fs-schema.mjs) + DATA_PRIMARY 읽기 + health 노출 + 차단기 저장소 이름 인자 | PGlite DDL 왕복 / health 3값 / 차단기 기존 시험 |
| RP2 | 비상 접수함 일반화(kind·토큰 lease·hash·조건 조회) | 크래시 6지점마다 리드 1행·접수함 0, 충돌 남고 알림 |
| RP3 | 세컨드잡 지원서 비상 접수(차단기 열림 중 직원·count 읽기 생략 → 배정은 재생 때) | 에뮬레이터 정지→지원→접수함 1→재기동→상담 1, 재실행해도 1 |
| RP4 | 고객 후기 비상 접수 kind=review | 같은 방식 + 같은 requestId 재제출 1건 |
| RP5 | 복제 트리거(consultationRequests·storeReviews 먼저) | Functions 에뮬레이터: 생성·수정·삭제·순서 뒤바뀜·중복·PG 정지 후 재시도 → 최종 일치 |
| RP6 | 초기 적재 + 매일 대조 Actions | 누락·잉여·옛 내용 심고 1회 → 0, 재실행 0 |
| RP7 | 트리거 전체 경로 + 공개 화면 ignoreAge·기준 시각 + 로그인 '저장소 장애' 안내 | 관리자 저장→사본 / Firestore 정지 시 홈·제품 200, 관리자 503 문구 |
| RP8 | 두 앱 E2E 장애 레인(Firestore만/Supabase만/둘 다/복구) | 4경우 손실 0 |
| RP9 | 옛 장치 정리(RP6 대조 7일 연속 0 뒤) | 참조 0, 하네스 |

## 7. 비용·위험(미확인 표시 포함)
1. Functions 실행 = Firestore 쓰기 수(무료 구간 범위 미확인). 대조 읽기 = 전체 문서 수/일(RP6 미리보기 실측). Supabase 무료 500MB 안 여부 RP6 측정.
2. 트리거 재시도 기간(미확인) — 빈틈은 매일 대조가 메움(주 손실 0).
3. 다문서 트랜잭션의 사본 반쯤 반영 — 장애 중 읽기에만 해당.
4. Functions·Firestore 지역 일치(coway-2026 위치 미확인), DB 주소는 Secret Manager.
5. 개인정보 이중 보관 — 암호문 그대로·삭제 복제, 처리방침 위탁·국외 이전 고지 확인 필요(미확인).

## 8. 사장님 결정 필요
- Cloud Functions 도입 승인(거부 시 Proxy 예비안 + 매일 대조).
- Firebase 장애 중 관리자 수정: 막고 안내만(추천).
- 장애 중 고객 화면 가격: 장애 시작 시점 가격 + '기준 시각' 문구로 보여도 되는지.
