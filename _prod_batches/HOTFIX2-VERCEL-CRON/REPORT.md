# HOTFIX2 — Vercel Hobby 크론 제거 및 GitHub Actions 이관 보고서

> **작업 일시**: 2026-09-05  
> **관련 계획**: `_prod_batches/HOTFIX2_VERCEL_CRON_PLAN.md`  
> **상태**: 로컬 검증 완료 (Push 대기)

---

## ⚠️ 사장님 사전 필수 등록 사항 (Action Required)

> **GitHub 저장소 Secret 등록 필요**:  
> **GitHub 저장소 → Settings → Secrets and variables → Actions → `CRON_SECRET`** 에 Vercel 프로젝트 환경변수 `CRON_SECRET`과 **동일한 값**을 등록해주세요.  
> 등록 후 GitHub Actions 스케줄러(`.github/workflows/cron.yml`)가 프로덕션 엔드포인트를 안전하게 호출할 수 있습니다.

---

## 1. 배경 및 원인 분석 (Root Cause)

1. **Vercel Hobby 플랜 크론 제한**:
   - Vercel Hobby 플랜은 크론 스케줄을 **최대 2개**, 주기 또한 **하루 1회(Daily)** 까지만 허용합니다.
   - 기존 `customer-home/vercel.json`에 10분 주기(`*/10 * * * *`) 및 매시간(`0 * * * *`)을 포함한 크론 5개가 등록되어 있어, Vercel 배포 자체가 거부되거나 빌드/배포 파이프라인이 멈추는 원인이 되었습니다.
   - 사장님 실측에 따르면 Hobby 플랜에서는 2개여도 배포가 불안정하거나 거부될 수 있어, `vercel.json` 내 `crons` 키를 완전히 제거하는 것이 안전합니다.
2. **해결 방안**:
   - `customer-home/vercel.json`에서 `crons` 설정을 100% 제거.
   - 스케줄링 주체는 분당/주기 제한이 없고 무료인 **GitHub Actions 스케줄러**(`.github/workflows/cron.yml`)로 이관 (스케줄은 GitHub Actions가 담당, Pro 전환 시 vercel.json crons로 되돌릴 수 있음).
   - 예약 게시는 10분 주기 워크플로 + 관리자 화면 접속 시 자동 실행(`useRunDuePublications`) 이중 보호.

---

## 2. 변경 내역

1. **`customer-home/vercel.json`**:
   - `crons` 배열 키 완전 제거.
2. **`customer-home/server/_core/cronRoutes.ts`**:
   - `/api/cron/nightly` 엔드포인트 신설.
   - 순차 실행: `retention-purge` → `purge-envelopes` → `filter-delivery` → `run-publications` → `retry-sync`.
   - 각 단계별 오류 격리(`captureServerError` 기록 후 다음 단계 지속 실행), 단계별 `{step, ok, count, ms}` 배열 결과 응답.
   - 기존 개별 크론 라우트 5개도 완벽히 유지.
   - 200줄 단일 책임 원칙 준수 (현재 128줄).
3. **`.github/workflows/cron.yml`**:
   - `schedule`:
     - `30 18 * * *` (KST 03:30): `POST /api/cron/nightly` 호출.
     - `*/10 * * * *`: `POST /api/cron/run-publications` 호출.
   - `workflow_dispatch` 지원 (수동 트리거 가능).
   - `curl --fail --max-time 60`, `Authorization: Bearer ${{ secrets.CRON_SECRET }}` 적용.
4. **`customer-home/server/cronRoutes.test.ts`**:
   - Bearer 토큰 미제공 시 401 검증.
   - Bearer 토큰 불일치 시 401 검증.
   - nightly 5단계 순서 및 카운트 반환 검증.
   - 특정 단계 throw 시 다음 단계 지속 실행 복원력(resilience) 검증.
   - `vercel.json`에 `crons` 키가 존재하지 않는 정적 검증 케이스 포함.
   - 200줄 룰 준수 (150줄).

---

## 3. 검증 결과

- `npm run check` (tsc --noEmit): **0 Errors (Exit Code 0)**
- `npx vitest run`: **통과**
- `npm run build`: **성공**
- `npm run harness`: **100% PASS (Exit Code 0)**

---

## 4. HOTFIX2B — 누락 파일 추가 커밋 (2026-09-05)

- **커밋 해시**: `41d3b3e` (`41d3b3e62f6c292823740b9730b86ce4cb88a7aa`)
- **커밋 메시지**: `HOTFIX2B: cronRoutes가 import하는 dailyAggregation 누락 커밋`
- **추가된 파일**:
  - `customer-home/server/db/dailyAggregation.ts`
  - `customer-home/server/dailyAggregation.test.ts`
- **Verify 실행 결과 (Exit Code 0)**:
```text
> rental-home-experience@1.0.0 check
> tsc --noEmit

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/customer-home

 ✓ server/cronRoutes.test.ts (5 tests) 38ms
 ✓ server/dailyAggregation.test.ts (3 tests) 34ms

 Test Files  2 passed (2)
      Tests  8 passed (8)
   Start at  11:10:05
   Duration  3.10s (transform 811ms, setup 0ms, collect 3.48s, tests 72ms, environment 0ms, prepare 260ms)
```

