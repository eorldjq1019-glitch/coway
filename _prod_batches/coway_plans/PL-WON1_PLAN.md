---
intent: PL-WON1 — 10-25 운영 실테스트 보완 5번 '형식 불일치' 중 금액 입력칸. 가격 규칙·할인·지원금·제품 요금·지급 단가 입력칸이 type=number 라 1500000 처럼 콤마 없이 보여 자릿수를 잘못 읽기 쉽다(실제로 0 하나 더 붙여도 모른다). 이미 있는 lib/money.ts formatKoreanWon("30만원" 형식, 세컨드잡 단가 탭에서 같은 용도로 쓰는 중)을 작은 공용 표시 컴포넌트로 감싸 입력칸 바로 아래에 붙인다. 입력값·저장 로직은 그대로(표시만 추가).
risk: low
owns:
  - customer-home/client/src/components/admin/WonHint.tsx
  - customer-home/client/src/pages/AdminPricingRules.tsx
  - customer-home/client/src/components/admin/pricing/AdminPricingRulesExtra.tsx
  - customer-home/client/src/components/admin/AdminDiscountSettings.tsx
  - customer-home/client/src/pages/AdminPartnerSiteSettings.tsx
  - customer-home/client/src/components/admin/AdminProductFormPricingAndSpecs.tsx
  - customer-home/client/src/components/admin/AdminCommissionTableCard.tsx
  - customer-home/client/src/lib/adminHelp/screens/operations.ts
  - customer-home/client/src/components/admin/won1.amountHint.test.tsx
  - _prod_batches/REPORT_PL-WON1.md
