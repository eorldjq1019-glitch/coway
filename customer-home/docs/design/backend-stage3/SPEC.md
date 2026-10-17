> 판정 기준(사장님 취지): "파이어베이스가 죽어도 손님 데이터 0 손실 + 사이트 계속 동작. 나중에 하나로 통일."

# SPEC — 고객 홈 백엔드 이중화 3단계 기능명세 · 2026-10-17

> 짝 문서 `PRD.md`(사장님 결정 3건 전 초안). 코드 근거는 main `45c0b1b`(10-17) 실측. **(미확인)** = 확인 안 함, 추측 금지 대상.
> 쓰이는 곳: 배치 계약서(PLAN.md)의 `design:` 대상. 새 화면·라우트 없음(기존 관리자 화면에 띠·숫자만) → FLOW·WIREFRAME 생략. 계약 전 코덱스 적대 검수 → `REVIEW.md`.

## 0. 용어·불변식
- **원본** = Supabase `content_docs` 행. **사본** = 같은 컬렉션·같은 id 의 Firestore 문서. **깃발** = env `CONTENT_SOURCE_COLLS`(쉼표 목록, 예 `storeReviews`) — 들어 있는 컬렉션만 원본이 Supabase. 읽는 곳은 `isSourceColl(coll)` 하나.
- I1 한 컬렉션 = 한 원본. 깃발 켠 컬렉션을 Firestore 에 직접 쓰는 코드는 복제기(F3)·후기 비상 접수(F5)뿐(게이트 G1).
- I2 진짜 삭제 금지. 삭제 = `deleted_at` + `data='{}'`(지운 후기 원문을 남기지 않는다). 사본에서는 문서를 실제 삭제.
- I3 버전은 원본에서만 올린다(단조, 되살려도 이어서). 사본은 더 낮은 버전으로 덮이지 않는다(가드 문서).
- I4 Supabase 장애 중 깃발 컬렉션 쓰기는 거부(Firestore 로 대신 쓰지 않음). 손님 후기 접수(F5)만 예외.
- I5 화면은 원본을 먼저, 원본 실패 때만 사본을 읽는다. 깃발 컬렉션은 `public_snapshots` 에 쓰지 않는다(사본 덮어쓰기 동결 SUP5C2 재발 차단).
- 규칙 개정: `.agents/rules/security-architecture.md` §1(진실원 = Firestore)·§4(auditLogs 전건)는 첫 전환 배치(S5b) owns 에 넣어 "깃발 컬렉션의 진실원은 `content_docs`, 변경 원장은 `content_audit`" 로 고친다. 안 고치면 agy 가 옛 규칙대로 되돌린다.

