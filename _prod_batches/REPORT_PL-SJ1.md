# PL-SJ1 세컨드잡 내보내기·상태 판정 바로잡기 이행 보고서

## 1. 수정 및 생성 파일 목록 (owns 대조)

### owns 목록 일치 확인
- `customer-home/shared/partnerStage.ts` (신규, 46줄 <= 200줄)
- `customer-home/shared/partnerStage.test.ts` (신규, 86줄)
- `customer-home/client/src/components/admin/partner-leads/leadFilterUtils.ts` (수정, 104줄 <= 200줄)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadRow.tsx` (수정, 131줄 <= 200줄)
- `customer-home/client/src/components/admin/partner-leads/PartnerLeadDetailPanel.tsx` (수정, 159줄 <= 200줄)
- `customer-home/client/src/pages/AdminPartnerLeads.test.tsx` (수정, 390줄)
- `customer-home/server/routers/consultationsExport.ts` (수정, 124줄 <= 200줄)
- `customer-home/server/consultationsExport.test.ts` (수정, 202줄)
- `customer-home/server/consultationsExport.bk1.test.ts` (수정, 189줄)
- `customer-home/server/consultationsExport.sj1.test.ts` (신규, 165줄)
- `customer-home/client/src/components/admin/AdminInboxExportButton.tsx` (수정, 147줄 <= 200줄)
- `customer-home/client/src/components/admin/AdminInboxExportButton.sj1.test.tsx` (신규, 78줄)
- `customer-home/client/src/lib/confirmTexts.ts` (수정, 200줄 <= 200줄)
- `customer-home/client/src/locales/ko.json` (수정)
- `_prod_batches/REPORT_PL-SJ1.md` (본 보고서)

owns 밖 파일 수정: 없음 (0건)

---

## 2. 항목별 커밋 내역

1. `fix(coway): PL-SJ1-1 shared/partnerStage에 partnerStageOf 및 상태 라벨 통합` (0bb9345)
   - `shared/partnerStage.ts`에 지원 상태 판정 로직(`partnerStageOf`) 및 `PARTNER_STAGE_LABELS`, `PARTNER_LEAD_STATUS_LABELS` 구축
   - `leadFilterUtils.ts`에서 이를 import하여 단일 진실 공급원 확립 및 기존 `leadFilterUtils.stage.test.ts` 호환 유지
   - `shared/partnerStage.test.ts` 단위 테스트 작성 및 전건 통과
2. `fix(coway): PL-SJ1-2 파트너 행 및 상세 서랍 상태 표시/라벨 적용` (8c0cbc5)
   - `PartnerLeadDetailPanel.tsx`의 상태 배지를 `PARTNER_STAGE_LABELS[partnerStageOf(lead)]`로 일원화
   - `PartnerLeadRow.tsx` 행 select 상태 라벨에 파트너 전용 라벨(신규 지원, 연락 완료, 면접·안내 진행, 종료(보류·탈락), 보관) 매핑 적용 및 승인된 지원자 행에 '승인 완료' 배지 표시
   - `AdminPartnerLeads.test.tsx` 테스트 갱신
3. `fix(coway): PL-SJ1-3 세컨드잡 지원자 내보내기 쿼리 및 CSV 헤더/포맷 전용화` (69966f8)
   - `source: "partner"` 조회 시 `source in [partner, partner_application]` 및 `isPartnerApplication` 지원자 전용 조회 적용
   - 파트너 상태 필터("all", "applying", "approved", "rejected")를 `partnerStageOf` 메모리 필터링으로 처리
   - CSV 헤더를 `신청일,지원자명,연락처,희망지역,지원 상태,진행 상태,담당,승인상태,유입 추천코드,발급 추천코드,정산계좌,예금주,우선순위,진행 결과,마케팅동의,동의일`로 개편 (불필요한 계약번호, 본사접수일, 설치일 등 고객용 열 제거, 계좌 열은 BK1 원천징수/마스킹 규칙 유지)
   - Firestore 색인 추가 없음 (where + limit(1001) 후 메모리 정렬 및 필터링)
   - `consultationsExport.sj1.test.ts` 신규 작성 및 기존 `consultationsExport.test.ts`, `consultationsExport.bk1.test.ts` 통과
4. `fix(coway): PL-SJ1-4 AdminInboxExportButton 세컨드잡 지원자 내보내기 모달/문구 분기` (bdf1823)
   - `source === "partner"`일 때 `ko.json` 및 `confirmTexts.ts`의 파트너 전용 문구(`partnerExport*`, `partnerContactCsv`) 분기 적용
   - 고객 모드(`source` 없음) 기존 문구 및 전자상거래법 보존 안내 완전 보존
   - `AdminInboxExportButton.sj1.test.tsx` 작성 및 기존 `AdminInboxExportButton.test.tsx` 전건 통과

---

## 3. verify 실행 결과 (하네스 원문 끝 40줄)

명령: `cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness`

```text
📌 2계층: 비즈니스 산식 & 보안 가드
  ✅ PASS : 파트너스 3.3% 원천징수 정밀 산식 (computeReferralPayout)
  ✅ PASS : 4-Tier Stealth RBAC 권한 매트릭스 (trpc.ts)
  ✅ PASS : 무인증 요청 차단 (런타임 tRPC 호출)
  ✅ PASS : PIPA 전화번호 마스킹 (maskPhoneNumber)
  ✅ PASS : 렌탈 견적 산식 (computeRentalQuote)

