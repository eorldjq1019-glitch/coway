---
intent: PL-HK2 — 사장님 10-23 "들어와서 이해를 못 하고 돈 내야 되나부터 이게 뭐냐는 사람들도 있다". 사장님이 확인한 사실(10-23 답 "1 ㅇㅇ 2 ㅇㅇ 3 ㅇㅇ 4 ㅇㅇ"): ① 가입비·교육비 0원 ② 제품 구매·최소 실적 의무 없음 ③ 다른 회원을 모집해서 받는 수당 없음 ④ 수수료는 계약 확정 다음 달에 3.3% 떼고 입금(정확한 지급일은 미정 → "상담 때 안내"). 이 사실만으로 첫 화면 한 줄 설명·자주 묻는 질문 맨 위 4개·신청서 안심 문구를 넣는다. **prelaunch 브랜치 전용.**
risk: low
owns:
  - partners-recruiting/client/src/components/HeroExplainer.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/data/faqFallback.ts
  - partners-recruiting/client/src/hooks/useFaqFilter.test.ts
  - partners-recruiting/client/src/pages/Apply.tsx
  - partners-recruiting/client/src/components/hk2.test.tsx
  - _prod_batches/REPORT_PL-HK2.md
owns_source: 클로드 확인(prelaunch f2bc7c9 + 운영 375px) — 첫 화면 partners-recruiting/client/src/components/HeroScrollSequence.tsx(200줄 — 더 늘리지 마라) :13 `const AD_NOTE = "* 자세한 조건은 상담 시 안내"`, :175 `<p className="text-[11px] text-muted-foreground mt-1">{AD_NOTE}</p>`(statLine 아래), HeroCollage.tsx:22 같은 AD_NOTE·:76 / 자주 묻는 질문: 운영 `public.content({type:"faq"})` 가 [] 라 client/src/data/faqFallback.ts(19줄) `fallbackFaqs` 6개가 화면에 나온다(질문: 지원 자격·누구나·산재/고용보험·부업 통보·4대보험·출퇴근), `defaultFaqCategories` ["전체","지원","활동","보험","직장인"], 시험 hooks/useFaqFilter.test.ts:8-10(fallbackFaqs 와 같음) / 신청서 client/src/pages/Apply.tsx:139 `<p className="apply-lead">희망 시간에 맞춰 담당자가 연락드리고, 공식대리점 활동 흐름을 안내해 드립니다.</p>`(176줄).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-HK2 — 첫 화면 한 줄 설명·비용 질문·신청서 안심 문구

owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로(셸 금지), 커밋 전 diff 에 `??` 없는지 확인. **아래 문장을 글자 그대로 쓴다 — 바꾸거나 수치를 더하지 마라.** **실패하는 시험 먼저**(hk2.test.tsx). 하네스 포그라운드. 커밋 항목별 `feat(coway): PL-HK2-<번호> …` + REPORT(verify 원문 끝 30줄).

## 할 일
1. **첫 화면 한 줄 설명** 새 컴포넌트 HeroExplainer.tsx: 두 줄 렌더 — (가) `<p className="text-sm text-foreground mt-2 leading-relaxed">코웨이 렌탈이 필요한 지인을 소개하고, 계약이 되면 건마다 수수료를 받는 부업이에요.</p>` (나) `<p className="text-xs text-muted-foreground mt-1">가입비·교육비 0원 · 제품 구매나 실적 의무 없음</p>` 그리고 (다) 기존 AD_NOTE `* 자세한 조건은 상담 시 안내`(text-[11px]). HeroScrollSequence.tsx:175 의 AD_NOTE `<p>` 한 줄을 `<HeroExplainer />` 로 바꾸고(줄 수 늘리지 말 것 — import 1줄 추가분은 AD_NOTE 상수 줄을 지워 상쇄), HeroCollage.tsx 의 AD_NOTE 자리도 같은 컴포넌트로.
2. **자주 묻는 질문** faqFallback.ts 의 fallbackFaqs **맨 앞에** 4개 추가(기존 6개는 그대로 뒤에):
   - `{ id: "faq-cost", category: "지원", question: "돈을 내야 하나요?", answer: "아니요. 가입비·교육비는 0원이고, 제품을 사야 하거나 실적을 채워야 하는 의무도 없어요. 상담 신청도 무료예요." }`
   - `{ id: "faq-what", category: "지원", question: "무슨 일을 하나요?", answer: "코웨이 정수기·공기청정기 같은 렌탈 제품이 필요한 지인을 소개하는 일이에요. 소개받은 분이 렌탈 계약을 하면 그 건에 대한 수수료를 받아요. 제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요." }`
   - `{ id: "faq-mlm", category: "활동", question: "다단계 아닌가요?", answer: "아니요. 다른 회원을 모집해서 받는 수당은 없어요. 내가 소개한 고객의 렌탈 계약에 대해서만 수수료가 생겨요." }`
   - `{ id: "faq-payout", category: "활동", question: "수수료는 언제, 어떻게 받나요?", answer: "계약이 확정된 다음 달에 사업소득세 3.3%를 뗀 금액을 등록한 계좌로 입금해 드려요. 정확한 지급일은 상담 때 안내해 드려요." }`
   `defaultFaqKeywords` 맨 앞에 "비용" 추가. useFaqFilter.test.ts 는 fallbackFaqs 를 그대로 비교하므로 깨지지 않아야 한다(깨지면 기대값만 갱신, 단언 삭제 금지). FAQ 펼침이 첫 질문을 기본으로 펼치는 구조면 '돈을 내야 하나요?' 가 첫 번째로 보이는지 시험.
3. **신청서 안심 문구**: Apply.tsx:139 apply-lead 문단 바로 아래에 `<p className="apply-lead">상담 신청은 무료이고, 신청한다고 가입·결제가 되지 않아요. 담당자가 하는 일과 수수료를 먼저 설명해 드려요.</p>` 추가.
4. hk2.test.tsx: HeroExplainer 두 문장·각주 렌더 / fallbackFaqs 첫 4개 id 순서 faq-cost·faq-what·faq-mlm·faq-payout / Apply 화면에 안심 문구.

## 하지 마라 / 해도 된다
- 하지 마라: 지급일·금액·지원금 수치 추가, 관리자 '첫 화면 문구'(heroCopy) 로직 변경, 기존 FAQ 6개 문구 변경.
- 해도 된다: 새 컴포넌트·시험 파일.
