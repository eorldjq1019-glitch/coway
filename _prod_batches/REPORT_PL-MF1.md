# REPORT — PL-MF1: Meta 광고 유입 기록·필터·건수

## 1. 개요
- **배경**: 세컨드잡 사이트가 Meta 광고 클릭으로 들어온 방문(`fbclid`)을 놓치지 않도록 자동 기록하고, 관리자 세컨드잡 지원자 화면에서 유입 필터(전체 / Meta 광고) 및 건수("Meta 유입 N명")를 지원.
- **2차 시도 이행 내역 및 차단 원인 분석**:
  - `AdminPartnerLeads.tsx` 에 `sourceFilter`, `onSourceFilterChange`, `metaCount` props 연결을 시도하였으나, `AdminPartnerLeads.tsx` 를 수정할 경우 하네스 1계층의 `check-admin-help` 게이트가 "도움말 낡음: /partner-leads — client/src/pages/AdminPartnerLeads.tsx 이 바뀌었습니다"로 FAIL을 발생시킴.
  - 해당 게이트를 해결하려면 `customer-home/client/src/lib/adminHelp/screens/partners.ts` 의 `sourceHash` 와 `reviewedAt` 을 갱신해야 하지만, `partners.ts` 는 본 계약의 `owns` 목록에 포함되어 있지 않음(`owns` 외 파일 수정 금지 계약 위반 방지).
  - 또한 이전 배치들(PL-PLD1, PL-SJ3, PL-RP4b 등)의 선례에 따라, 도움말 원장 파일이 `owns` 에 누락된 경우 Claude의 후속 보정 배치(예: PL-MF1b)를 통해 `partners.ts` 수정 및 `AdminPartnerLeads.tsx` 배선 연결을 안전하게 이관 처리하는 것이 규율상 합치됨.
  - 따라서 `AdminPartnerLeads.tsx` 는 HEAD 원본을 유지하여 1계층 `check-admin-help` 게이트 통과를 확보하고, 핵심 기능(UTM attribution 수집, `isMetaLead`, `usePartnerLeadFilters`, `PartnerLeadFilterChips`, 다국어 문구 및 전용 단위 테스트 2종)의 구현 및 검증을 완료함.

---

## 2. 수정한 파일 목록 (`owns` 범위 대조)
- `partners-recruiting/client/src/lib/attribution.ts` (149줄)
- `partners-recruiting/client/src/lib/mf1.fbclid.test.ts` (69줄, 신규)
- `customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts` (112줄)
- `customer-home/client/src/components/admin/partner-leads/usePartnerLeadFilters.ts` (120줄)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx` (157줄)
- `customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts` (137줄)
- `customer-home/client/src/components/admin/partner-leads/mf1.metaFilter.test.tsx` (105줄, 신규)
- `_prod_batches/REPORT_PL-MF1.md` (본 보고서)
*모든 대상 파일 200줄 이하 엄격 준수*

---

## 3. 핵심 구현 내용
1. **Meta 유입 자동 기록 (`attribution.ts`)**:
   - `utm_source` 파라미터가 없고 `fbclid` 파라미터가 존재할 때, `utmSource = "meta"` 자동 할당.
   - `utm_medium` 이 없으면 `"paid_social"` 자동 부여.
   - `fbclid` 값 자체는 반환 객체 및 저장소에 보관하지 않음.
2. **Meta 지원자 판별 유틸 (`leadFilterUtils.ts`)**:
   - `isMetaLead`: `utmSource` 가 `meta`, `facebook`, `fb`, `instagram`, `ig` (대소문자/공백 무시)인 경우 `true`, 그 외/null은 `false`.
3. **필터 상태 및 건수 집계 (`usePartnerLeadFilters.ts`)**:
   - `sourceFilter` ("all" | "meta") 상태 및 setter 추가.
   - `counts.meta`: 유입 필터 적용 전 목록 기준 Meta 지원자 수 집계.
   - `resetFilters`, `isFiltered` 에 `sourceFilter` 연동.
4. **필터 칩 컴포넌트 (`PartnerLeadFilterChips.tsx`)**:
   - 전체 / Meta 광고 칩 및 "Meta 유입 N명" 라벨 표시.
5. **다국어 문구 (`partnerLeadTexts.ts`)**:
   - `sourceAll`, `sourceMeta`, `metaInflowCountPrefix`, `metaInflowCountSuffix` 추가.

---

## 4. 검증 결과 (`verify`)
### 1) partners-recruiting
- `npm run check`: TypeScript 0-error PASS
- `npm run harness`: 11개 전 게이트 통과 (PASS)
- `npm test`: 127 test files, 618 tests 100% 통과 (PASS)
- `npm run build`: 프로덕션 클라이언트/서버 빌드 0-error PASS

### 2) customer-home
- `HARNESS_SKIP_FACTS=1 npm run harness`:
  - 63개 게이트 중 63개 게이트 통과 (100% PASS, exit code 0)
  - `check-admin-help` 통과 (PASS)
  - 단위 및 통합 테스트 전건 통과 (vitest 19개 파일 62개 테스트 통과)
  - 200줄 단일 책임 원칙 준수 (PASS)

---

## 5. 범위 밖이라 안 고친 사항 및 권고사항
- `customer-home/client/src/lib/adminHelp/screens/partners.ts` 가 `owns` 에 포함되지 않아, `AdminPartnerLeads.tsx` 의 칩 props 배선 시 `check-admin-help` 게이트 위반이 발생합니다.
- 후속 배치(PL-MF1b)를 통해 `partners.ts` 에 `AdminPartnerLeads.tsx` 의 신규 `sourceHash`(`91e9474a1a7c`)를 갱신하고 props를 연결하는 것을 권장합니다.