owns_source: 클로드 확인(main f35ecb5) — formatKoreanWon 은 client/src/lib/money.ts:6(빈 값·NaN·0 이하 → "", 300000 → "30만원", 12345 → "1만 2345원"), 지금 사용처는 AdminPartnerCommissionTab.tsx:98-99·130 뿐(`formatKoreanWon(x) && <span className="text-[11px] text-muted-foreground">…`) — 이 파일은 안 바꾼다. 붙일 입력칸(전부 원 단위, % 입력칸은 제외): AdminPricingRules.tsx:129 자동이체 할인(원/월)·:133 등록비(원) / AdminPricingRulesExtra.tsx:126-133 manualDiscountMax(최대 수동 할인액) / AdminDiscountSettings.tsx:149-155 affiliateDiscountAmount(월 최대 할인액) / AdminPartnerSiteSettings.tsx:130 supportMaxAmount(지원금 최대액, label 안 인라인 input) / AdminProductFormPricingAndSpecs.tsx:68-117 monthlyFee·plan3·plan5·plan6·plan7(5개) / AdminCommissionTableCard.tsx:70-78 row.perUnitKrw(건당 지급액, `<div className="commission-card-input">…<em>원</em></div>` 다음). 줄 수: AdminPricingRules 186·Extra 178·DiscountSettings 162·PartnerSiteSettings 175·ProductFormPricingAndSpecs 149·CommissionTableCard 93 — 200 넘기지 마라. 시험 열거 `git grep -l -E "AdminPricingRules|AdminPricingRulesExtra|AdminDiscountSettings|AdminPartnerSiteSettings|AdminProductFormPricingAndSpecs|AdminCommissionTableCard" -- '*.test.*'` → AdminPartnerOw1.test.tsx·pricing/AdminPricingRulesExtra.test.tsx·AdminPartnerHub.test.tsx·AdminReferralPerformance.test.tsx·AdminShellIntegration.test.tsx·server/uxStatic.test.ts(:15 AdminPricingRules 원문에 #111·#fff·bg-white 금지, :215 flex-wrap) — 전부 owns 밖, 바꾸지 말고 통과 유지. 도움말: AdminPricingRules.tsx 는 operations.ts:76 `/pricing-rules` 의 sourceFiles(:92) → 해시 갱신. 나머지 파일은 도움말 sourceFiles 에 없다.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-WON1 — 금액 입력칸 아래 "30만원" 읽기 표시

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로만(커밋 전 diff 에 ?? 새로 없는지). 커밋 `fix(coway): PL-WON1 금액 입력칸 아래 한글 금액 표시(가격 규칙·할인·지원금·제품 요금·지급 단가)` + REPORT.

## 할 일 (순서대로)
1. **실패하는 시험 먼저** — `client/src/components/admin/won1.amountHint.test.tsx`(jsdom):
   - (a) `<WonHint value={300000} />` 렌더 → 텍스트 "30만원" 이 보인다. `value={12345}` → "1만 2345원". `"1,500,000"`(문자열) → "150만원".
   - (b) `value` 가 0, NaN, "", undefined, null, -5000 이면 아무것도 렌더하지 않는다(container 가 비어 있다).
   - (c) 원문 검사(fs.readFileSync): AdminPricingRules.tsx 에 `<WonHint` 2회, AdminPricingRulesExtra.tsx 1회, AdminDiscountSettings.tsx 1회, AdminPartnerSiteSettings.tsx 1회, AdminProductFormPricingAndSpecs.tsx 5회, AdminCommissionTableCard.tsx 1회(정규식 `/<WonHint\b/g` 개수 정확히 일치).
   - (d) AdminPricingRulesExtra 를 기존 AdminPricingRulesExtra.test.tsx 와 같은 방식으로 `manualDiscountMax: 50000` 을 넣어 렌더 → "5만원" 이 보인다. 할인율(%) 입력칸(예: prepay12 = 5)에는 "원" 표시가 붙지 않는다(`queryByText("5원")` 없음).
   단일 vitest(--testTimeout=20000)로 지금 실패 확인.
2. 새 파일 `client/src/components/admin/WonHint.tsx`:
   ```tsx
   import { formatKoreanWon } from "@/lib/money";

   export function WonHint({ value }: { value?: string | number | null }) {
     const text = formatKoreanWon(value);
     if (!text) return null;
     return (
       <span className="mt-1 block text-[11px]" style={{ color: "var(--admin-text-muted)" }}>
         {text}
       </span>
     );
   }
   ```
   formatKoreanWon 은 NaN 을 "" 로 돌려주지만 `value` 가 number NaN 이면 `Math.floor(NaN)` → isNaN 으로 걸러진다 — 확인만 하고 money.ts 는 고치지 마라.
3. 각 입력칸 **바로 다음 줄**에 `<WonHint value={…} />` 를 붙인다(입력칸 자체·onChange·value 식은 한 글자도 바꾸지 마라):
   - AdminPricingRules.tsx: `rules.autoDebitDiscount`, `rules.registrationFee`.
   - AdminPricingRulesExtra.tsx: `rules.manualDiscountMax`.
   - AdminDiscountSettings.tsx: `affiliateDiscountAmount`.
   - AdminPartnerSiteSettings.tsx: `supportMaxAmount` — label 안, input 닫는 `/>` 바로 뒤.
   - AdminProductFormPricingAndSpecs.tsx: `formData.monthlyFee`, `formData.plan3`, `formData.plan5`, `formData.plan6`, `formData.plan7`.
   - AdminCommissionTableCard.tsx: `row.perUnitKrw` — `commission-card-input` div 닫는 태그 다음.
   각 파일에 `import { WonHint } from "@/components/admin/WonHint";` 한 줄 추가(파일의 다른 `@/` import 옆).
4. 도움말: customer-home 에서 `node scripts/admin-help-hash.mjs /pricing-rules` 결과로 operations.ts `/pricing-rules` 의 sourceHash 교체, reviewedAt "2026-10-25". `node scripts/check-admin-help.mjs` exit 0.
5. 단일 vitest(새 파일 + pricing/AdminPricingRulesExtra.test.tsx + AdminPartnerOw1.test.tsx + AdminPartnerHub.test.tsx + AdminReferralPerformance.test.tsx + AdminShellIntegration.test.tsx + server/uxStatic.test.ts + client/src/lib/formatMoney.test.ts) 통과 → `npx tsc --noEmit -p .` → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 파일별 붙인 곳(줄 번호), 각 파일 줄 수, 새 해시, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: lib/money.ts·formatMoney.ts 수정, 입력칸 type 을 text 로 바꾸기, value/onChange 식 변경, 저장·검증 로직 변경, % 입력칸에 WonHint 붙이기, AdminPartnerCommissionTab.tsx 수정, owns 밖 시험 수정, 하네스·검사 스크립트 수정, 테스트 환경 감지 분기, 200줄 초과, 인라인 #색상 추가.
- 해도 된다: 새 컴포넌트·새 시험 파일, 위 import 와 `<WonHint …/>` 줄 추가, 도움말 해시·reviewedAt 갱신.
