> 판정 기준(사장님 취지): "실사용 전이니 단계 나누지 말고 한 번에 파이어베이스를 걷어내고 Supabase 하나로 통일, 빨리."

# SPEC — Firestore → Supabase(Postgres) 전면 통일 기능명세 · 2026-10-17 (3판)

> 짝 문서 `PRD.md`. 코드 근거 main `7993943`(10-17) 실측, grep 수치 ±10%. **(미확인)** = 확인 안 함, 추측 금지.
> 10-17 사장님 결정: 로그인은 Firebase Auth 유지(§5). 폐기안 `../backend-stage3/` 는 참고만.
> 2판: 코덱스 1차 불합격 반영 — 쓰기 잠금 이관, 시각 계약 하나, 컬렉션별 파티션, 요청 시한·연결 계산·실데이터 EXPLAIN·Preview 실전 시험.
> 3판: 코덱스 2차 조건부 합격 — 남은 P0·P1(덤프 중 무쓰기 증명·삭제 표식·잠금 중 비상 접수·그룹 정렬·ABA·외부 부작용·64비트·게이트 범위)을 **§7-1 배치별 필수 FAIL 조건**으로.
> 쓰이는 곳: 배치 계약서 SU0~SU16 의 `design:`, 리허설·컷오버 점검표. 화면 변경 없음 → FLOW·WIREFRAME 생략.

## 0. 결정 요약
| # | 질문 | 결정 | 이유(근거) | 버린 대안 |
|---|---|---|---|---|
| 1 | 연결 | `pg` 풀 **인스턴스당 1** → Supavisor 트랜잭션 모드 6543, 이름 있는 prepared statement 금지, `attachDatabasePool` | 트랜잭션 74~82곳이 "읽기→JS 판단→쓰기" 대화형이라 연결 하나를 쥐고 BEGIN…COMMIT 해야 한다. 직결 5432 는 IPv6(Vercel 은 IPv4). Supabase 문서가 서버리스 풀 1 을 권한다(Vercel 의 attachDatabasePool 권고는 코덱스 인용, 미확인) | PostgREST+RPC(트랜잭션마다 PL/pgSQL 재작성) / 세션 모드(연결 고갈) |
| 2 | 트랜잭션 | SERIALIZABLE + 쓰기 버퍼 + 요청 시한 안에서만 재시도 + 콜백 안 외부 부작용 0 | 트랜잭션 안 쿼리 읽기 8곳(`appointments.ts:74` 겹침 검사→생성, `admin.userDocs.ts:10`·`autoAssign.ts:175`·`userMfa.ts:163`). 행 잠금은 "아직 없는 행"을 못 막는다 | READ COMMITTED+`FOR UPDATE`: 74곳 개별 감사, 하나 놓치면 조용한 중복 |
| 3 | 표 | 논리 표 1장 `fs.docs` + **컬렉션별 LIST 파티션**(+DEFAULT) + 삭제 표식(`deleted`) | 순차 스캔의 SSI 술어 잠금·통계·색인 계획 비용이 그 컬렉션 안에 갇힌다. 코드는 표 하나만 안다 — 이름 변수 53곳·경로 문자열이 있어도 모르는 이름은 DEFAULT 로 | 공용 표 1장(무관한 컬렉션끼리 40001, 부분 색인 수백 개가 모든 계획에 끼어듦) / 컬렉션별 표(모르는 이름 = 운영 오류) |
| 4 | 이관 | **15분 쓰기 잠금** → 최종 덤프 → 시각 포함 전건 해시 대조 → **원본 재해시 일치** → 잠금 해제 | 실사용 전이라 잠금이 싸다. 2차 복사가 없어 삭제 부활·되쓰기 문제가 처음부터 없다 | 무중단 2차 복사(1판, 삭제 부활) / 도메인별 SQL 단계 이관(코덱스 P2): 표 설계·재작성 몇 주 동안 Firestore 한도·이중 장치를 계속 안고 간다 = "한 번에·빨리" 정반대. 같은 목적은 통일 뒤 다음 단계에서 컬렉션 하나씩 / Blaze 만: 한도는 풀려도 Firebase 가 남는다 |
| 5 | 인증 | Firebase Auth 유지, Firestore 의존만 제거 | 사장님 결정 10-17 | Supabase Auth(철회) |
| 6 | 시험 | 골든(에뮬레이터 녹화)·PGlite·로컬 실 PG·**Preview 실 Supavisor 부하·장애 주입** | 목 247곳은 어댑터를 지나지 않는다. PGlite·로컬 PG 는 Supavisor·SSL·인스턴스 정지·풀 고갈을 재현 못 한다 | 손으로 기대값 작성(내 오해가 시험에도 그대로 들어감) |
| 7 | 배치 | 17개, 동시 최대 3(§7) | dispatch-discipline §5 | — |

## 1. 연결·시한 (질문 1)
- 설정: `new Pool({ connectionString: SUPABASE_DB_URL, max: FSDB_POOL_MAX ?? 1, idleTimeoutMillis: 5000, keepAlive: true, ssl: { ca: SUPABASE_DB_CA, rejectUnauthorized: true } })` + `attachDatabasePool(pool)`(`@vercel/functions`, 설치 버전 문서 확인). URL 에 `sslmode` 를 넣지 않는다(ssl 객체를 덮어씀).
- 트랜잭션 모드 제약("Transaction mode does not support prepared statements"): 쿼리에 `name:` 금지, 세션 `SET` 금지(tx 안 `SET LOCAL` 만), LISTEN/NOTIFY·세션 advisory lock 금지. 연결은 첫 쿼리 때 맺는다(import 만으로 실패 금지 — `03-lifecycle-simulation.ts` 가 import 후 메서드를 바꿔 끼움).
- **요청 시한 20초** = 함수 상한 30초 − 문장 상한 8초 − 여유 2초. Express 첫 미들웨어가 ALS 에 시한을 넣는다(스크립트·크론은 연산마다 20초).
  남은 시간 1초 미만이면 새 문장을 시작하지 않고 code 4. 트랜잭션은 `SET LOCAL statement_timeout = min(8000, 남은−500)`. 연결 대기 = min(5초, 남은). 재시도는 남은 2초 이상일 때만.
  역할 상한 `statement_timeout 8s`·`idle_in_transaction_session_timeout 10s`. 최악 20+8 = 28초 < 30초.
- **연결 계산**: Supavisor 클라이언트 연결 ≈ Σ앱(따뜻한 인스턴스 수 × FSDB_POOL_MAX) — 클라이언트 상한의 50% 이하. 동시에 도는 트랜잭션 ≤ Supavisor Pool Size. Pool Size + PostgREST·Supabase 내부 연결 ≤ `max_connections`.
  무료(Nano) 공식 표 60·200·15 (미확인) → 리허설에서 `SHOW max_connections`·`pg_stat_activity` 역할별 수·대시보드 Pool Size·Max Client Connections 를 실측해 기록. FSDB_POOL_MAX 를 1 위로 올리려면 Preview 실측 근거가 있어야 한다.
