# P-E2 배치 실행 결과 보고서 (REPORT)

> **P-E2: 수입 시뮬레이터 "지갑 카드" + 안심 배지 (F1-8·F1-9)**
> 플랜: `_prod_batches/COMBINED_PE_M40_PLAN.md` §P-E2
> 검증 명령: `cd partners-recruiting && npm run check && npm test && npm run build && cd ../customer-home && node scripts/check-artifacts.mjs P-E2` (전체 exit code: 0 PASS)

---

## 1. 개요 및 구현 내역

1. **정밀 정산 산식 모듈 신설 (`shared/referralPayout.ts`, 60줄)**:
   - `computePayout(items: {category, units}[], rates)` 함수 구현.
   - 3.3% 원천징수 (사업소득세 3% + 지방소득세 0.3%, 1원 단위 `Math.floor` 절사) 및 customer-home의 `computeReferralPayout`와 완전히 동일한 정밀 산식 보장.
   - `rates`가 null이거나 단가 설정 부재 시 `null`을 반환하여 잘못된 시뮬레이션 방지.
   - 단위 테스트 `shared/referralPayout.test.ts`: 0건, 10건, 카테고리별 단가 혼합, 1원 절사, null 안전성 등 전수 검증.

2. **CMS 스키마 및 서버 `public.config` 확장**:
   - `server/partnersSchemas.ts`: `commissionConfigSchema`(`perUnitKrw`, `byCategory`, `withholdingRate`, `asOf`) 선언 및 export.
   - `server/db/settingsConfig.ts`: `getCommissionConfig()` 헬퍼 함수 구현 (44줄, 200줄 엄격 준수).
   - `server/routers.ts`: `public.config` 응답 객체에 `commission` 필드 연동.

3. **지갑 카드 수입 시뮬레이터 (`client/src/components/IncomeSimulator.tsx`, 165줄)**:
   - 디자인 레퍼런스 질감 충실 반영: 흰 캔버스 카드(24px 라운드, 1px 헤어라인, 다층 소프트 섀도우) + 스카이 워시(`#e6f7fd`) 잔액 영역.
   - 상단: "이번 달 예상 수입" 눈썹 라벨, 대형 실수령액(`net`) 숫자 카운트업(`framer-motion`), 이번 달 증가분 배지(`+{증가분} 이번 달`).
   - 중단: 5대 제품군(정수기, 공기청정기, 비데, 매트리스, 연수기) 스텝퍼(0~10대), 행별 수량×단가=금액 계산.
   - 하단: 순수 CSS 기반 12개월 누적 성장 막대 그래프 (`12개월 누적 {금액}원` 헤더 표기).
   - 법적 각주 상시 고정: `"※ 본 시뮬레이션은 기본 수수료 기준 예시이며, 실제 지급액은 제품군, 렌탈 약정 조건 및 원천징수(3.3%)에 따라 달라질 수 있습니다. (기준: {asOf})"`.
   - CTA 버튼: 28px 라운드 시안 1.5px 아웃라인 필 버튼 `이 예상 수입으로 파트너스 시작하기` (`/apply` 이동 및 `cta_click` 트래킹 이벤트 기록).
   - 단가 미설정 시 컴포넌트 자체를 렌더하지 않는 널 가드 장착.

4. **3대 안심 기준 배지 (`client/src/components/AssuranceBadges.tsx`, 76줄)**:
   - 3개 안심 카드 칩: `회사 통보 없음(3.3% 사업소득)`, `4대보험 영향 없음`, `자유로운 활동`.
   - 클릭 시 FAQ 해당 항목 및 아코디언 섹션으로 부드러운 스크롤 이동 연동.

5. **`Home.tsx` 배치 및 FAQ 카테고리 확장 (190줄)**:
   - 프로세스 섹션(`id="strength"`) 직후에 `<IncomeSimulator />` 및 `<AssuranceBadges />` 순차 배치.
   - FAQ 카테고리에 `직장인` 추가 및 직장인 전용 3대 질문/답변(회사 통보 여부, 4대보험 영향, 활동 자유도) 추가.
   - 200줄 단일 책임 원칙 준수 (190줄).

6. **디자인 시스템 가이드 (`partners-recruiting/DESIGN.md`, 79줄)**:
   - 파트너스 고유 브랜드 토큰(시안 `#26a9e0`, 스카이 워시 `#e6f7fd`, ChosunGu, 760px 고정폭, 4단 라운드, 3단 그림자, Do/Don't, 5대 컴포넌트 프롬프트) 체계화.

7. **단위 테스트 (`client/src/components/IncomeSimulator.test.tsx`)**:
   - 단가 null 시 컴포넌트 미렌더 검증.
   - 정상 단가 제공 시 `computePayout` 산출물 일치 여부, 12개월 누적 표기, 원천징수 각주 문구 전건 검증 통과.

---

## 2. 200줄 단일 책임 원칙 준수 확인

- `partners-recruiting/shared/referralPayout.ts`: 60줄 (<= 200)
- `partners-recruiting/client/src/components/IncomeSimulator.tsx`: 165줄 (<= 200)
- `partners-recruiting/client/src/components/AssuranceBadges.tsx`: 76줄 (<= 200)
- `partners-recruiting/client/src/pages/Home.tsx`: 190줄 (<= 200)
- `partners-recruiting/DESIGN.md`: 79줄 (<= 200)

---

## 3. 검증 결과 요약

- TypeScript Check (`tsc --noEmit`): 0 Errors (Exit code 0)
- Vitest (`vitest run`): 19 test files passed (62 tests passed, 0 failed)
- Production Build (`vite build && esbuild ...`): 정상 번들링 완료
- Artifacts Check (`node scripts/check-artifacts.mjs P-E2`):
  `✅ [check-artifacts] Batch P-E2: PASS (files, grep, wired, absent, maxLines, minCount verified)`
