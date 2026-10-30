# REPORT: PL-HF1 — 세컨드잡 첫 화면 문구 깜빡임 제거

## 1. 개요 및 요약
- **목적**: 첫 화면 문구(윗줄·큰 제목·아랫줄)가 서버 설정(`public.config` / `public.heroSlides`)을 수신하기 전에 기본값으로 먼저 렌더링되었다가 수신 후 바뀌며 발생하는 깜빡임(Flash of Default Copy) 방지.
- **해결 방안**:
  - `useHeroCopy` 훅 구현:
    - 로딩 중에는 `ready === false`로 감싸는 컨테이너에 `visibility: "hidden"` 및 `aria-busy="true"` 적용(레이아웃/높이 100% 유지, 깜빡임 방지).
    - 수신 완료 시 `localStorage`(`partners_hero_copy_v1`)에 캐싱하여 다음 방문 시 즉시(`ready: true`) 표시.
    - 2000ms 초과 시 타임아웃으로 기본값 표시(`ready: true`).
    - 에러 발생(`isError`) 시 기본값 즉시 표시(`ready: true`).
    - 기존 시험 호환: 목에서 `isLoading`을 생략(undefined)할 경우 즉시 수신 완료로 취급하여 기존 단언 깨짐 없음.
    - `localStorage` 접근 실패(SecurityError / QuotaExceeded 등) 시에도 graceful fallback.

---

## 2. 수정한 파일 목록 (`owns` 범위 대조)
- `partners-recruiting/client/src/components/useHeroCopy.ts` (신규, 84줄 <= 200줄)
- `partners-recruiting/client/src/components/useHeroCopy.test.ts` (신규, 135줄 <= 200줄)
- `partners-recruiting/client/src/components/HeroScrollSequence.tsx` (수정, 198줄 <= 200줄)
- `partners-recruiting/client/src/components/HeroCollage.tsx` (수정, 167줄 <= 200줄)
- `_prod_batches/REPORT_PL-HF1.md` (본 보고서)

---

## 3. (a) ~ (h) 단위 테스트 결과
`client/src/components/useHeroCopy.test.ts` 전 항목 통과 (8/8 PASS):
- (a) config·heroSlides 둘 다 isLoading true, 저장값 없음 → `ready === false`, 반환 문구는 기본값
- (b) 둘 다 받음(isLoading false, data 에 heroCopy) → ready true, 문구 = 설정값, localStorage 키 저장
- (c) 로딩 중 + 저장값 있음 → ready true, 문구 = 저장값(깜빡임 없이 바로)
- (d) 로딩 중 2000ms 경과 → ready true, 기본값
- (e) isError → ready true, 기본값
- (f) 목이 isLoading 을 주지 않음(undefined) → ready true(기존 시험 호환)
- (g) localStorage 접근이 던져도 오류 없이 (a)~(f) 동작
- (h) 받은 설정이 저장값과 다르면 받은 설정이 이긴다

---

## 4. `verify` 명령 실행 결과 (Exit Code 0)
명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`

```text
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (14.82s)
  ✅ PASS : 2. fake-fallback (2.94s)
  ✅ PASS : 3. i18n (3.01s)
  ✅ PASS : 4. assets (1.68s)
  ✅ PASS : 5. prebuild-test (3.60s)
  ✅ PASS : 6. build (29.22s)
  ✅ PASS : 7. brand (1.57s)
  ✅ PASS : 8. test (49.09s)
  ✅ PASS : 9. line-guard (0.05s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.84s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.14s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 107.94초)
------------------------------------------------------------

 Test Files  127 passed (127)
      Tests  622 passed (622)
   Start at  15:30:04
   Duration  29.91s (transform 10.03s, setup 2.11s, import 188.48s, tests 22.44s, environment 129.67s)

✓ built in 5.70s

  server-dist\index.js  78.8kb

Done in 22ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```
Exit Code: 0
