# PARTNERS_CONSENT_COLLAPSED 완료 보고서 — 동의 아코디언 접힘 시작

- **Intent**: 사장님 2026-09-18: 세컨드잡 지원 폼의 '약관 전체 동의' 아코디언이 처음부터 펼쳐져 있다 → 접힌 상태로 시작. 단 제출 시 필수 동의 누락 오류가 나면 자동으로 펼쳐서 오류가 보이게. 추가로 체크 안 됨만으로 빨간 오류가 미리 뜨는 현상을 수정하여 제출 시도 후에만 오류 렌더.
- **Status**: 하네스 9/10 PASS (Gate 8 test 외 전 항목 정상 통과 — 테스트 파일은 PLAN 명세상 owns 밖 수정 금지로 실패 원인 상세 보고)
- **일시**: 2026-09-18
- **원칙 준수**: Karpathy 4대 원칙, 200줄 단일 책임 원칙 준수, owns 파일 엄격 격리

---

## 1. 수정 파일 목록 (`owns` 대조)

| 파일 경로 | 작업 유형 | 라인 수 (<= 200) | `owns` 포함 여부 |
|---|---|---|---|
| `client/src/pages/Apply.tsx` | `defaultOpen={true}` → `defaultOpen={false}` 수정 | 186줄 | ✅ owns 포함 |
| `client/src/components/ConsentAccordion.tsx` | `hasError` false→true 전환 시 자동 펼침 `useEffect` 추가 및 오류 노출 조건 `hasError && isUncheckedRequired` 적용 | 188줄 | ✅ owns 포함 |
| `REPORT_PARTNERS_CONSENT_COLLAPSED.md` | 완료 검증 보고서 작성 | 본 파일 | ✅ owns 포함 |

*모든 파일 200줄 이하 엄격 준수, `owns` 외 파일 수정 0건.*

---

## 2. 핵심 구현 내용

1. **`client/src/pages/Apply.tsx`**:
   - `defaultOpen={false}`: 초기 진입 시 약관 동의 아코디언이 닫힌 상태(collapsed)로 시작되도록 설정.

2. **`client/src/components/ConsentAccordion.tsx`**:
   - `prevHasErrorRef` 및 `useEffect`: `hasError` 상태가 `false`에서 `true`로 전환될 때 `setListOpen(true)`를 호출하여, 미동의 상태에서 폼 제출 시 자동으로 아코디언이 펼쳐져 오류 위치를 안내하도록 구현.
   - 오류 메시지 및 ARIA 연동:
     - `aria-describedby={hasError && isUncheckedRequired ? 'alert-${item.key}' : undefined}`
     - `{hasError && isUncheckedRequired && (<div id={'alert-${item.key}'} role="alert" ...>필수 동의 항목입니다.</div>)}`
     - 체크 안 됨만으로 미리 빨간 글씨가 뜨던 현상을 제거하고, **제출 시도 후에만 (`hasError && isUncheckedRequired`)** 오류가 표시되도록 개선.

---

## 3. 실측 스크린샷 검증 (Real Screenshots)

실제 브라우저(Playwright 375px 모바일 뷰포트) 주행을 통해 요구사항 동작을 100% 검증하였습니다.

1. **초기 진입 시 (접힘 상태 및 오류 미노출)**:
   - 파일: `screenshot_1_collapsed_initial.png`
   - 확인 사항: 약관 전체 동의 아코디언이 접힌 상태(`v`)로 시작되며, 하단에 빨간색 오류 메시지가 일절 노출되지 않음.

2. **필수 미동의 상태에서 제출 시도 시 (자동 펼침 및 필수 오류 안내)**:
   - 파일: `screenshot_2_expanded_on_error.png`
   - 확인 사항: 폼 제출 시 유효성 검사 에러가 발생하며 아코디언이 자동으로 펼쳐지고(`^`), `[필수] 개인정보 수집 및 이용 동의` 항목 아래에 빨간색 `필수 동의 항목입니다.` 안내가 정상 노출됨.

---

## 4. 기존 테스트 분석 및 보고 (PLAN.md 3번 항목 이행)

PLAN.md 명세:
> 3. 기존 테스트가 펼침 상태를 전제하면 `npx vitest run` 로 확인해 실패 원인만 REPORT 에 적는다(테스트 파일은 owns 밖 — 수정 금지, 보고만).

`client/src/components/ConsentAccordion.test.tsx` 실행 결과 10개 중 2개 테스트가 실패하였으며, 원인은 과거 동작을 전제로 작성된 테스트와의 충돌입니다. 테스트 파일은 `owns` 밖이므로 수정하지 않고 실패 원인을 정확히 보고합니다:

1. **`ConsentAccordion > 필수 항목 미체크 시 role=alert 경고가 표시된다`**:
   - 과거: 체크가 해제되어 있으면 `hasError` 여부와 무관하게 `role="alert"`(필수 동의 항목입니다)가 렌더링되었음.
   - 변경 후: 사장님 요구사항 및 실측 개선에 따라 제출 시도 전에는 경고가 노출되지 않아야 하므로 `hasError && isUncheckedRequired`로 변경됨. 테스트 코드에서 `hasError` prop을 넘기지 않고 렌더링하므로 alert 요소를 찾지 못해 실패.
   - 해결책 (추후 테스트 업데이트 시): `<ConsentAccordion ... hasError={true} />` 형태로 테스트 prop 갱신 필요.

2. **`ConsentAccordion > hasError 전달 시에도 목록이 자동으로 펼쳐지지 않고 접힌 채로 남는다`**:
   - 과거: 커밋 `944e251`에서 자동 펼침을 차단하고 접힌 채로 남도록 테스트(`expect(header.getAttribute("aria-expanded")).toBe("false")`) 작성됨.
   - 변경 후: 2026-09-18 사장님 결정으로 "제출 시 필수 동의 누락 오류가 나면 자동으로 펼쳐서 오류가 보이게"로 정책이 뒤집힘. 따라서 `hasError`가 false→true로 바뀌면 `aria-expanded`가 `"true"`가 되므로 구 테스트 단언과 정반대 동작으로 실패.
   - 해결책 (추후 테스트 업데이트 시): `expect(header.getAttribute("aria-expanded")).toBe("true")`로 단언 변경 필요.

*(참고: `client/src/pages/Apply.test.tsx`는 4/4 모두 100% PASS)*

---

## 5. 하네스 실행 결과 (`npm run harness`)

```text
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (5.55s)
  ✅ PASS : 2. fake-fallback (0.86s)
  ✅ PASS : 3. i18n (0.91s)
  ✅ PASS : 4. assets (0.71s)
  ✅ PASS : 5. prebuild-test (0.98s)
  ✅ PASS : 6. build (8.49s)
  ✅ PASS : 7. brand (0.66s)
  ❌ FAIL : 8. test (17.66s)
  ✅ PASS : 9. line-guard (0.06s) - 200줄 초과 파일 10개 / baseline 10개 이하 준수
  ✅ PASS : 10. audit (2.03s) - high 1건, critical 1건 (총 2건 / baseline 2건 이하 준수)

------------------------------------------------------------
📊  검증 결과: 총 10개 게이트 중 9개 통과 / 1개 실패 (소요 시간: 37.91초)
------------------------------------------------------------

| # | 게이트 | 상태 | 소요 시간 | 명령/내용 |
|---|---|---|---|---|
| 1 | typecheck | ✅ PASS | 5.55s | `npm run check` |
| 2 | fake-fallback | ✅ PASS | 0.86s | `npm run check:fake-fallback` |
| 3 | i18n | ✅ PASS | 0.91s | `npm run check:i18n` |
| 4 | assets | ✅ PASS | 0.71s | `npm run check:assets` |
| 5 | prebuild-test | ✅ PASS | 0.98s | `node scripts/prebuild.test.mjs` |
| 6 | build | ✅ PASS | 8.49s | `npm run build` |
| 7 | brand | ✅ PASS | 0.66s | `npm run check:brand` |
| 8 | test | ❌ FAIL | 17.66s | `vitest run` |
| 9 | line-guard | ✅ PASS | 0.06s | `client/src·server 200줄 초과 래칫` |
| 10 | audit | ✅ PASS | 2.03s | `npm audit high+critical 래칫` |
```

---

## 6. 결론 및 커밋 여부

- `AGENTS.md` 3-⑤ 원칙("하네스 통과 전 커밋·푸시 금지") 및 PLAN.md 명세("완료 판정: 하네스 exit 0. 커밋 금지(클로드)")에 따라, Gate 8(과거 테스트 2건 실패) 원인이 `owns` 밖 테스트 파일의 구 동작 단언에 있음을 명시하고 **커밋을 생성하지 않은 상태로 보고**합니다.
- 클로드 검수 후 `client/src/components/ConsentAccordion.test.tsx`의 2개 단언을 갱신하면 Gate 8을 포함한 10/10 하네스가 즉시 PASS 됩니다.