## 1. 데이터 — `docs/supabase_coway_schema.sql` 7절로 추가(사장님 SQL 편집기 1회)
```sql
-- 7. ST3 content_docs — 관리자 콘텐츠 원본(Firestore 문서와 1:1). 삭제는 deleted_at + 내용 비움.
CREATE TABLE IF NOT EXISTS public.content_docs (
  coll TEXT NOT NULL CHECK (coll IN ('storeReviews','storeBanners','storeCategories','systemConfigurations',
    'products','productRentalPlans','productPositions','promotionRules','productCompatibilityRules')),
  id TEXT NOT NULL CHECK (length(id) BETWEEN 1 AND 160 AND position('/' IN id) = 0),
  data JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(data) = 'object'),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  deleted_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by TEXT NOT NULL DEFAULT 'system',
  repl_version INTEGER NOT NULL DEFAULT 0,
  repl_attempts INTEGER NOT NULL DEFAULT 0,
  repl_next_at TIMESTAMPTZ,
  repl_error TEXT,
  repl_pending BOOLEAN GENERATED ALWAYS AS (repl_version < version) STORED,
  PRIMARY KEY (coll, id),
  CONSTRAINT content_docs_no_secret CHECK (coll <> 'systemConfigurations' OR COALESCE(data->>'isSecret', '0') = '0')
);
CREATE INDEX IF NOT EXISTS idx_content_docs_repl ON public.content_docs (updated_at, coll, id) WHERE repl_pending;
ALTER TABLE public.content_docs ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.content_audit (
  op_id TEXT NOT NULL, coll TEXT NOT NULL, doc_id TEXT NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('put','patch','delete')), version INTEGER NOT NULL,
  actor TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (op_id, coll, doc_id)
);
ALTER TABLE public.content_audit ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.content_audit_worm() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'CONTENT_AUDIT_WORM'; END $$;
DROP TRIGGER IF EXISTS trg_content_audit_worm ON public.content_audit;
CREATE TRIGGER trg_content_audit_worm BEFORE UPDATE OR DELETE ON public.content_audit
  FOR EACH ROW EXECUTE FUNCTION public.content_audit_worm();

CREATE OR REPLACE FUNCTION public.apply_content_changes(p_op_id TEXT, p_actor TEXT, p_changes JSONB)
RETURNS JSONB LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE c JSONB; cur content_docs%ROWTYPE; live INT; nd JSONB; nv INT; res JSONB := '[]'::jsonb;
BEGIN
  IF EXISTS (SELECT 1 FROM content_audit WHERE op_id = p_op_id) THEN
    RETURN (SELECT jsonb_build_object('replayed', true, 'docs', jsonb_agg(jsonb_build_object('coll', coll, 'id', doc_id, 'version', version)))
            FROM content_audit WHERE op_id = p_op_id);
  END IF;
  FOR c IN SELECT value FROM jsonb_array_elements(p_changes) ORDER BY value->>'coll', value->>'id' LOOP
    SELECT * INTO cur FROM content_docs WHERE coll = c->>'coll' AND id = c->>'id' FOR UPDATE;
    live := CASE WHEN FOUND AND cur.deleted_at IS NULL THEN cur.version ELSE 0 END;
    IF jsonb_typeof(c->'expected_version') = 'number' AND live <> (c->>'expected_version')::INT THEN
      RAISE EXCEPTION 'CONTENT_CONFLICT %/%', c->>'coll', c->>'id';
    END IF;
    nd := CASE c->>'op' WHEN 'put' THEN c->'data'
                        WHEN 'patch' THEN CASE WHEN live > 0 THEN cur.data || (c->'data') END
                        WHEN 'delete' THEN '{}'::jsonb END;
    IF nd IS NULL OR jsonb_typeof(nd) <> 'object' THEN
      RAISE EXCEPTION 'CONTENT_BAD_CHANGE %/%', c->>'coll', c->>'id';
    END IF;
    nv := COALESCE(cur.version, 0) + 1;
    INSERT INTO content_docs (coll, id, data, version, deleted_at, updated_by)
    VALUES (c->>'coll', c->>'id', nd, nv, CASE WHEN c->>'op' = 'delete' THEN NOW() END, p_actor)
    ON CONFLICT (coll, id) DO UPDATE SET data = EXCLUDED.data, version = EXCLUDED.version,
      deleted_at = EXCLUDED.deleted_at, updated_at = NOW(), updated_by = EXCLUDED.updated_by,
      repl_attempts = 0, repl_next_at = NULL, repl_error = NULL;
    INSERT INTO content_audit (op_id, coll, doc_id, op, version, actor)
    VALUES (p_op_id, c->>'coll', c->>'id', c->>'op', nv, p_actor);
    res := res || jsonb_build_array(jsonb_build_object('coll', c->>'coll', 'id', c->>'id', 'version', nv));
  END LOOP;
  RETURN jsonb_build_object('replayed', false, 'docs', res);
END $$;
REVOKE ALL ON FUNCTION public.apply_content_changes(TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_content_changes(TEXT, TEXT, JSONB) TO service_role;
NOTIFY pgrst, 'reload schema';
```
- `repl_pending` 생성 열 + 부분 색인 = "바뀐 것만" 커서(PostgREST 에는 열끼리 비교하는 필터가 없다).
- 함수는 `(coll,id)` 순으로 잠근다(교착 방지). 한 목록에 같은 문서 두 번 → `content_audit` 기본키 충돌로 전체 거부(앱이 합쳐 보낸다). `expected_version` 은 숫자일 때만 검사(0 = "없거나 지워졌어야 함").
- PostgREST 응답: `CONTENT_CONFLICT`·`CONTENT_BAD_CHANGE` → 400(P0001), 같은 op 동시 재실행 → 409(23505).
- 이것이 첫 RPC 다. Supabase 는 새 함수에 실행권을 넓게 준다 → `REVOKE … FROM PUBLIC, anon, authenticated` 필수(S1 시험이 확인). 표는 RLS 켜짐·정책 없음 = 서버 키만.