- 유령 연결: 정지된 인스턴스의 연결이 Supavisor 슬롯을 잡는다 → idle 5초 + attachDatabasePool + keepAlive. Preview 시험에서 부하가 끝난 뒤 5분 안에 줄어드는지 본다.
- 단독 읽기는 연결 오류(code 14)면 1회 재시도(Firestore SDK 도 재시도), 단독 쓰기는 재시도 안 함. 풀 1 의 함정: 콜백 밖에서 시작한 쿼리를 콜백 안에서 기다리면 5초 뒤 code 14(Preview 풀 고갈 시험으로 확인).
- 지역: db 주소 IPv6 가 `2406:da12…` → AWS 서울로 보임(추정). 관리 도구만 세션 모드 5432 + `postgres`(`SUPABASE_DB_ADMIN_URL`, 로컬 `.env` 전용).

## 2. 어댑터 의미론 (질문 2)
위치 `server/_core/fsdb/`(파일마다 200줄 이하). `_core/firestore.ts` 는 `firestore`·`getFirestoreDb` 만 내보낸다(목 247곳이 이 모듈을 통째로 목함). `Timestamp`·`FieldValue`·`FieldPath`·타입은 `fsdb/values.ts`·`types.ts` 에서 가져온다(목 대상 모듈에 두면 목 팩토리에 없는 이름이라 시험이 깨짐).

### 2-1. 대응표
| Firestore | Postgres 구현 | 주의(근거) |
|---|---|---|
| `ref.get()` | `select data, create_us, update_us … where (collection,parent_path,id)=(…) and not deleted` | 없거나 삭제 표식이면 `exists=false`·`data()=undefined`. **모든 쿼리에 `not deleted`** |
| `set(d)` | 변환 적용 → `insert … on conflict (pk) do update set data=excluded.data, deleted=false, update_us=greatest(now_us, docs.update_us+1)`(표식이었으면 create_us 새로) | 일반 set 안 `FieldValue.delete()` → code 3 |
| `set(d,{merge:true})` | RMW(§2-3). 맵만 재귀 병합, 배열·원시값은 교체 | set·merge 의 키는 **글자 그대로**(점으로 안 쪼갬) |
| `update(d)`·`update(f,v,…)`·`update(FieldPath,v)` | RMW. 키는 경로(점 문자열·FieldPath), 그 경로 값을 통째 교체, 중간 맵 생성 | 없으면 code 5. 가변 인자형 실사용 `retentionScope.ts:117` |
| `update/delete(…,{lastUpdateTime})` | `… and update_us = $n` | 0행 → code 9. `linkRevokeRunner.ts:106`·`syncFailures.ts:113` |
| `create(d)` | `insert … on conflict (pk) do update … where docs.deleted`(삭제 표식만 되살림) → 0행 = 살아 있는 문서 | code 6 `ALREADY_EXISTS: Document already exists: <path>` — 12개 파일이 멱등 판정, 핵심 `consultationCore.ts:177` |
| `add(d)`·`doc()` / `delete()` | 자동 ID 20자 `[A-Za-z0-9]` + create / **삭제 표식** `update … set deleted=true, data='{}', update_us=greatest(now_us, update_us+1)` — 내용은 즉시 비움(파기 대상 개인정보가 남지 않게), 14일 뒤 물리 삭제 | 없어도 성공. 표식이 ABA 차단·되돌리기용 삭제 목록을 겸한다 |
| `where(f,'==',v)` | `(data #> '{f}') = $n::jsonb` | 형 엄격(문자 "1" ≠ 숫자 1, 1 = 1.0). `== null` 은 명시 null 만 |
| `where(f,'in',[…])` | `(data #> '{f}') in ($n::jsonb, …)` | **최대 30**·빈 배열이면 code 3(코드는 10개씩 청크 `metrics.ts:39`) |
| `where(f,'<'·'<='·'>'·'>=',v)` | `(data #> '{f}') OP $n::jsonb` + 형 가드(숫자 `jsonb_typeof(x)='number'`, 문자 `'string'`, Timestamp `x ? '$ts'`) | 다른 형 값은 안 걸림(Firestore 동일) |
| `where(f,'!=',null)` | `x is not null and x <> 'null'::jsonb` | `marketingConsents.ts:48`. 그 밖의 `!=`·`not-in`·`array-contains*` 는 "미지원" 오류(사용 0곳) |
| `orderBy(f,dir)` | `order by (data #> '{f}') dir` + `x is not null` | 공식 문서: orderBy 는 그 필드가 없는 문서를 뺀다 |
| 정렬 순서 전체 | 명시 orderBy → 부등호(<·<=·>·>=·!=) 필드 중 아직 없는 것을 필드 경로 사전순 asc → 끝 키 `id`(마지막 orderBy 방향, 없으면 asc). **collectionGroup 은 끝 키가 전체 경로** `(fs_path_key(parent_path), id)` | 공식 문서: 기본은 **문서 ID 오름차순**. `==`·`in` 은 부등호가 아니다 → `metrics.ts:44`(`in`+limit, orderBy 없음)는 id asc. 부등호 암묵 정렬은 SDK 동작 (미확인) → 에뮬레이터 녹화가 기준 |
| `orderBy(FieldPath.documentId())` | `order by id` | id·parent_path 는 `collate "C"`(바이트 순) |
| `startAfter(snap)`·`startAfter(v1,v2…)` | 스냅숏이면 모든 정렬 값 + 끝 키(그룹은 경로 포함), 값이면 앞에서 k개 → `(a>v1) or (a=v1 and b>v2)…`(방향별 부호) | 14곳, 두 형태 다 씀 |
| `limit`·`select(…)`·`count()` | `limit n` / 전체 행 읽고 JS 투영 / `select count(*) from (… limit) s` → `data().count` | select `backupReconcile.ts:59`, count 10곳 |
| QuerySnapshot | `size`·`empty`·`docs`·`forEach`, 각 문서 `id`·`ref`·`exists`(늘 true)·`data()`·`get(path)`·`createTime`·`updateTime` | `appointments.ts:74`(size)·`admin.users.ts:20`(empty·`docs[0].ref.update`) |
| `getAll(...refs)`·`tx.getAll` | `where (collection,parent_path,id) in (…)` → 요청 순서로, 없는 건 `exists=false` | 7곳 |
| `collectionGroup(id)` | `where collection=$id`(parent_path 무관), 정렬·커서 끝 키는 전체 경로. `ref.parent.parent` 는 parent_path 로 복원 | `pricingSchedule.ts:103`. 부모가 다른 같은 ID 도 순서가 결정적 |
| 경로 문자열 `collection('a/b/c')` | 조각 홀짝 검증 후 ('c', 'a/b') | 틀리면 code 3 |
| `batch()…commit()` | READ COMMITTED 트랜잭션 1개에 순서대로. **쓰기 500개 상한**(트랜잭션도 같음) | 하나라도 실패하면 전부 롤백. 코드는 500개 이하로 나눠 씀 |
| `undefined`(배열 안 포함)·그 밖의 클래스 | code 3 `Cannot use "undefined" as a Firestore value` / code 3 | 허용: Date·Buffer·Timestamp·DocumentReference. check-firestore-undefined·`stripUndefined` 와 짝 |
| 쓰기 잠금 중 쓰기 | code 14 `UNAVAILABLE: 점검 중(쓰기 잠금)` | §4. 상담 접수는 기존 비상 접수(`failover_leads`)로 빠진다 |
| 색인 부족 | 실패하지 않고 느릴 뿐 → `indexFallback.ts` 대체 경로는 안 쓰이게 된다(해롭지 않음) | §2-5 |

