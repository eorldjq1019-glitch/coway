# REPORT: PL-CB1 세컨드잡 하단 상담 바를 처음부터 표시

## 1. 개요 및 의사결정
- **의사결정**: 세컨드잡 사이트 하단 상담 바(`ConsultBar`)가 기존에는 `#hero-cta`가 화면에서 벗어난 뒤에만 나타나던 동작을, 페이지 첫 진입 시점부터 바로 노출되도록 변경.
- **유지 동작**: 텍스트 입력창 등 입력 요소 포커스 시(`focusin`) 상담 바를 숨기고 블러 시(`focusout`) 복원하는 UX 및 CSS 하단 여백 자동 처리(`body:has([aria-label="상담 신청 빠른 실행"])`)는 완벽 유지.
- **수정 범위 (`owns`)**:
  - `partners-recruiting/client/src/components/ConsultBar.tsx`
  - `partners-recruiting/client/src/components/ConsultBar.test.tsx`
  - `_prod_batches/REPORT_PL-CB1.md`

---

## 2. 변경 내역 및 줄 수
- `ConsultBar.tsx`:
  - `heroTargetId` prop 인터페이스(`ConsultBarProps`) 제거 및 `export function ConsultBar()` 단순화
  - `heroOutOfView` 상태 및 `IntersectionObserver` `useEffect` 제거
  - 노출 조건 `const visible = !isEditing;` 으로 간소화
- `ConsultBar.test.tsx`:
  - `MockIntersectionObserver` 및 불필요해진 `vi.stubGlobal` 제거
  - 시험 2 교체: 히어로 요소가 DOM에 존재해도 첫 렌더 직후 바로 보이고 포커스 아웃 후에도 표시됨을 검증
  - 시험 1 단언 간소화: 관찰 콜백 없이 즉시 렌더 후 입력 포커스 숨김/표시 동작 검증
  - expect 수: 시험 전 11개 -> 시험 후 11개 (expect 수 동일 유지)

---

## 3. 시험 및 검증 결과

### 3.1 단일 Vitest 실행
```
 RUN  v4.1.11 C:/tmp/cb11030/partners-recruiting

 Test Files  2 passed (2)
      Tests  8 passed (8)
   Duration  1.76s
```

### 3.2 전체 검증 (verify: check && harness && test && build)
하네스 11개 전 게이트 통과, Vitest 126개 파일 614개 테스트 100% 통과, 프로덕션 클라이언트 및 서버 번들 빌드 성공.

```
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (3.14s)
  ✅ PASS : 2. fake-fallback (0.68s)
  ✅ PASS : 3. i18n (0.64s)
  ✅ PASS : 4. assets (0.43s)
  ✅ PASS : 5. prebuild-test (0.83s)
  ✅ PASS : 6. build (6.22s)
  ✅ PASS : 7. brand (0.52s)
  ✅ PASS : 8. test (30.11s)
  ✅ PASS : 9. line-guard (0.05s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.71s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.14s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 44.48초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.

 Test Files  126 passed (126)
      Tests  614 passed (614)
   Duration  26.50s

vite v7.3.6 building client environment for production...
✓ 2525 modules transformed.
✓ built in 5.52s
  server-dist\index.js  78.8kb
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```