## 2. 기능 명세
### F1 원본 읽기 — `server/db/contentDocs.ts`(신규) `listDocs(coll, {includeDeleted})`·`getDoc(coll, id)`
- 처리: `GET content_docs?coll=eq.<c>&select=id,data,version,deleted_at&order=id.asc&limit=500[&id=gt.<마지막 id>][&deleted_at=is.null]` 를 500행씩 반복(Supabase 기본 최대 1,000행 잘림 방지). 3초 상한. `{"$ts":ISO}` → ISO 문자열로 풀어 `{id, ...data, version}`(Firestore 문서 모양)으로 반환 → 기존 변환(`toIsoString` 등) 재사용.
- 예외: 시간 초과·5xx·연결 실패 → Supabase 차단기 열기(60초, 그 뒤 시험 1회) + `SourceUnavailableError`(호출자가 사본으로 대체). 열림 중엔 기다리지 않고 즉시 같은 오류.
- 권한: 서버 전용(service_role). 브라우저 직접 접근 없음.
### F2 원본 쓰기 — 같은 파일 `applyChanges(changes, {actor})`
- 입력 `[{coll, id, op:'put'|'patch'|'delete', data?, expected_version?}]` → 출력 `{docs:[{coll,id,version}], replicated}`.
- 처리: ① 검사 — 깃발 컬렉션인지, Firestore 호환(배열 안 배열 금지·900KB 이하·`$ts` 예약 키·빈 키 금지), `systemConfigurations` 는 `PUBLIC_CONFIG_KEYS` 7개만 ② op_id = `randomUUID()` ③ RPC ④ 같은 요청 안에서 F3 `replicatePending({limit:20, budgetMs:4000})` 를 **기다린 뒤** 응답(Vercel 은 응답 뒤 작업을 얼린다). 사본 실패해도 요청은 성공(`replicated:false`).
- 예외: `CONTENT_CONFLICT` → TRPC `CONFLICT`(기존 문구 "다른 관리자가 먼저…"), `CONTENT_BAD_CHANGE` → `NOT_FOUND`, 연결 실패 → `SERVICE_UNAVAILABLE` "원본 저장소 장애 — 복구 후 다시 저장"(I4), 409 → 이미 반영(성공).
- 감사: RPC 가 같은 거래로 `content_audit` 1행(누가·무엇·버전·언제, 내용 없음, WORM). 기존 Firestore `auditLogs` 기록은 유지하되 실패해도 요청을 실패시키지 않는다(원본은 이미 반영).
- 권한: 부르는 기존 프로시저 권한 그대로(`managerProcedure` 등). `server/_core/supabase.ts` 에 `rpc(fn, args)` 추가(약 15줄, 140 → 155줄).
### F3 복제기 — `server/db/contentReplicate.ts`(신규), 상세 §3
- 호출 셋: F2 직후 / 10분 예약 `/api/cron/replicate-content`(`verifyCronAuth`, `cronBackupRoutes.ts` 51줄 쪽에 — `cronRoutes.ts` 197줄, `.github/workflows/cron.yml` */10 단계 추가) / 관리자 [다시 시도](`managerProcedure`).
### F4 후기 원본 전환(MVP) — `storeReviews.ts`·`storeReviewSubmit.ts`·`hiddenReviews.ts`·`publicReadPrime.ts`
- 읽기: `loadPublicReviews`·`listAdminReviews` 가 `listDocs('storeReviews')` 를 읽고 같은 거르기(isSample·visible·`applyOfficialReplacement`). `SourceUnavailableError` 면 기존 Firestore 읽기(사본).
- 숨김 판정: 원본에서 걸러진 공개 목록 + Redis 집합 `pub:v1:hidden:reviews`(즉시 반영·오래된 캐시 거르기, `SADD`/`SREM` 만). 사본 `reviews:hidden` 읽기·쓰기와 읽고-합치고-통째로 쓰기(`hiddenReviews.ts` 84~91·112~120·131~138행)는 삭제. Redis 실패는 요청 실패가 아님(원본이 진실 — 다른 서버 메모리 캐시 최대 60초는 남음).
- 숨김·해제 `moderateReview`: `getDoc` → 공식몰 승인 금지 검사 → patch `{visible, moderation, moderatedAt}`(expected_version 없음 — 숨김은 여러 번 해도 같다) → Redis → `invalidatePublicRead('reviews')`.
- 삭제 `deleteReview`: op delete → Redis `SADD` → 무효화.
- 손님 접수 `submitPendingReview`: 제품 확인을 Firestore 직접(42행) 대신 캐시된 전체 목록(`listAllAdminProducts`)으로. put(`expected_version:0`, id = `requestId ?? randomUUID()`), 충돌이면 `getDoc` 비교(같은 제품·본문·ipHash 면 성공, 아니면 CONFLICT — 지금 규칙). Supabase 장애면 F5.
- `primePublicRead`: 깃발 키 `reviews:all` 은 `pushSnapshot` 생략. 전환 때 사본 행 `reviews:all`·`reviews:hidden` 삭제. `cachedPublicRead`(193줄)는 손대지 않는다 — 사본 행이 없으니 3단계를 그냥 지나간다(`ponytail:` Supabase 장애 첫 요청은 최대 3초 더 걸림, C1 에서 정리).
- 스크립트: `scripts/apply-official-reviews.mjs`·`seed-store-sample-reviews.mjs`·`admin-qa/scenarios/write-safe-storeSite.mjs`(87행 직접 쓰기)는 F2 경유로. 공용 시드 쓰기 `server/db/storeSeed.ts` 104행 `applySeedDocs`(카테고리·후기 시드가 씀)는 컬렉션 이름을 변수로 받아 G1 글자 검사에 안 걸린다 → 깃발 컬렉션이면 F2 로 보내고 동작 시험으로 고정.
### F5 손님 후기 비상 접수 — Supabase 장애 중에만
- Firestore `storeReviews/{id}` 에 `_pendingImport: true` 를 붙여 `create`(지금 경로). 손님에겐 성공.
- F3 크론이 회차마다 `where('_pendingImport','==',true).limit(50)` → put(`expected_version:0`, 충돌이면 건너뜀) → 사본 쓰기가 원본 내용으로 문서를 덮어 표시가 사라진다. 비용: 회차당 읽기 1(빈 결과도 1) = 하루 144.
### F6 상태 표시 — 서버 `contentStatus`(신규 파일, `systemConfigs.ts` 196줄) + `AdminShell.tsx`·`SystemStatusWidget.tsx`·`store-site/ReviewModerateButtons.tsx`
- `contentStatus`(관리자 이상, 60초 캐시) = `{source:'ok'|'down', pending, oldestMin, failing}`: `GET content_docs?repl_pending=is.true&select=updated_at,repl_attempts&order=updated_at.asc&limit=1` + `Prefer: count=exact`, failing = attempts ≥ 3 건수.
- 화면: source down → `AdminShell` 상단 띠 "원본 저장소(Supabase) 장애 — 후기 수정 잠김, 고객 화면은 정상" + 숨김·삭제 버튼 잠금(진짜 차단은 서버 I4). 위젯 "사본 대기 N건 · 가장 오래된 M분 · 실패 K건 [다시 시도]".
- 알림: oldestMin > 30 또는 failing > 0 → `captureServerError`(시간당 1회). `/api/health` 에 `replication` 필드(`health.ts` 197줄 → 계산은 새 파일, 연결 1~2줄).
- 로그인 오류 구분: `firebaseAuth.ts` `resolveFirebaseUser` 가 `isFirestoreOutageError` 면 `UNAUTHORIZED` 대신 `SERVICE_UNAVAILABLE` "저장소 장애". 거부는 그대로(보안 약화 없음), 문구만 구분. `security-review` 대상.
### F7 옮기기·대조 — `scripts/content-backfill.mjs`·`scripts/content-verify.mjs`(신규)
- backfill `--coll <c> [--apply] [--mode insert|overwrite]`, 기본 미리보기(건수·용량). Firestore 를 documentId 순 500개씩 읽어 인코딩 → `POST content_docs?on_conflict=coll,id`(insert = `resolution=ignore-duplicates`: 원본을 사본으로 절대 덮지 않음). version = 문서의 정수 `version`(제품) 또는 1, `repl_version = version`(이미 Firestore 에 있음). overwrite 는 깃발을 껐다 다시 켤 때만, 툼스톤 id 는 제외.
- 후기 전용: 옛 숨김 목록(Redis 집합 ∪ 사본 `reviews:hidden`)의 id → 행이 있으면 F2 patch `{visible:false, moderation:'hidden'}`, 없으면 F2 delete(툼스톤). 전환 순간 재노출 0.
- verify: 양쪽 건수 + 문서별 정규화 JSON 해시, 불일치 목록(사본 대기 건 제외), 불일치면 exit 1. 비용: 컬렉션 크기만큼 Firestore 읽기 1회.
### F8 되돌리기 — 깃발
- 끄기 전: 그 컬렉션 사본 대기 0(F6). 끄면 읽기·쓰기 모두 옛 Firestore 경로(옛 코드는 컬렉션별 전환 2주 무사고까지 남김). 다시 켜기 전: backfill overwrite + verify 0.
- 배포 순간 옛 서버가 Firestore 에 받은 접수를 놓치지 않게, 켠 뒤 10분에 backfill insert 1회 + verify.