### 2-2. 값 저장 형식(코덱) — 두 앱·이관 도구 공통 계약
- **시각 계약은 하나: epoch 마이크로초 정수(UTC).** 데이터 안 `{"$ts":1760664225678901}`, 메타 열 `create_us`·`update_us bigint`, 덤프 NDJSON·해시도 같은 정수. Timestamp 변환은 seconds=⌊us/10⁶⌋, nanos=(us mod 10⁶)×1000(Firestore 도 저장은 마이크로초까지).
  pg 는 int8 을 문자열로, PGlite 는 BigInt 로 줄 수 있다 → `Number()`(2^53 = 서기 2255년 안이라 정확). jsonb 숫자는 JSON.parse 로 정확. **timestamptz·JS Date 로 받는 경로 금지**(ms 로 잘림).
- `update_us` 는 잠근 기존 행 기준 `greatest(now_us, 이전+1)` 이다. 삭제도 표식 행을 남기므로 삭제→재생성·동시 쓰기에서도 회귀·재사용이 없다(ABA 차단).
  `now_us` = `(extract(epoch from now())*1000000)::bigint` 는 tx 시작 시각이라 그것만으로는 회귀할 수 있다 — +1 규칙이 본체다.

| 값 | JSONB | 비고 |
|---|---|---|
| 문자·유한 수·불리언·null | 그대로 | jsonb 숫자는 numeric. 정수는 안전 범위(±2^53−1)만 — 밖이면 code 3 |
| Timestamp·Date | `{"$ts":<µs 정수>}` | 단일 키 객체끼리는 값(숫자)으로 비교 → 범위·정렬이 시간 순 |
| NaN·±Infinity / Buffer / DocumentReference | `{"$num":"NaN"}` / `{"$bytes":"<base64>"}` / `{"$ref":"users/u1"}` | 사용 0곳이지만 이관에서 만나면 잃지 않게 |
| 배열·평범한 객체 | 재귀 | 배열 안 배열 금지(Firestore 동일) |
| `$` 로 시작하는 필드 이름 | code 3 거부 | 태그와 헷갈림 방지(Firestore 는 허용 → 차이). 이관 도구가 기존 데이터에서 만나면 멈추고 보고 |
- `Timestamp` own 필드는 `_seconds`·`_nanoseconds` 둘뿐이다. superjson 으로 브라우저에 가는 모양이 firebase-admin 과 같아야 한다(`client/src/lib/listSort.ts:31` 이 `_seconds` 를 읽음).
  getter `seconds`·`nanoseconds`, `toDate`·`toMillis`·`isEqual`·`valueOf`(firebase 와 같은 정렬 문자열), `now`·`fromDate`·`fromMillis`(잘못된 날짜 code 3).
- 해시용 정규 JSON(두 앱·이관 도구 같은 함수): 키 사전순 재귀 정렬, 숫자는 JSON 최단 표기, `$` 태그 형식 고정.

### 2-3. 변환(FieldValue)·RMW
- `serverTimestamp()` = 커밋마다 한 번 계산한 같은 값. `increment(n)`: 없거나 숫자가 아니면 n. `arrayUnion`: 없거나 배열이 아니면 중복 없앤 목록, 아니면 깊은 같음으로 없는 것만 뒤에. `arrayRemove`: 같은 것 전부 제거. `delete()`: update·merge 에서만.
- RMW(update·merge·변환): `select … for update`(단독·배치는 READ COMMITTED) → JS 적용 → 쓰기. 카운터 동시 증가는 줄을 선다.
  행이 아예 없으면 `insert … on conflict do nothing` → 0행이면 RMW 를 1회 다시(이번엔 행을 잠금). 삭제 표식 행은 잠그고 없는 문서로 다룬다.

### 2-4. 트랜잭션 `runTransaction(fn)`
- `BEGIN ISOLATION LEVEL SERIALIZABLE` → `SET LOCAL statement_timeout`(§1) → `fn(tx)`(읽기는 바로 SQL, 쓰기는 버퍼) → 버퍼를 순서대로 적용 → COMMIT.
- 재시도: 40001·40P01 → 최대 5회(대기 0·20·60·140·300ms + 무작위), 단 남은 시간 2초 이상일 때만. 재시도가 나면 Sentry 경고(재시도율 감시).
- PG 문서: 먼저 키를 읽은 직렬 트랜잭션끼리의 중복 삽입은 직렬화 실패로 보고된다 → 재시도 뒤 앱 로직이 "이미 있음"을 본다.
- 쓰기 뒤 읽기 → 오류 `Firestore transactions require all reads to be executed before all writes.`. `tx.create` 중복(먼저 안 읽음) → code 6, 재시도 안 함. fn 이 던진 오류 → 롤백 후 그대로.
- COMMIT 을 보낸 뒤 연결이 끊기면 code 14 이고 **재시도하지 않는다**(이중 적용 방지).
- 콜백 안 비트랜잭션 호출은 `AsyncLocalStorage` 로 **같은 연결**에 싣는다(풀 1 교착 방지, PGlite 시험 가능).
  콜백 안 단독 쓰기는 `SAVEPOINT` 로 감싼다 — 실패(예: create code 6)해도 바깥 트랜잭션이 산다. 다만 바깥이 롤백되면 같이 롤백·재실행된다(Firestore 보다 안전한 쪽).
  중첩 `runTransaction`·`batch.commit` 은 바깥에 평탄화(BEGIN/COMMIT 생략). 콜백이 끝난 뒤 늦게 도는 호출은 풀로 간다.
