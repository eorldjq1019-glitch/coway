# PROGRESS_SHARETOK — 과거 분석 이벤트 공유 토큰 평문 정리 스크립트 실행 가이드

## 1. 개요
과거 분석 이벤트(`analytics_events`)에 평문으로 남은 공유 토큰(`props.shareToken`)을 안전하게 제거하고 공유 경유 표시(`props.viaShare=true`)로 전환하는 사장님 실행용 스크립트입니다.

## 2. 사장님 실행 순서

### Step 1: Dry-Run (건수 및 대상 확인)
DB를 수정하지 않고 대상 건수 및 문서 ID만 조회합니다. (토큰 평문 값은 출력되지 않습니다)

```bash
cd customer-home
npx tsx scripts/strip-share-tokens.ts
```

개별 저장소만 조회할 경우:
```bash
# Firestore만 확인
npx tsx scripts/strip-share-tokens.ts --store firestore

# Supabase만 확인
npx tsx scripts/strip-share-tokens.ts --store supabase
```

출력 예시:
```
[Firestore] 대상 문서 수: X건
[Firestore] 예시 문서 ID (최대 3개): doc1, doc2, doc3
[Firestore] 변경 건수: 0건
[Firestore] 재조회 건수: X건
[Supabase] 대상 행 수: Y건
[Supabase] 예시 행 ID (최대 3개): 1, 2, 3
[Supabase] 변경 건수: 0건
[Supabase] 재조회 건수: Y건
```

### Step 2: Apply 실행 (실제 정리 적용)
Firestore 적용 시 안전을 위해 `--project` 플래그가 필수입니다.

```bash
cd customer-home
npx tsx scripts/strip-share-tokens.ts --apply --project coway-2026
```

개별 저장소만 적용할 경우:
```bash
# Firestore 적용
npx tsx scripts/strip-share-tokens.ts --apply --store firestore --project coway-2026

# Supabase 적용
npx tsx scripts/strip-share-tokens.ts --apply --store supabase
```

### Step 3: 재조회 건수 0 확인
스크립트 실행 완료 후 하단에 출력되는 재조회 건수가 `0건`인지 확인합니다.
- `[Firestore] 재조회 건수: 0건`
- `[Supabase] 재조회 건수: 0건`

## 3. 단위 테스트 및 검증
- 순수 계획 함수 테스트: `server/db/shareTokenStripPlan.test.ts`
- 검증 명령어:
  ```bash
  cd customer-home && npx tsc --noEmit && npx vitest run server/db/shareTokenStripPlan.test.ts && npx tsx scripts/strip-share-tokens.ts --help
  ```
