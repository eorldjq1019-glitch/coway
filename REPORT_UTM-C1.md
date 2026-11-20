# REPORT: UTM-C1 광고 소재 이름(utm_content) 수집·저장·표시 + 칸반 대비 + 시험 날짜 고정

## 1. 수정 및 신규 파일 목록 (owns 대조)
모든 변경 파일은 PLAN.md 의 `owns` 범위 내에 100% 일치합니다.

- `REPORT_UTM-C1.md` (신규)
- `partners-recruiting/client/src/lib/attributionShared.ts` (수정)
- `partners-recruiting/client/src/lib/attribution.ts` (수정)
- `partners-recruiting/client/src/lib/attributionVerify.ts` (수정)
- `partners-recruiting/client/src/lib/attribution.test.ts` (수정)
- `partners-recruiting/server/partnersSchemas.ts` (수정)
- `partners-recruiting/server/db/core.ts` (수정)
- `partners-recruiting/shared/consultationCore.ts` (수정)
- `partners-recruiting/server/leadFlow.parity.test.ts` (수정)
- `customer-home/shared/consultationCore.ts` (수정)
- `customer-home/server/db/partnerLeads.ts` (수정)
- `customer-home/server/db/partnerTypes.ts` (수정)
- `customer-home/server/leadSourceMatch.ts` (수정)
- `customer-home/server/leadSourceMatch.test.ts` (수정)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx` (수정)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailSections.tsx` (수정)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx` (수정)
- `customer-home/client/src/components/admin/partner-leads/utm1.utmContent.test.tsx` (신규)
- `customer-home/client/src/components/admin/kanban/KanbanCard.tsx` (수정)
- `customer-home/server/partnerExclusion.routes.test.ts` (수정)

## 2. 할 일 1 시험 사전 실패 vs 사후 통과 대조
1. `partners-recruiting/client/src/lib/attribution.test.ts`
   - `(f) utm_content 를 읽어 반환하고 저장한다`
     - 수정 전: FAIL (`AssertionError: expected undefined to be 'video_a'`)
     - 수정 후: PASS
   - `(g) 120자 넘는 utm_content 는 버린다`
     - 수정 후: PASS
2. `partners-recruiting/server/leadFlow.parity.test.ts`
   - `partners submitConsultation이 생성한 리드를 customer-home listPartnerLeads가 source/leadStage 포함하여 조회한다`
     - 수정 전: FAIL (`AssertionError: expected undefined to be 'video_a'`)
     - 수정 후: PASS
3. `customer-home/server/leadSourceMatch.test.ts`
   - `partnerLeadFields default values`
     - 수정 전: FAIL (`AssertionError: expected { ... } to deeply equal { ... }` - missing utmContent: null)
     - 수정 후: PASS
4. `customer-home/client/src/components/admin/partner-leads/utm1.utmContent.test.tsx`
   - `U1 표 행에 소재 이름까지 보인다`
     - 수정 전: FAIL (`AssertionError: expected '... meta / paid_social / spring' to contain 'meta / paid_social / spring / video_a'`)
     - 수정 후: PASS
   - `U2 소재 이름이 없으면 예전과 같다`
     - 수정 후: PASS
5. `customer-home/server/partnerExclusion.routes.test.ts`
   - `⑥ reissueLink 파트너 문서 → 거부이고 토큰 쓰기 0회`
     - 수정 전: FAIL (`AssertionError: promise resolved "{ ok: true }" instead of rejecting`)
     - 수정 후: PASS

## 3. 줄 수 및 cmp 검증 결과
- `wc -l partners-recruiting/server/db/core.ts customer-home/server/db/partnerLeads.ts`
  ```
    200 partners-recruiting/server/db/core.ts
    200 customer-home/server/db/partnerLeads.ts
    400 total
  ```
  (둘 다 정확히 200줄 유지)
- `wc -l partners-recruiting/shared/consultationCore.ts customer-home/shared/consultationCore.ts`
  ```
    195 partners-recruiting/shared/consultationCore.ts
    195 customer-home/shared/consultationCore.ts
    390 total
  ```
  (둘 다 195줄 유지)
- `cmp customer-home/shared/consultationCore.ts partners-recruiting/shared/consultationCore.ts`
  - exit code: 0 (출력 없음, 바이트 단위 100% 동일)

## 4. verify 실행 결과 (Exit Code: 0)
명령어:
`cmd /c "cd partners-recruiting && npx vitest run shared/sharedCopyParity.test.ts client/src/lib/attribution.test.ts client/src/lib/mf1.fbclid.test.ts server/leadFlow.parity.test.ts server/leadFlow.idempotent.test.ts && npx tsc --noEmit && cd ../customer-home && npx vitest run server/leadSourceMatch.test.ts server/partnerExclusion.routes.test.ts server/partnerLeads.test.ts server/partnerLeads.detail.test.ts client/src/components/admin/partner-leads && npx tsc --noEmit"`

실행 마지막 30줄 출력:
```
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v4.1.11 A:/lanes/coway-utm1/partners-recruiting


 Test Files  5 passed (5)
      Tests  25 passed (25)
   Start at  21:19:31
   Duration  3.40s (transform 1.13s, setup 125ms, import 5.39s, tests 97ms, environment 0ms)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

 RUN  v4.1.11 A:/lanes/coway-utm1/customer-home


 Test Files  27 passed (27)
      Tests  88 passed (88)
   Start at  21:19:42
   Duration  8.23s (transform 4.55s, setup 742ms, import 22.10s, tests 5.96s, environment 61.90s)

npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.
```
Exit Code: 0

## 5. 처리하지 못한 항목
없음 (모든 지시사항 100% 구현 완료)

## 6. 범위 밖이라 안 고친 발견 사항
없음