- 콜백 안 **외부 부작용 0**: 문자·외부 API·PostgREST 호출은 콜백 밖(커밋 뒤)으로 빼거나 `messageJobs`(이미 있는 발송 대기열)에 결정적 ID 로 넣는다 — 재시도해도 create code 6 으로 1건(§7-1 SU9).

### 2-5. 색인·계획 게이트
- 파티션마다 PK(`collection, parent_path, id`) + 복합·단일 필드 색인(전부 `where not deleted` 부분 색인). 생성기 `scripts/db/gen-fs-schema.mjs` 가 만들고, 출력 SQL 은 손으로 고치지 않는다.
  - 복합: 루트 `firestore.indexes.json`(68개, 두 앱 공용)을 색인 명세로 유지한다(check-indexes·check-index-parity 그대로) → `(parent_path, (data #> '{f1}') [desc], …, id [desc])`, `__name__` 은 id.
  - 단일 필드(Firestore 자동 색인 대체): 두 앱 코드에서 `collection(X)` 사슬의 `where`·`orderBy` 필드를 정적으로 뽑고, 모든 컬렉션에 `createdAt` 을 더한다 → `(parent_path, (data #> '{f}'), id)`. 예: `metrics.ts:173` 의 `consultationRequests createdAt desc limit 300`.
  - 그룹 쿼리: 코드의 `collectionGroup(X)` 마다 `(필드…, fs_path_key(parent_path), id)` — parent_path 가 앞에 오는 색인은 그룹 쿼리에 못 쓴다.
- 컴파일러는 필드 경로·컬렉션 이름을 SQL 글자로 박는다(정규식 `^[\p{L}\p{N}_$-]+$` 검증, 아니면 code 3). 그래야 파티션 가지치기와 표현식 색인이 반드시 맞는다. 값은 항상 `$n` 파라미터.
- 게이트 3단:
  ① `fs-schema-sync`(하네스): 다시 생성한 SQL = 커밋된 SQL. 코드에 새 컬렉션·새 조회 필드가 생기면 FAIL → 재생성 + 배포 전 적용.
  ② `fs-index-plan`(하네스, PGlite): `enable_seqscan=off` 에서 색인마다(그룹 색인 포함) 대표 쿼리를 컴파일러로 만들어 계획에 그 색인 이름이 있어야 PASS. 표현식·캐스트 불일치를 잡는다.
  ③ `fs-explain-real`(리허설, 운영 규모 사본): `EXPLAIN (ANALYZE, BUFFERS)` 를 색인 대표 쿼리 + 코드 상위 쿼리에 돌린다. 100ms 초과나 1만 행 넘는 순차 스캔이면 FAIL → 컷오버 전 필수.
- 운영 안전망: 300ms 넘는 쿼리를 Sentry 에 기록(컬렉션·필드 이름만, 값 없음). 버린 대안: GIN 1개(`@>` 형태라 같음+정렬 복합 btree 와 같이 못 쓰고 모든 쓰기 비용이 는다).
- 오류: `FsError{code, details}`, 메시지 `"<code> <NAME>: <details>"`(기존 판정이 숫자·문구 둘 다 봄).
  pg 매핑: 23505→6(create), 40001·40P01→재시도 후 10, 57014·시한 초과→4, 접속 실패·풀 대기 초과·53300·쓰기 잠금→14, 그 밖→13. `firestoreBreaker.ts` 의 8·14·4 판정은 그대로 이어진다.

## 3. 표 구조 (질문 3) — `customer-home/supabase/migrations/`, `{{schema}}` = `fs` | `fs_rehearsal`
```sql
-- 0001_fs_docs.sql (PGlite 시험에도 적용)
create schema if not exists {{schema}};
create table if not exists {{schema}}.docs (
  collection  text collate "C" not null,              -- 컬렉션 ID(경로 마지막 조각)
  parent_path text collate "C" not null default '',   -- 상위 문서 경로, 루트는 ''
  id          text collate "C" not null,
  data        jsonb   not null,                       -- §2-2 코덱
  create_us   bigint  not null,                       -- epoch 마이크로초(UTC)
  update_us   bigint  not null,                       -- 쓸 때마다 반드시 증가(삭제 포함)
  deleted     boolean not null default false,         -- 삭제 표식: 내용은 비우고 14일 뒤 물리 삭제
  primary key (collection, parent_path, id)
) partition by list (collection);
create table if not exists {{schema}}.docs_default partition of {{schema}}.docs default;
create table if not exists {{schema}}.meta (key text primary key, value jsonb not null);  -- write_freeze
create or replace function {{schema}}.fs_path_key(p text) returns text language sql immutable
  as $$ select replace(p, '/', chr(1)) $$;            -- 경로 조각 순서 = 문자열 순서(그룹 정렬용)
-- 0002_fs_partitions.sql — gen-fs-schema.mjs 출력. 컬렉션 ID 마다(두 앱 코드 + 이관 count 결과의 합집합, 약 120개):
create table if not exists {{schema}}."p_consultationRequests" partition of {{schema}}.docs for values in ('consultationRequests');
create index if not exists "x_consultationRequests_1a2b" on {{schema}}."p_consultationRequests" (parent_path, (data #> '{status}'), (data #> '{createdAt}') desc, id desc) where not deleted;
create index if not exists "s_consultationRequests_createdAt" on {{schema}}."p_consultationRequests" (parent_path, (data #> '{createdAt}'), id) where not deleted;
-- 0003_fs_roles.sql (Supabase 에만. 비밀번호는 도구가 env 에서 넣고 출력하지 않음, 이미 있으면 생략)
create role coway_app login password '{{app_pw}}';             -- 운영: schema fs
create role coway_rehearsal login password '{{rehearsal_pw}}'; -- Preview: schema fs_rehearsal (장애 주입이 운영 역할을 못 건드림)
grant usage on schema fs to coway_app;  grant select, insert, update, delete on fs.docs to coway_app;  grant select on fs.meta to coway_app;
alter table fs.docs enable row level security;
create policy app_rw on fs.docs for all to coway_app using (true) with check (true);  -- 없으면 RLS 때문에 0행
revoke all on schema fs from public, anon, authenticated;                            -- 데이터 API 노출 스키마에 넣지 않음
alter role coway_app set statement_timeout = '8s';  alter role coway_app set idle_in_transaction_session_timeout = '10s';
-- (fs_rehearsal·coway_rehearsal 도 같은 문장)
```
- 하위 컬렉션: `users/u1/sessions/s1` → ('sessions','users/u1','s1'), `hqSettlementRows/2026-10/rows/r1` → ('rows','hqSettlementRows/2026-10','r1'). 하위 ID 도 파티션 하나(collectionGroup 은 그 파티션만 본다).
- 물리 삭제: 야간 작업이 `deleted and update_us < 지금−14일` 만 지운다(그 뒤 재생성은 now_us 가 14일 넘게 커서 재사용 없음).
- DEFAULT 에 행이 있는 컬렉션에 나중에 파티션을 만들 때는 한 트랜잭션 안에서 새 표 → 행 이동 → `attach partition`(생성기가 문장을 냄).
- 기존 public 표 5개는 건드리지 않는다. `analytics_events` 는 계속 본 표로 쓰고, 나머지는 SU15·SU16 에서 쓰기를 멈춘 뒤 30일 지나 삭제.

