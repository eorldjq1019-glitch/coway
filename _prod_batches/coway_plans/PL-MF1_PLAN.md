---
intent: PL-MF1 — 사장님 10-30 "메타 유입 필터랑 집계도 붙여줘". ① 세컨드잡 사이트가 Meta 광고 클릭으로 들어온 방문을 놓치지 않게: 주소에 utm_source 가 없고 Meta 가 자동으로 붙이는 `fbclid` 만 있으면 utmSource="meta"·utmMedium="paid_social" 로 기록 ② 관리자 "세컨드잡 지원자 관리"에 유입 필터(전체 / Meta 광고)와 "Meta 유입 N명" 건수.
risk: low
owns:
  - partners-recruiting/client/src/lib/attribution.ts
  - partners-recruiting/client/src/lib/mf1.fbclid.test.ts
  - customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts
  - customer-home/client/src/components/admin/partner-leads/usePartnerLeadFilters.ts
  - customer-home/client/src/components/admin/partner-leads/PartnerLeadFilterChips.tsx
  - customer-home/client/src/components/admin/partner-leads/partnerLeadTexts.ts
  - customer-home/client/src/components/admin/partner-leads/mf1.metaFilter.test.tsx
  - customer-home/client/src/pages/AdminPartnerLeads.tsx
  - _prod_batches/REPORT_PL-MF1.md
owns_source: 클로드 확인(main 8593955) — 세컨드잡 UTM 수집 partners-recruiting/client/src/lib/attribution.ts(141줄) :27-38 getAttribution 의 incomingUtm(utm_source·utm_medium·utm_campaign, pickUtm), :110-111 저장값과 병합(들어온 값 우선), :137 결과. 관리자 목록은 클라이언트 필터: usePartnerLeadFilters.ts(111줄) :31- 훅, :82-91 counts(불러온 목록 기준 단계별 건수), :93- filteredLeads. 필터 칩 PartnerLeadFilterChips.tsx(191줄), 판정 함수 모음 leadFilterUtils.ts(104줄), 페이지 AdminPartnerLeads.tsx(198줄 — 늘리지 마라, 칩에 넘기는 props 한 줄 안에서만), 문구 partnerLeadTexts.ts. 목록 항목에 utmSource 가 실린다(PartnerLeadRow.tsx:27 타입 `utmSource?: string | null`, server/db/partnerLeads.ts 매퍼 — 매퍼에 없으면 멈추고 보고). 건수는 기존 단계 건수와 같은 "불러온 목록 기준"(더 보기로 더 불러오면 늘어남).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차는 attribution(fbclid)·isMetaLead·필터 상태(sourceFilter·counts.meta)·칩(sourceFilter·onSourceFilterChange·metaCount props)을 만들었지만 커밋 전에 하네스를 백그라운드로 띄우고 "백그라운드 작업 2개 대기"로 1시간 멈춰 시간 초과로 끝났다. 또 페이지 AdminPartnerLeads.tsx 가 칩에 sourceFilter·onSourceFilterChange·metaCount 를 넘기지 않아 칩이 동작하지 않는다(클로드 검수)
open:
  - none
---

# PL-MF1 — Meta 광고 유입 기록·필터·건수