## 3. 복제·재시도 (질문 3)
- **아웃박스 = 원본 행의 열**(`repl_*`). 별도 표를 두지 않는 이유: 상태 복제라 같은 문서의 연속 변경은 마지막 것 1번만 쓰면 되고(자동 합치기), 정리 작업이 없고, 커서가 부분 색인 하나로 끝난다.
- **멱등 키**: 복사 단위 `(coll, id, version)` — 결정적. 요청 단위 `op_id` 는 `content_audit` 기본키로 같은 op 재실행을 막는다.
- **한 회차**: `GET content_docs?repl_pending=is.true&or=(repl_next_at.is.null,repl_next_at.lte.<지금>)&order=updated_at.asc,coll.asc,id.asc&limit=<n>` → 행마다 Firestore 거래:
  1) 가드 `_contentReplica/{coll}__{id}` 의 `v` 읽기 → `v ≥ version` 이면 쓰기 생략
  2) 아니면 툼스톤 → `{coll}/{id}` 삭제, 아니면 `set(decode(data))`(`$ts` → Timestamp, 통째 덮기) + 가드 `{v: version, at}`
  3) 거래 성공 → `PATCH content_docs?coll=eq.X&id=eq.Y&repl_version=lt.V` `{repl_version:V, repl_attempts:0, repl_next_at:null, repl_error:null}`