## 4. 데이터 이관 (질문 4) — `scripts/fs-to-pg/`(D+14 에 폴더째 삭제), DDL 도구는 영구 `scripts/db/`
firebase-admin 은 로그인 때문에 앱에 남으므로 같은 `node_modules` 를 쓴다. 이 폴더만 `firebase-admin/firestore` 를 허용한다.

| 명령 | 하는 일 |
|---|---|
| `count` | 컬렉션·하위 컬렉션별 count 집계(1천 건당 읽기 1) → N·필요 읽기 수 출력. 하루 4.5만을 넘으면 멈춤. 모르는 컬렉션 ID 목록도 출력(파티션 생성기 입력) |
| `dump` | `settings({ useBigInt: true })` 로 읽는다(정수 원시값 보존 — 안전 범위 밖이 하나라도 있으면 목록 출력 후 멈춤). `listCollections` → `listDocuments`(상위 문서가 없는 경우 포함) → `getAll` 300개씩 → NDJSON `{collection,parent_path,id,data,create_us,update_us}`, 출력은 저장소 밖 OS 임시 폴더. 하위 컬렉션은 문서마다 `listCollections`(완전 모드), 한도가 빠듯하면 코드의 하위 ID 11종을 collectionGroup 으로(알려진 모드) |
| `load --schema` | 한 트랜잭션에서 delete → 500행씩 insert(커밋 전까지 읽기는 이전 사본을 봄) |
| `verify` | 컬렉션별 건수 + 문서별 sha256(정규 JSON `{path,data,create_us,update_us}`) 전건 일치 + 어댑터로 무작위 5건/컬렉션 읽어 다시 인코딩한 값 일치 → 차이 0 |
| `rehash` | 덤프가 끝난 뒤 Firestore 를 다시 전량 읽어 경로 집합·문서별 해시가 덤프와 같은지 본다 — 다르면 잠금 중 누군가 썼다는 뜻, 해제 금지 |
| `freeze on/off` | `fs.meta write_freeze` 를 바꾼다(어댑터가 5초 캐시로 읽음, 재배포 불필요) |
- **D-1 리허설**(16:00 KST 한도 초기화 뒤): DDL 적용 → count → dump → `fs_rehearsal`·`fs` 적재(`fs` 는 잠금 켬) → verify → 두 앱 Preview(`FSDB_SCHEMA=fs_rehearsal`, 역할 `coway_rehearsal`, 비상 접수 표 `failover_leads_rehearsal`) → SU8 도구 + §7-1 리허설 조건. 하나라도 FAIL 이면 컷오버를 미룬다.
- **D 컷오버**(16:00 뒤, 잠금 시간대는 사장님 승인):
  ① 두 앱 Production 동시 배포. 새 빌드는 잠금 상태(`fs` 에는 전날 사본)로 뜬다 → 옛 빌드가 내려간 순간(T_f)부터 Firestore 쓰기 주체가 사라진다. 60초 대기 후 옛 배포 런타임 로그(`vercel logs <옛 배포 주소>`)에 T_f+30초 뒤 요청 0 확인.
  ② 최종 dump → load → verify → `rehash`. 통과 조건: verify 차이 0 + rehash 차이 0(덤프 중 원본 무쓰기 증명) + count 재집계 = 덤프 건수.
  ③ `freeze off`(T_u) → 확인: health DB 왕복, 홈 첫 화면, 관리자 로그인·리드 목록, 시험 리드 1건 쓰기 → 재조회 건수, 시험 계정 비활성화 → Firebase 콘솔, 잠금 중 비상 접수 건 정확히 한 번 재처리(§7-1) → 24시간 감시.
- 잠금 15분 동안: 화면 읽기는 됨(전날 사본). 관리자 저장·로그인 기록 갱신은 안 됨(로그인 실패 가능 — 미리 알림). 손님 상담 신청은 code 14 → 기존 비상 접수(`failover_leads`).
  재처리 크론(`failoverReplay.ts`·`failoverReplayState.ts` reap)은 잠금 중 **아무것도 잡지 않는다**(lease·시도 횟수·실패 처리 금지). 해제 직후 1회 수동 실행 + 10분 크론으로 처리한다(`idempotencyKey = 비상 접수 id` 라 두 번 돌아도 1건).
- 읽기 예산: D-1 은 dump N(+완전 모드 N), D 는 dump N + rehash N. 하루 4.5만을 넘으면 알려진 모드로, 그래도 넘으면 하루 Blaze — 그때 사장님께 묻는다.
- 되돌리기: 해제 전이면 이전 배포로(Firestore 는 잠금 시점 그대로, 손실 0). 해제 뒤면 이전 배포 + `update_us > T_u` 인 행 목록(살아 있는 행 = 바뀐 문서, 삭제 표식 = 지운 문서)을 사람이 다시 입력. Firebase env 는 14일 유지.
- 결과물: `_prod_batches/SUPABASE_CUTOVER/{count,verify,rehash,rehearsal}/*.json` — 경로·해시·건수만. 덤프 파일은 커밋 금지(secret-scan), 14일 뒤 삭제.

## 5. 인증 — Firebase Auth 유지, Firestore 의존만 제거 (질문 5)
- 그대로: 클라이언트 `firebase/auth`(AdminLoginForm·AdminSignUpForm·AdminAuth·createAppClient `getIdToken`·ClientErrorsPanel), `server/firebaseToken.ts`(jose + Google JWKS), `firebaseAuth.ts` 로직, `sdk.ts` 세션 JWT, otplib MFA, 오너 자동 승격, `admin-qa/auth.mjs` createCustomToken.
- 데이터는 옮긴다: users 문서·`users/{openId}/sessions`·MFA 비밀(봉투 암호화 그대로)·역할. `getUserByOpenId`·`upsertUser`·`sessions.ts` 는 코드 변경 없이 어댑터를 탄다.
- **앱 초기화 분리**: `initializeApp(cert(sa))` 가 지금 `_core/firestore.ts:53` 안에 있다. 그대로 교체하면 `routers/admin.ts:15 getAuthClient()` 의 `getAuth()` 가 "default app does not exist" 로 실패하고, `disableAuthUser` 는 감사 로그만 남기고 넘어간다(퇴사자 계정이 Firebase 에서 안 막힘).
  → `server/_core/firebaseAdmin.ts`(신규, 지연 초기화) + `getAuth(getFirebaseAdminApp())`. 시험 1개 + 컷오버 날 확인(§4 ③).
