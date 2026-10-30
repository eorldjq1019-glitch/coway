# REPORT_PL-BR2B — 원본 랜딩 동작 채우기(드래그·현재 구역·맨 위로·단계 자동 넘김·시트 끌어 닫기)

## 1. 개요
- **배경**: 사장님 10-31 지시 "계산기 칩 옆으로 스와이프가 안 된다, 내가 준 프론트 코드로 한 거면 돼야 한다".
- **목표**: 원본 랜딩(`_prod_batches/landing_v2/DESIGN_ORIGINAL.md` 8절, 원본 index.html:997~1272)의 인라인 스크립트 동작을 React 훅 및 컴포넌트로 온전히 구현하고, 문의 시트 동의 영역을 `/apply`와 동일한 다중 동의(`ConsentAccordion`) 체계로 교체.
- **원칙 준수**: 디자인·CSS·글자 변경 없음, 200줄 초과 파일 없음, BOM 없음, 한글 깨짐(`??`) 없음, 11개 검증 게이트 100% 통과.

---

## 2. 동작별 원본 코드 및 구현 위치 대조

| # | 동작 명세 | 원본 index.html 줄 | 구현 파일 및 함수/훅 |
|---|---|---|---|
| 1 | **계산기 칩 마우스 좌우 드래그 스크롤**<br>(4px 초과 이동 시 클릭 취소, 터치는 기본 스크롤, 담은 뒤 칩 포커스 복원) | 1097~1106 | `useDragScroll.ts` (54줄)<br>`LandingCalc.tsx` (140줄, `aplRef` 연결 및 `preventScroll` 포커스) |
| 2 | **헤더 탭 현재 구역 표시**<br>(IntersectionObserver `rootMargin: "-40% 0px -55% 0px"`, `what·calc·compare·reviews·faq·apply`, 활성 구역만 `.is-on`) | 1139~1145 | `useActiveSection.ts` (33줄)<br>`LandingHeader.tsx` (45줄, 데스크톱/모바일 탭에 `activeId` 바인딩) |
| 3 | **맨 위로 버튼 토글**<br>(히어로 표지 `.mh` 화면 이탈 시 `.top.is-on`, 진입 시 숨김) | 1116~1117 | `LandingBar.tsx` (107줄, IntersectionObserver로 `.mh` 관찰 및 `isToTopOn` 토글) |
| 4 | **단계 폰 목업 3초 자동 넘김**<br>(점 4개 `aria-label`/`aria-current`, 3초 간격 슬라이드, hover/touch/focus 및 화면 이탈 시 멈춤, `prefers-reduced-motion` 존중) | 1119~1137 | `LandingSteps.tsx` (197줄, 점 4개 렌더링, 3초 타이머, `holdRef`/`inViewRef`, `scrollTo` 연동) |
| 5 | **시트 손잡이 아래로 끌어 닫기**<br>(손잡이 드래그 중 `.is-drag` 및 `--drag`, 100px 초과 시 `onClose` 호출, 미만 시 원위치) | 1179~1187 | `useSheetDrag.ts` (58줄)<br>`InquirySheet.tsx` (193줄, 손잡이 ref 및 드래그 이벤트 연결) |
| 6 | **문의 시트 전체 동의 묶음**<br>(약관 전체 동의, 필수 개인정보 동의 + 선택 마케팅 수신 동의, payload `marketingConsent` 전달, 필수 미체크 시 제출 버튼 비활성) | 1188~1205 & Apply.tsx | `InquiryConsent.tsx` (43줄)<br>`InquirySheet.tsx` (193줄, payload 바인딩 및 제출 제어) |

---

## 3. 수정 및 신규 파일 목록 (`owns` 대조)

- 신규:
  - `partners-recruiting/client/src/components/landing/useDragScroll.ts` (54줄)
  - `partners-recruiting/client/src/components/landing/useSheetDrag.ts` (58줄)
  - `partners-recruiting/client/src/components/landing/useActiveSection.ts` (33줄)
  - `partners-recruiting/client/src/components/landing/InquiryConsent.tsx` (43줄)
  - `partners-recruiting/client/src/components/landing/br2b.behaviors.test.tsx` (148줄)
- 수정:
  - `partners-recruiting/client/src/components/landing/LandingCalc.tsx` (140줄)
  - `partners-recruiting/client/src/components/landing/LandingHeader.tsx` (45줄)
  - `partners-recruiting/client/src/components/landing/LandingSteps.tsx` (197줄)
  - `partners-recruiting/client/src/components/landing/LandingBar.tsx` (107줄)
  - `partners-recruiting/client/src/components/landing/InquirySheet.tsx` (193줄)
  - `partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx` (187줄)
  - `partners-recruiting/client/src/components/landing/lp8b.sheetLock.test.tsx` (152줄)
  - `_prod_batches/REPORT_PL-BR2B.md`

모든 파일 200줄 이하 엄격 준수.

---

## 4. 검증 결과 (`verify` 명령)

`cd partners-recruiting && npm run check && npm run harness && npm test && npm run build` 전부 정상 통과(exit code 0).

### 하네스 및 전체 시험 요약
- `npm run check` (tsc --noEmit): 0 errors
- `npm run harness`: 11/11 게이트 100% PASS
  - 1. typecheck ✅ PASS
  - 2. fake-fallback ✅ PASS
  - 3. i18n ✅ PASS
  - 4. assets ✅ PASS
  - 5. prebuild-test ✅ PASS
  - 6. build ✅ PASS
  - 7. brand ✅ PASS
  - 8. test ✅ PASS (34.42s)
  - 9. line-guard ✅ PASS (200줄 초과 파일 1개 / baseline 1개 준수)
  - 10. audit ✅ PASS (high 0건, critical 0건)
  - 11. node-engines ✅ PASS
- `npm test`: 144 test files / 700 tests 100% PASS
- `npm run build`: Production bundle exit code 0
