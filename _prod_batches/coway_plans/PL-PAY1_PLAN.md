---
intent: PL-PAY1 — 사장님 10-29 "말일로 넣어놓자". 세컨드잡 수수료 지급일을 "확정된 다음 달 말일"로 공지한다. 지금 FAQ 는 "정확한 지급일은 상담 때 안내", 미배선 계약서 초안은 "매월 10일" 로 서로 다르다 → 둘 다 말일로 맞춘다. 운영 세컨드잡 공개 FAQ(DB)는 0건이라(클로드 10-29 `public.content {type:"faq"}` 조회 = []) 화면에 나가는 것은 코드의 대체 FAQ 다.
risk: low
owns:
  - partners-recruiting/client/src/data/faqFallback.ts
  - partners-recruiting/client/src/lib/partnerContract.ts
  - partners-recruiting/client/src/lib/partnerContract.test.ts
  - partners-recruiting/client/src/data/pay1.payoutDay.test.ts
  - _prod_batches/REPORT_PL-PAY1.md
owns_source: 클로드 확인(main 29a2e0c) — `grep -rn "지급일\|상담 때 안내\|paymentDay\|매월 10일"` (partners-recruiting client/src·server·shared·scripts, customer-home client/src·server·shared) = faqFallback.ts:16(faq-payout 답변), partnerContract.ts:17(paymentDay "매월 10일 (공휴일인 경우 익영업일)"), partnerContract.test.ts:32(`toContain("10일")`), PartnerContractModal.tsx:81(paymentDay 를 그대로 출력 — 수정 불필요), customer-home partnerPortalTexts.ts:22(표 머리글 "지급일" — 무관). hk2.test.tsx:47-51 은 FAQ id 순서만 본다(faq-payout 이 4번째 — 순서 바꾸지 마라). FAQ 선택 로직 client/src/hooks/useFaqFilter.ts:20-29(DB 가 비면 fallbackFaqs).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-PAY1 — 세컨드잡 지급일 "다음 달 말일"

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로 쓴다(셸 echo·리다이렉트로 한글 쓰지 마라 — ?? 로 깨진 적 있다). 커밋 `fix(coway): PL-PAY1 세컨드잡 수수료 지급일을 다음 달 말일로 공지` + REPORT.

## 할 일 (순서대로)
1. 새 시험 `client/src/data/pay1.payoutDay.test.ts` 를 먼저 쓰고 실패 확인: (a) `fallbackFaqs` 에서 id "faq-payout" 의 answer 에 "말일" 이 있고 "상담 때 안내" 가 없다 (b) `getContractDetails().paymentDay` 에 "말일" 이 있고 "10일" 이 없다 (c) `fallbackFaqs[3].id === "faq-payout"`(순서 유지).
2. faqFallback.ts:16 의 answer 를 정확히 이 문장으로: `계약이 확정된 다음 달 말일에 사업소득세 3.3%를 뗀 금액을 등록한 계좌로 입금해 드려요. 말일이 주말·공휴일이면 다음 영업일에 드려요.` question·id·category 는 그대로.
3. partnerContract.ts:17 paymentDay 를 `매월 말일 (주말·공휴일인 경우 익영업일)` 로. 그 외 줄 그대로.
4. partnerContract.test.ts:32 `toContain("10일")` → `toContain("말일")`. 그 외 단언 바꾸지 마라.
5. 단일 vitest(pay1.payoutDay.test.ts·partnerContract.test.ts·components/hk2.test.tsx) 통과 → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄 원문(utf-8), 시험 결과, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: FAQ 순서·다른 FAQ 문구 변경, PartnerContractModal.tsx 수정, customer-home 수정, 하네스 스크립트 수정.
- 해도 된다: 위 문구 두 줄, 시험 한 줄 교체, 새 시험 파일 하나.