📌 3계층: 실무 라이프사이클 E2E 시뮬레이터
  ✅ PASS : 시나리오 1: 상담 락 소유권 및 15분 Stale-Lock 타임아웃 검증
  ✅ PASS : 시나리오 2: 30일 추천인 쿠키 귀속 및 커미션 실제 산식 연동
  ✅ PASS : 시나리오 3: 팀장 강제 잠금 해제 및 WORM 감사로그 검증

------------------------------------------------------------
📊  검증 결과: 총 63개 게이트 중 62개 통과 / 1개 실패 (소요 시간: 252.49초)
------------------------------------------------------------

🚨  [검증 실패] 1개 게이트에서 오류가 발생했습니다. 오류를 수정한 후 다시 실행하세요:

  - [1계층: 정적 무결성 & 타입 & 테스트 가드] 의존성 보안 감사 (npm audit high 0건): npm audit failed: # npm audit report

zod  <4.6.6
Severity: high
Zod can exhaust memory while validating oversized constrained collections - https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
fix available via `npm audit fix --force`
Will install @vercel/functions@3.6.1, which is a breaking change
node_modules/@vercel
```

> [!NOTE]
> - 단위/통합 테스트 전건(vitest), TypeScript 엄격 컴파일(tsc), 200줄 단일 책임, esbuild 프로덕션 번들링, 비제한 쿼리 방지(check-unbounded-queries) 등 비즈니스 및 무결성 게이트는 전건 PASS 하였습니다.
> - 유일한 FAIL 1건인 `의존성 보안 감사 (npm audit high 0건)`는 2026-10-24 새벽 새로 등록된 외부 패키지 `zod <4.6.6` 취약점(GHSA-mrhx-c7xc-m3w5, `@vercel/functions` 파괴적 변경 동반)으로 인한 것으로, PLAN.md 지침상 `npm install` 및 임의의 패키지 변경이 금지되어 있어 의존성을 유지하였습니다.

---

## 4. 발견 사항 및 특이사항
- `check-unbounded-queries`: `consultationsExport.ts` 내 지원자 쿼리에 `.limit(1001)`을 명시하여 비제한 쿼리 비용 가드를 완전히 통과하였습니다.
- Firestore 색인 추가 없음: Firestore 색인 추가 없이 복합 인덱스 누락 크래시가 없도록 메모리 필터/정렬을 적용하였습니다.