## 2차 이어서 하기 (먼저 읽어라)
작업 트리에 1차 변경(attribution.ts·leadFilterUtils.ts·usePartnerLeadFilters.ts·PartnerLeadFilterChips.tsx·partnerLeadTexts.ts·새 시험 2개)이 미커밋으로 있다. 되돌리지 말고 이어서.
1. `customer-home/client/src/pages/AdminPartnerLeads.tsx` 의 `<PartnerLeadFilterChips` props 에 `sourceFilter={filters.sourceFilter} onSourceFilterChange={filters.setSourceFilter} metaCount={filters.counts.meta ?? 0}` 를 더한다 — 기존 props 줄 끝에 이어 붙여 **파일 줄 수 198 을 넘기지 마라**. 그 외 줄 그대로.
2. `mf1.metaFilter.test.tsx` 에 페이지 연결 시험이 없으면 하나 추가: AdminPartnerLeads 를 렌더(같은 폴더 기존 페이지 시험의 목 방식)해 Meta 지원자 1명·아닌 지원자 1명일 때 "Meta 유입 1명" 이 보이고 "Meta 광고" 칩 클릭 뒤 목록에 Meta 지원자만 남는다. 목 방식이 없어 어렵다면 칩 단위 시험 유지 + REPORT 에 사유.
3. 모든 명령은 **포그라운드로 끝까지**(npm run harness 를 백그라운드로 띄우지 마라 — 1차가 이것 때문에 1시간 멈췄다). 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json 은 커밋하지 마라(checkout 으로 되돌림).
4. verify exit 0 → 1차 변경과 함께 커밋 하나. REPORT 에 2차 절.

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로. 모든 파일 200줄 이하. 커밋 `feat(coway): PL-MF1 Meta 광고 유입 기록(fbclid)·지원자 유입 필터·건수` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - 새 `partners-recruiting/client/src/lib/mf1.fbclid.test.ts`: (a) `?fbclid=abc` 만 → utmSource "meta", utmMedium "paid_social" (b) `?utm_source=instagram&fbclid=abc` → utmSource "instagram"(직접 붙인 UTM 이 이긴다), utmMedium 은 들어온 값 그대로(없으면 없음) (c) fbclid 없음 → 지금과 같음 (d) fbclid 값 자체는 어디에도 저장·전송하지 않는다(반환 객체·localStorage 에 "abc" 없음).
   - 새 `customer-home/client/src/components/admin/partner-leads/mf1.metaFilter.test.tsx`: `isMetaLead` — utmSource 가 meta·facebook·fb·instagram·ig(대소문자 무시, 앞뒤 공백 무시)면 true, 그 외·null 은 false. usePartnerLeadFilters 에 유입 필터 "meta" 를 걸면 Meta 지원자만 남고, counts.meta 는 다른 필터(담당자·기간 등)가 걸린 목록 기준 Meta 건수. 칩 영역에 "Meta 유입 N명" 이 보이고 "Meta 광고" 칩을 누르면 필터가 바뀐다.
2. `attribution.ts`: incomingUtm 을 만든 직후, utm_source 가 없고 `params.get("fbclid")` 가 비어 있지 않으면 utmSource="meta", utmMedium 이 없으면 "paid_social". fbclid 값은 보관하지 마라.
3. `leadFilterUtils.ts`: `export function isMetaLead(lead: { utmSource?: string | null }): boolean`.
4. `usePartnerLeadFilters.ts`: `sourceFilter` 상태("all" | "meta", 기본 "all")·setter, filterPassLeads 단계에서 적용, counts 에 `meta`(유입 필터를 걸기 전 목록 기준 Meta 수 — 그래야 "전체" 화면에서도 Meta 몇 명인지 보인다), resetFilters·isFiltered 에 포함. PartnerStageCounts 타입에 meta 추가.
5. `PartnerLeadFilterChips.tsx`: 기존 칩 묶음 옆에 "유입" 칩 두 개(전체 / Meta 광고) + "Meta 유입 {counts.meta}명" 작은 글자. 375px 에서 줄바꿈. 문구는 partnerLeadTexts.ts 에. `AdminPartnerLeads.tsx` 는 칩에 sourceFilter·setSourceFilter 를 넘기는 것만(기존 props 줄 안에 덧붙여 줄 수 유지).
6. 단일 vitest(두 새 시험 + 기존 attribution 시험 + partner-leads 폴더 시험) → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, 시험 결과, verify 끝 30줄(두 앱).

## 하지 마라 / 해도 된다
- 하지 마라: 서버·Firestore 쿼리·색인 추가(이번엔 불러온 목록 기준), fbclid 저장, 고객 사이트(customer-home 의 고객용 attribution) 수정, 기존 단계 건수·탭 변경, 기존 시험 단언 삭제.
- 해도 된다: 새 함수·상태·칩, 타입에 meta 추가, 시험 2개.