- 가드를 문서 밖에 두는 이유: 삭제하면 문서 안의 버전도 사라져 늦게 온 옛 버전이 문서를 되살린다. 또 `...data` 를 그대로 펼치는 읽기(배너·후기)에 내부 칸이 새지 않는다. 비용: 건당 읽기 1 + 쓰기 2.
- **순서**: 문서별 단조(가드). 문서 사이 순서는 보장 안 함(사본은 대체 읽기·되돌리기용). 회차 안은 `updated_at` 오름차순.
- **재시도·백오프**: 실패 → `PATCH …&version=eq.V`(그 사이 새 버전이 왔으면 안 바뀜) `{repl_attempts:+1, repl_next_at: 지금 + min(10분 × 2^시도, 1시간), repl_error: 코드}`. 최종 실패 상태 없음(사본은 결국 원본과 같아야 한다). Firestore 한도·장애 오류면 Firestore 차단기 열고 회차 중단(시도 횟수 안 올림). 형식 오류(Firestore 코드 3)는 `INVALID` 로 남겨 계속 표면화.
- **상한**: 크론 50건·25초, 인라인 20건·4초. 두 회차가 겹쳐도 가드가 역행을 막는다(`ponytail:` 잠금 없음 — 처리량이 늘면 lease 추가).

