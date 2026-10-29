---
intent: PL-SJF4 — 세컨드잡 마무리(사장님 10-29 "ㄱ"). ① 세컨드잡 FAQ 의 단정 표현("누구나", "어려움이 없도록", "통보되지 않습니다", "4대보험 변동 없음·안심")을 조건부 문구로 바꾼다(표시광고·세무 오해 방지, 마스터 플랜 B7) ② 파트너 포털의 서류 올리기 카드가 기능이 꺼져 있으면 아무 안내 없이 사라진다 → "준비 중" 안내를 보인다.
risk: low
owns:
  - partners-recruiting/client/src/data/faqFallback.ts
  - partners-recruiting/client/src/data/sjf4.faqWording.test.ts
  - customer-home/client/src/components/partner/PartnerDocUploadCard.tsx
  - customer-home/client/src/components/partner/PartnerDocUploadCard.test.tsx
  - _prod_batches/REPORT_PL-SJF4.md
owns_source: 클로드 확인(main 60c23e9) — faqFallback.ts 단정 문구: id "eligibility"(누구나 지원·무관), "anyone"(어려움이 없도록 적극 도와), "faq-work-notice"(별도 통보되지 않습니다), "faq-work-insurance"(변동이 없으므로 안심하고). 이 파일을 읽는 곳: hooks/useFaqFilter.ts·components/home/FaqSection.tsx(defaultFaqKeywords)·scripts/build-jsonld.mjs(빌드 때 운영 HTML 의 FAQPage JSON-LD 를 이 파일로 만든다 — client/index.html 의 옛 사본은 손대지 마라). 시험: hk2.test.tsx:47-51(id 순서), pay1.payoutDay.test.ts(faq-payout 문구), useFaqFilter.test.ts — 이 단정 문구들을 단언하는 시험 없음(grep "누구나 지원\|어려움이 없도록\|통보되지 않\|안심하고" = faqFallback.ts·client/index.html 뿐). 운영 세컨드잡 FAQ DB 는 0건(클로드 10-29 공개 조회) → 이 파일 문구가 화면에 나간다. PartnerDocUploadCard.tsx(133줄) :32 `if (docsQuery.isError) return null;` — 기능 꺼짐은 flagGuard 가 FORBIDDEN 을 던진다. 기존 시험 PartnerDocUploadCard.test.tsx:35-44 가 오류면 null 을 단언한다(이 계약에서 바꾼다).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-SJF4 — 세컨드잡 FAQ 조건부 문구 + 서류 카드 준비 중 안내

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로 쓴다(셸 echo·리다이렉트로 한글 쓰지 마라 — ?? 로 깨진 적 있다). 커밋 `fix(coway): PL-SJF4 세컨드잡 FAQ 단정 표현을 조건부로·서류 카드 준비 중 안내` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - 새 `partners-recruiting/client/src/data/sjf4.faqWording.test.ts`: fallbackFaqs 전체 answer 를 합친 문자열에 "누구나 지원할 수", "어려움이 없도록", "통보되지 않습니다", "안심하고" 가 **없다**. 그리고 아래 2번 새 문장 4개가 각각 정확히 들어 있다. id 순서(전체 id 배열)는 바꾸기 전과 같다(바꾸기 전 배열을 시험 안에 상수로 적어 비교).
   - `PartnerDocUploadCard.test.tsx` 의 :35-44 오류 시험을 "오류(기능 꺼짐)면 카드 제목과 '서류 제출은 아직 준비 중이에요' 안내가 보이고 파일 선택 input 과 업로드 버튼은 없다" 로 바꾼다. 다른 시험은 바꾸지 마라.
2. `faqFallback.ts` answer 4개를 **정확히** 아래 문장으로(question·id·category·순서 그대로):
   - eligibility: `만 19세 이상 내국인이라면 성별·연령·학력·경력·직업과 관계없이 지원할 수 있어요. 활동 승인 여부는 담당자 상담 후 결정돼요.`
   - anyone: `상담 신청을 하시면 담당자가 배정되어 활동 방법부터 수수료 정산까지 안내해 드려요. 다만 활동 성과는 개인마다 다를 수 있어요.`
   - faq-work-notice: `활동 수입은 3.3% 사업소득으로 처리되며, 회사가 현재 직장에 따로 알리지는 않아요. 다만 연간 소득 규모에 따라 종합소득세 신고나 건강보험료 산정에 반영될 수 있으니 자세한 내용은 세무 전문가와 확인해 주세요.`
   - faq-work-insurance: `일반적으로 현재 직장의 4대보험 자격에는 영향이 없어요. 다만 사업소득이 일정 금액을 넘으면 건강보험료(소득월액 보험료)가 추가로 부과될 수 있어 개인 상황에 따라 확인이 필요해요.`
3. `PartnerDocUploadCard.tsx` :32 를 바꾼다: 오류면 null 대신 같은 카드 틀(제목·아이콘 유지)에 안내 한 줄 `서류 제출은 아직 준비 중이에요. 필요한 서류는 담당자가 따로 안내해 드려요.` 만 보이고 파일 선택·업로드·목록은 렌더하지 않는다. 375px 에서 줄바꿈(고정 폭 금지). 줄 수 200 이하.
4. 단일 vitest(partners: sjf4.faqWording·pay1.payoutDay·components/hk2 / customer-home: PartnerDocUploadCard.test.tsx) → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄 원문(utf-8), 시험 결과, verify 끝 30줄(두 앱 각각).

## 하지 마라 / 해도 된다
- 하지 마라: 다른 FAQ 문구·순서 변경, client/index.html 수정, build-jsonld.mjs 수정, partner_doc_upload 플래그 값 변경, 서버 수정, 기존 시험 단언 삭제(1번에 적은 하나만 교체).
- 해도 된다: 위 4문장, 카드 안내 한 줄, 새 시험 파일 하나.