- 허용 목록: customer 는 `firebase-admin/app`·`firebase-admin/auth` 만 남긴다. partners 는 로그인이 없어 firebase-admin 의존성 자체를 뺀다.
- 환경변수: `FIREBASE_SERVICE_ACCOUNT_JSON`·`FIREBASE_PROJECT_ID`·`VITE_FIREBASE_*` 유지, `FIRESTORE_EMULATOR_HOST`·`GCLOUD_PROJECT` 제거. 추가 `SUPABASE_DB_URL`·`SUPABASE_DB_CA`·`FSDB_SCHEMA`·`FSDB_POOL_MAX`·`FAILOVER_LEADS_TABLE`(check-env-doc 문서에).

## 6. 시험 (질문 6)
- `_core/firestore.js` 목 247곳은 그대로 둔다(어댑터를 안 지나므로 아래 4층이 대신 본다). `firebase-admin/firestore` 를 쓰는 시험 31파일(import 18·vi.mock 13)은 코드모드로 경로를 바꾼다 — vi.mock 을 안 바꾸면 목이 헛돈다.
- ① 골든: SU3 가 시나리오 약 50개를 Firestore 에뮬레이터 + firebase-admin 으로 녹화한다(자동 ID→`{"$autoid":20}`, 서버 시각→형·순서만, 오류→code). 어댑터 + PGlite 결과가 같아야 한다.
  묶음: 단건 쓰기 8, merge·update·FieldPath 6, 변환 5, 전제조건·createTime/updateTime 변화·삭제 뒤 재생성 7, 쿼리 12(형 엄격·없는 필드·`metrics.ts:44` 모양·부등호 암묵 정렬·커서 2형·!=null·count·select), collectionGroup(부모가 다른 같은 ID·깊이가 다른 부모·커서) 4, 상한(in 31개·batch 501개) 2, getAll·경로 3, 배치·트랜잭션 순서 2, Timestamp JSON 모양 1.
- ② PGlite 통합: `*.integration.test.ts` 5파일의 `getTestDb()` 를 어댑터 + PGlite 로(시험마다 truncate) → `test:integration`·check-integration 게이트에 에뮬레이터가 필요 없다. 결함 주입 래퍼(40001·연결 끊김)로 재시도/비재시도 규칙.
- ③ 로컬 실 PG(SU12, 하네스, **건너뛰면 FAIL**): §7-1 SU9·SU12 의 경주 시험 전부.
- ④ Preview 실전(리허설, 실 Supavisor·SSL): 부하 = 동시 20·50, 5분, 공개 읽기 70·관리자 읽기 20·시험 쓰기 10(시험 문서 표식, 방문 기록 API 는 부르지 않음) → p50·p95·오류율·연결 수.
  장애 주입 = 부하 중 `pg_terminate_backend`(coway_rehearsal 만) → 오류율 1% 미만 / `FSDB_POOL_MAX=1` + 동시 50 → 대기만, 5초 넘으면 code 14 / 역할 `statement_timeout 50ms` → code 4 로 빨리 실패·함수 30초 안 / 부하 뒤 5분 연결 감쇠 / 같은 키 상담 2건 동시 → 1건.
- 새 게이트(전부 일부러 위반을 심어 FAIL 확인): `fs-schema-sync`·`fs-index-plan`(§2-5), `tx-side-effects`(§7-1 SU9), `no-firestore`(§7-1 SU10).