## 4. 충돌·일관성 (질문 4)
| 경우 | 지금 | 3단계 |
|---|---|---|
| 제품 version(`catalog.ts` 137~138행) | Firestore 거래 안 비교 | 원본 행 version = 제품 version(옮길 때 기존 값 그대로 → 화면이 가진 expectedVersion 유효). 저장 = RPC `expected_version` |
| 순서 바꾸기(배너·카테고리·제품) | Firestore 거래 + 집합 비교 | 앱이 원본에서 같은 종류의 살아 있는 행 집합 비교(다르면 CONFLICT) → RPC 한 번에 patch `{order:i}` + 각 expected_version. 동시 새 항목 추가는 못 잡음(지금 거래와 같은 한계) |
| 숨긴 후기 경쟁(`hiddenReviews.ts`) | 배열 읽고-합치고-통째로 쓰기 | 원본 한 행 patch(행 잠금) → 경쟁 소멸. Redis 집합은 원자 연산만 |
| 일괄 태그·이미지 자동 매칭 | 문서별 읽기 후 일괄 | 읽고 계산 → RPC 각 expected_version → 충돌 시 1회 재시도 후 CONFLICT |
| 새로 만들기(배너 등) | `doc()` 자동 id | S7 부터 화면이 id(UUID)를 만들어 보냄 → put `expected_version:0`. 시간 초과 뒤 재시도해도 같은 문서(충돌이면 내용 비교 후 성공) |
| 카테고리 삭제(하위 있으면 거부) | 거래 밖 검사 | 같음(앱 검사 후 RPC) |
| 시각 | 서버 여러 대 시계 | `updated_at` 은 DB `NOW()` 하나. 화면 표시는 KST |

## 5. 이행 계획 (질문 6) — 배치마다 S(약 30~45분·파일 6개 안팎), 계약 이름 `ST3-<배치>`
| 배치 | 내용 | 되돌리기 | 완료 판정 |
|---|---|---|---|
| S1 | §1 DDL 을 schema.sql 7절로 + PGlite SQL 시험 | 커밋 되돌림 | §7 SQL 단언 전부 통과 |
| 사장님 1회 | SQL 편집기에서 7절 실행 | 사용 전이면 표 삭제 | 클로드 왕복: `GET content_docs?limit=1` 200 + RPC `p_changes=[]` 응답 |
| S2 | F1·F2 + `rpc` + 차단기 일반화(`firestoreBreaker.ts` → 이름 인자 공장, Firestore 동작·내보내기 동일) | 되돌림(호출부 없음) | 단위 시험 |
| S3 | F3 + 크론 + F6 서버(contentStatus·health) | 되돌림 | 복제기 시험 |
| S4 | F7 스크립트 + 운영 후기 미리보기 → 적용 | 해당 coll 행 삭제(아직 원본 아님) | verify 불일치 0 |
| S5a | F4 읽기·숨김 판정·`primePublicRead` + 깃발 | 깃발 끄기 | 시험 + PRD §8-5 |
| S5b | F4 쓰기·F5·스크립트 3개·게이트 G1·규칙 개정(§0) | 깃발 끄기 | 시험 + PRD §8-3·4 |
| S6 | F6 화면·로그인 오류 구분 | 되돌림 | 관리자 QA 실주행(`dispatch-discipline.md` §8) |
| 전환 | 깃발 `storeReviews` 켬 → 사본 행 2개 삭제 → 10분 뒤 backfill insert + verify → 실제 숨김 1건 왕복 | 깃발 끄기 | PRD §8-1·6·7 |
| S7 | 배너+카테고리(같은 틀, 화면 생성 id, `seed-official-banners.mjs`·`seed-store-categories.mjs`·QA 시나리오) | 깃발 | 같은 기준 |
| S8 | 공개 설정 7키: `getSystemConfig`·`setSystemConfig`·`loadPublicSysconf` 를 키로 가름(공개 7키만 원본). `homeVideo`·`smsSend`(business_info)는 `getSystemConfig` 경유라 자동. `export-static-snapshot.mjs` 는 원본 읽기 | 깃발 | 비밀 키 이전 0건(표 제약 + 시험) |
| P1~P3 | 제품 — 직전에 별도 상세 계약 + 코덱스 검수. 요금제·위치는 결정적 id(`{제품}__{약정}`·`{제품}__{화면}`), 하위 기록(가격 예약·이력)은 Firestore 유지로 시작, 읽는 곳 15곳(`adminQuotes`·`quoteOutdated`·`dailyAggregation`·`storeProduct`·`storeReviewSubmit`·`pricingRules` 등)·스크립트 5개 | 깃발 | 같은 기준 |
| G1 | 성장 규칙(`promotionRules`·`productCompatibilityRules`, 선택) | 깃발 | 같은 기준 |
| C1 | 컬렉션별 전환 2주 무사고 뒤 옛 경로·깃발 분기·사본 행 정리 | — | 게이트 G1 유지 |
- 옮기기: 컬렉션마다 미리보기 → 적용 → verify 0 → 전환. 운영 실행은 사장님 PRD 승인 범위로 요청. 같은 날 무거운 스크립트 금지.
- DDL·의존성(PGlite)은 main 에서 먼저 — 레인에서 `npm install` 하면 정션이 끊긴다(메모리 `lane-npm-install-breaks-junction`).

## 6. 양쪽 정렬 (customer-home ↔ partners-recruiting)
- 3단계 대상 9개 컬렉션(§1 `coll` 목록)은 partners `server/` 에서 사용 0건(10-17 grep) → 정렬 작업 없음.
- 공유 4개(`partnerHeroSlides`·`partnerCareerCards`·`contentItems`·`siteSettings`)는 제외: ① partners 가 Firestore 를 직접 읽음(`partners-recruiting/server/db/frontendContent.ts` 29·52행, `content.ts` 56행, `settingsConfig.ts`) ② `contentItems` 는 partners 도 씀(`content.ts` 77·80행) → 옮기면 원본이 둘 ③ 고객 홈 화면과 무관. 파트너스 이중화 때 그쪽 코드로 포팅(프로젝트 개별 관리 원칙).
- 같은 Firestore 프로젝트(coway-2026)·하루 한도 공유 — 복제기 쓰기는 건당 2라 무시 가능. `firestore.rules` 29~30행 전면 차단 → `_contentReplica` 는 서버만 접근.
- 발견(범위 밖, 별도 보고): partners 공개 슬라이드·경력 카드는 캐시 없이 요청마다 Firestore 를 읽는다(`frontendContent.ts`) → Firestore 한도·장애 때 파트너스 화면이 먼저 깨질 수 있다.