## 7. 배치 계획 (질문 7) — 계약 `SU<n>`, verify 는 전부 `npm run harness` + §7-1, owns 는 계약 때 명령으로 열거·개수 대조
| 배치 | 내용 | owns 요지 | 선행 | 추가 검증 |
|---|---|---|---|---|
| SU0 | 의존성 `pg`·`@types/pg`·`@vercel/functions`, dev `@electric-sql/pglite` | package.json·lock 만(레인 설치 금지, 클로드가 main 에서) | — | tsc |
| SU1 | 값·코덱(µs 계약·안전 정수·정규 JSON)·경로·오류·시한(ALS) | `fsdb/{values,codec,paths,errors,deadline}.ts`+시험 | SU0 | 코덱 왕복·Timestamp JSON 모양 |
| SU2 | DDL(삭제 표식·`fs_path_key`)·파티션/색인 생성기(복합 68 + 단일 필드 + 그룹)·`fs-schema-sync`·DDL 적용 도구 | `supabase/migrations/**`, `scripts/db/**`, `scripts/harness.mjs` | SU0 | 생성 결과 = 명세, PGlite 에 0001+0002 적용 |
| SU3 | 적합성 시나리오·에뮬레이터 녹화기(자체 임시 firebase.json)·골든 | `fsdb/conformance/**`, `scripts/fs-to-pg/record-goldens.mjs` | SU0 | 녹화 2회 결과 동일 |
| SU4 | 드라이버(pg 풀 1·ALS·attachDatabasePool·시한)·PGlite 시험 드라이버·참조·스냅숏·단건 쓰기·쓰기 잠금 검사·Firestore 뼈대 | `fsdb/{driver,txContext,refs,snapshot,write,freeze,index,query,types}.ts`, `fsdb/testing/**` | SU1·SU2 | 단건 골든 |
| SU5 | 이관 도구: count·dump·load·verify·rehash·freeze | `scripts/fs-to-pg/{count,dump,load,verify,rehash,freeze,lib}.mjs`+시험 | SU1·SU2 | §7-1 |
| SU6 | merge·update·변환·전제조건·삭제 표식·update_us 단조·batch 500·SAVEPOINT | `fsdb/{writeMerge,transforms,batch,write}.ts` | SU4 | 쓰기 골든 |
| SU7 | 쿼리 컴파일러 전부(정렬 규칙·그룹 전체 경로·in 30·`not deleted`)·느린 쿼리 기록·`fs-index-plan` 게이트 | `fsdb/{query,queryCompile,cursor}.ts`, `scripts/db/check-index-plan.mjs` | SU4·SU3 | §7-1 |
| SU8 | 리허설 도구: 연결 실측·`fs-explain-real`·Preview 부하·장애 주입·잠금 중 비상 접수 E2E 스크립트(로컬 PG 로 문법 시험) | `scripts/fs-to-pg/rehearsal/**` | SU5·SU7 | 로컬 PG 에서 한 번씩 실행 |
| SU9 | 트랜잭션(§2-4)·전체 골든 러너·실 PG 경주 시험 파일·`tx-side-effects` 게이트·tripwire·위반 수정 | `fsdb/{tx,txRetry,tripwire}.ts`, `fsdb/index.ts`, `fsdb/conformance.test.ts`, `fsdb/*.race.pg.test.ts`, `scripts/check-tx-side-effects.mjs` + 위반 파일(명령 열거) | SU6·SU7 | §7-1 |
| SU10 | customer 전환: 코드모드(server 104 + 시험 31, vi.mock 13, `FirebaseFirestore.*` 50곳 → import type), `_core/firestore.ts` 교체, `firebaseAdmin.ts` 분리, `app.ts` 시한 미들웨어, health DB 왕복, 시드 가드 = DB 주소 판정(`catalogSeedGuard.ts`), 재처리 크론 잠금 건너뛰기·`FAILOVER_LEADS_TABLE`, integration.setup → PGlite, `no-firestore` 게이트 | 명령 열거(`firebase-admin/firestore`·`FirebaseFirestore.`·`firestoreEmulatorHost` grep) + 위 파일 | SU9 | §7-1 |
| SU11 | partners 포팅: fsdb 복사·`_core/firestore.ts` 교체·코드모드(14파일·`FirebaseFirestore` 5곳)·코덱 골든 해시 동일 검사·시한 미들웨어·firebase-admin 제거·일회성 스크립트 2개 | `partners-recruiting/**` 명령 열거 | SU9 | partners tsc·vitest·harness |
| SU12 | QA 레인 실 PG(embedded-postgres, 안 되면 Docker postgres:17)·시드 export → NDJSON·lane-guard·firestore-dump·prod-a1-run·prod-cleanup·`provision.cjs` 전환·하네스 경주 단계·로컬 dev 기본 DB = 로컬 PG | `scripts/admin-qa/**`, `provision.cjs`, `scripts/harness/pg-race.mjs`, `scripts/harness.mjs`, package.json(dev 1) | SU10·SU11 | §7-1 |
| SU13 | 일회성 Firestore 스크립트 삭제/어댑터화(안전 가드 = DB 주소 판정), `ops-firestore-index-ttl.mjs` 삭제, 미추적 `.git-tmp-bundle/` 정리. **백업·규칙은 손대지 않음** | `scripts/*`(admin-qa·fs-to-pg·db·harness·backupFirestore 제외, 명령 열거) | SU10 | `no-firestore` 허용 목록이 기한부 2개만 남음 |
| 리허설 | §4 D-1 | — | SU0~SU13 합류 + main 하네스 | §7-1 |
| 컷오버 | §4 D ①②③ | — | 리허설 전부 PASS + 사장님 승인 | §7-1 |
| SU14 | (컷오버 뒤) 백업 전환 **2단계**: ① pg_dump 암호화 → R2 야간 워크플로 + 복원 연습 워크플로 추가 ② ①의 생성·복원 성공 기록을 확인한 **다음 계약**에서 `firestore-backup.yml`·`backupFirestore.mjs`·`restore-rehearsal.yml`·루트 `firebase.json`·`firestore.rules` 삭제, `security-architecture.md` 진실원 문구, `no-firestore` 허용 목록 정리 | ① `.github/workflows/pg-backup*.yml`·백업 스크립트 ② 삭제 대상 파일·규칙 1 | 컷오버 | ① 수동 실행 1회 + 복원 행 수 일치 ② ①의 기록 파일이 있어야 시작 |
| SU15 | 이중화 정리 ① 상담: 사본 쓰기(`consultation_leads` 미러·`leadVault`·`backupReconcile`·reconcile-backups 크론) 삭제. **비상 접수 `failover_leads` + 10분 재처리는 남긴다**(풀러만 죽는 장애 대비 — 10-06 코빌웹 "tenant not found", 잠금 중 접수도 이 길) | 호출자 grep 전건 열거, `cron.yml` | 컷오버 | 상담 접수 시험 |
| SU16 | 이중화 정리 ② 공개 읽기 사본: supabaseSnapshots·publicReadFallback·publicReadPrime·loadLock·publicRefresh·health 카나리·analytics 의 Firestore 경로. **먼저** 사본에만 있는 진실(`hiddenReviews.ts:71` 숨김 목록 = Redis + public_snapshots)을 fs 문서로. Redis 캐시·24시간 보관본(HOT7)은 유지 | 호출자 grep 전건 열거 | SU15 | 숨긴 후기 재노출 0 |
- 물결: W0 SU0 → W1 SU1·SU2·SU3 → W2 SU4·SU5 → W3 SU6·SU7 → W4 SU8·SU9 → W5 SU10·SU11 → W6 SU12·SU13 → 리허설 → 컷오버 → SU14①·SU15(병렬) → SU14②·SU16.
  임계 경로 8단 → **작업 10~12시간 + 리허설 2시간 + 컷오버 1시간(추정)**. 배치마다: agy 구현 → 클로드가 main 에서 harness → 코덱스 적대 검수 → 합류. 같은 물결 안 owns 겹침 0. SU12 가 실패하면 리허설로 가지 않는다.

### 7-1. 배치별 필수 FAIL 조건 (코덱스 2차 — 하나라도 어기면 합류·진행 금지)
- **SU5**: ① `useBigInt` 로 읽은 정수가 ±2^53−1 밖이면 FAIL(목록 출력) ② 해시는 §2-2 정규 JSON 으로 데이터 + create_us + update_us 를 함께 — 시험에서 메타 1µs·정수 1 차이를 심으면 FAIL 이 나야 한다 ③ `rehash` 는 경로 하나 추가·삭제·내용 1바이트 변경을 각각 잡아야 한다.
- **SU7**: ① collectionGroup 정렬·커서 끝 키 = `(fs_path_key(parent_path), id)` — 부모만 다른 같은 ID 2개, 깊이가 다른 부모 시나리오가 골든과 같아야 한다 ② `fs-index-plan` 에 그룹 색인 포함, `enable_seqscan=off` 에서 그 색인을 안 쓰면 FAIL ③ 모든 쿼리에 `not deleted` 가 붙는지 컴파일 결과 단언.
- **SU9**: ① `tx-side-effects` 게이트: 모든 `runTransaction` 콜백 본문(74~82곳, 개수 = grep 개수)에서 `fetch`·`axios`·`http(s).request`·문자(aligo)·카카오·메일·PostgREST(`/rest/v1`) 호출 0. 남는 건 콜백 밖으로 빼거나 `messageJobs` 결정적 ID 로 — **목록 보고만으로는 불합격**.
  ② tripwire: 시험·QA 에서 트랜잭션 콜백이 살아 있는 동안 나가는 HTTP(Sentry·Upstash 제외)는 예외를 던진다(운영은 Sentry 기록) ③ 실 PG 경주 시험 파일: 같은 키 create 2건 → 문서 1개·두 번째 code 6 뒤 재조회 성공 / 삭제→재생성·동시 update 에서 update_us 엄격 증가, 삭제 전 읽은 `lastUpdateTime` 전제조건은 반드시 code 9 / 예약 겹침 차단 / 첫 increment 동시 2건 / 콜백 안 create 실패 뒤 바깥 커밋(SAVEPOINT).
- **SU10 `no-firestore`**: 대상 = 두 앱·저장소 루트의 파일 시스템 전체를 직접 훑는다(git 추적 여부·ignored 무관). 제외 폴더는 `node_modules`·`.git`·`dist`·`server-dist`·`.vercel`·`_prod_batches`·`_archive` 만.
  확장자 `.ts .tsx .js .jsx .mjs .cjs .json .yml .yaml .sh .ps1 .bat`(`.md` 문서 제외 → 설계 문서 자체는 안 걸림). 금지 문자열 `firebase-admin/firestore`·`@google-cloud/firestore`·`firebase/firestore`·`firestore.googleapis.com`.
  동적 로드(`require(`·`import(`·`createRequire` 의 인자가 문자열 리터럴이 아님)는 허용 목록 밖이면 FAIL. vitest `resolve.alias` 로 금지 모듈을 "불러오면 던지는" 가짜로 바꿔 런타임 우회도 잡는다.
  허용(기한부): `scripts/fs-to-pg/**`(D+14), `backupFirestore.mjs`·`firestore-backup.yml`(SU14②), 게이트 파일 자신. `--selftest` 가 임시 폴더에 정적 import·require·REST 주소·`require("firebase-admin/"+"firestore")`·템플릿 import·createRequire 6가지를 심어 전부 잡는지 확인 — 하네스가 매번 돈다.
- **SU12**: ① SU9 경주 시험 전부가 로컬 실 PG 에서 통과(건너뛰면 FAIL) ② 잠금 중 비상 접수 단위 E2E: 잠금 켬 → 재처리·reap 2회 호출 → `failover_leads` 행 상태·lease·시도 횟수 불변 → 해제 → 1회 실행에 상담 1건, 다시 실행해도 1건 ③ 로컬 서버를 모듈 로드 기록 훅으로 띄워 QA 흐름을 돌린 뒤 Firestore 모듈 로드 0.
- **리허설**: Preview 에서 ② 를 실제 PostgREST·`failover_leads_rehearsal` 로 다시(운영 크론이 리허설 건을 못 집게 표 분리) + §6 ④ 전부 + `fs-explain-real` + 연결 실측 기록 + 롤백 연습.
- **컷오버**: ① 옛 배포 로그에 T_f+30초 뒤 요청 0 ② verify 차이 0 ③ `rehash` 차이 0 + count 재집계 일치 — 셋 다 통과해야 `freeze off`. ④ 해제 뒤 10분 안 잠금 중 비상 접수 건(최소 시험 리드 1건) 정확히 한 번 상담으로, 다시 돌려도 그대로.

## 8. 양쪽 정렬 (customer-home ↔ partners-recruiting)
- 같은 DB·같은 `fs.docs`·같은 `FSDB_SCHEMA`·같은 역할. 공유 컬렉션 19개(`collections.parity.test.ts`) 시험 유지. 파티션 생성기는 두 앱 코드를 다 읽는다(읽기만).
- 코덱이 한 글자라도 다르면 상대 앱이 깨진다. 어댑터는 customer 가 원본, partners 는 **복사본**(관리 개별 원칙). partners 하네스가 두 앱 코덱 골든 파일 해시가 같은지 본다(check-node-engines 처럼 옆 폴더 읽기만).
- Preview·컷오버·쓰기 잠금·되돌리기는 **두 앱 동시**다. 한쪽만 옮기면 상담이 두 저장소로 갈라진다.
- partners 는 트랜잭션 0·로그인 0. `customer-home/shared/consultationCore.ts` 는 db 를 주입받으므로 partners 어댑터가 `create`·`add`·`count`·`getAll` 을 지원하면 된다(기존 교차 import 는 범위 밖).

## 9. 위험·미해결 (질문 8)
1. 흉내 못 내는 것: 실시간 구독·`$` 시작 필드·null 외 `!=`·array-contains(사용 0곳 → "미지원" 오류로 즉시 드러남). 콜백 안 단독 쓰기는 바깥과 함께 롤백된다(§2-4).
2. 문자열 정렬: jsonb 문자 비교는 DB 기본 정렬 규칙을 따른다(Firestore 는 바이트 순). 리허설에서 `datcollate` 확인 — `C`/`C.UTF-8` 이 아니면 대소문자·한영 섞인 이름 순서가 바뀐다(골든 한글 시나리오).
3. 정적 추출이 놓친 조회 필드 → `fs-explain-real`·느린 쿼리 기록이 잡는다. 새 조회 필드는 `fs-schema-sync` 가 재생성을 요구하고 그 SQL 은 배포 전에 적용한다(지금의 "색인 배포 필요" 와 같은 절차).
4. 시드·운영 스크립트·로컬 dev·`_tools/ops/admin-qa-drive.mjs`·`firestore-sample.mjs`·dispatch-discipline §8 이 에뮬레이터 주소나 운영 Firestore 를 전제한다 → DB 주소 판정·로컬 PG 기본(SU10·SU12·SU13). 저장소 밖 도구와 공통 규칙 원본은 클로드가 고친다(check-rules `--sync`).
5. Preview 에 실데이터 사본이 올라간다 → Vercel 배포 보호 확인, 컷오버 뒤 `fs_rehearsal`·`failover_leads_rehearsal` drop. 덤프 파일 개인정보 → §4. 삭제 표식은 내용을 비워 14일만 경로가 남는다.
6. 잠금 중 관리자 로그인 실패 가능(`upsertUser`·세션 쓰기). 15분 안내로 감수.

**미확인(추측 금지 — 해당 배치·리허설 첫 단계에서 확인)**
- 운영 문서 수 N·실제 하위 컬렉션 종류(`count`). Supabase 지역·요금제·`datcollate`·Pool Size·Max Client Connections·`max_connections`.
- Vercel Fluid compute 여부(풀 1 유지 근거). Supavisor 가 사용자 정의 역할 `coway_app.<ref>` 접속을 받는지 — 안 되면 postgres 역할(최소 권한 포기, 기록).
- embedded-postgres 가 이 PC(Windows, 한글 경로)에서 initdb 되는지 — 데이터 폴더는 ASCII 임시 경로, 안 되면 Docker(10-17 데몬 꺼짐).
- 부등호 암묵 정렬·`in`/batch 상한·Timestamp JSON 모양·`useBigInt` 동작의 실제 Firestore 결과 → 에뮬레이터 녹화로 확정(에뮬레이터 특성이 섞일 수 있음).