## 7. 시험·게이트
- SQL(S1): PGlite(dev 의존성 1개 — PL/pgSQL 은 실제 Postgres 로만 검증 가능, 사장님 1회 실행이 한 번에 성공하도록). 시험 앞에서 `anon`·`authenticated`·`service_role` 역할을 만들고 7절을 그대로 실행해 단언: 충돌, 툼스톤 되살리기(put + expected 0), 없는 문서 patch 거부, 같은 op 재실행 replayed, 한 목록 중복 거부, 비밀 설정 CHECK 거부, `repl_pending` 계산, WORM(UPDATE·DELETE 거부), anon 실행권 없음. PGlite 는 연결 1개라 동시성·교착은 재현 불가 → 정렬 잠금은 코드 검수로.
- 단위(S2·S3, node 환경): 페이징(501행 목 → 요청 2회), 오류 매핑 4종, `$ts` 왕복, 호환 검사(배열 안 배열·900KB·`/`), 차단기 열림 중 즉시 실패. 복제기: 낮은 버전 무시, 삭제 뒤 늦은 옛 버전 무시, `repl_version=lt` 조건, 백오프 상한 1시간, 한도 오류 때 시도 횟수 불변·회차 중단, 마감 준수.
- 동작(S5): moderate·delete 가 Firestore 쓰기 0회(쓰기에 throw 하는 목) + RPC 1회. Supabase 실패 시 `SERVICE_UNAVAILABLE` + **양쪽 쓰기 0회**(부수효과 0 단언). 숨김 직후 공개 목록·SSR HTML 에 id 0. 숨김/해제 20회 교차 뒤 최종 = 마지막. submit 장애 시 Firestore `create` 1회 + `_pendingImport`, 가져오기 뒤 원본 1행. 공개 판정이 지금(`storeReviewSubmit.ts` 45행 `visible`·`status==='active'`)과 같은지 표로 고정. 픽스처는 운영 문서 1건 마스킹(`_tools/ops/firestore-sample.mjs`).
- 게이트(하네스에 추가): **G1 쓰기 우회 금지** — 깃발 대상 컬렉션 이름 + Firestore 쓰기 호출(set·update·delete·add·create·batch)이 허용 파일(`contentReplicate.ts`·F5 경로) 밖 `server/`·`scripts/` 에 0건. 글자 쪼개기 우회·변수 이름 쓰기(`storeSeed.ts`) 대비로 위 동작 시험과 짝(메모리 `agy-splits-literals-to-evade-grep-gates`). 심어서 FAIL 확인 후 등록. **G2** schema.sql 7절에 `REVOKE` 1개·`ENABLE ROW LEVEL SECURITY` 2개. 기존 200줄·tsc·서버 시험 전체 유지.
- 운영 왕복(전환 때): 실제 숨김 1건 → Firestore 사본 재조회 `visible:false` + verify 0. "연결됐다"는 이 왕복 뒤에만 보고.

## 8. 미결 (추측 금지 — 계약 전 확인)
- 운영 후기·요금제·위치 문서 수 — S4 미리보기에서 실측해 PRD §9-4 추정 갱신.
- Supabase 무료 전송량 한도(월 5GB 로 알고 있음) **(미확인)**. 휴면 기준 7일 무활동은 브리프 사실 — 10분 크론이 깨워 둔다.
- 깃허브 예약 실행이 실제로 도는지(10-17 결정사항 4번) — 안 돌면 재시도는 인라인·[다시 시도]뿐.
- `listAllAdminProducts` 변환 결과에 `status` 칸이 있는지 **(미확인)** — 없으면 S5b 에서 판정 함수를 원본 문서 기준으로.
- 사장님 결정 3건(PRD §10). 결정 3 이 B·C·D 면 로그인 비상 경로 배치를 S6 뒤에 추가(보안 검수 필수).
