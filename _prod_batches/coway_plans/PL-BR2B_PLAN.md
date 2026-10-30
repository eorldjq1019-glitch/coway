---
intent: PL-BR2B — 사장님 10-31 "계산기 칩 옆으로 스와이프가 안 된다, 내가 준 프론트 코드로 한 거면 돼야 한다". 원본 랜딩의 인라인 스크립트가 하던 동작 중 이식에서 빠진 것을 원본 그대로 채운다(원본 동작 목록 _prod_batches/landing_v2/DESIGN_ORIGINAL.md 8절). 디자인·글자 변경 없음.
risk: low
owns:
  - partners-recruiting/client/src/components/landing/LandingCalc.tsx
  - partners-recruiting/client/src/components/landing/LandingHeader.tsx
  - partners-recruiting/client/src/components/landing/LandingSteps.tsx
  - partners-recruiting/client/src/components/landing/LandingBar.tsx
  - partners-recruiting/client/src/components/landing/InquirySheet.tsx
  - partners-recruiting/client/src/components/landing/useDragScroll.ts
  - partners-recruiting/client/src/components/landing/useSheetDrag.ts
  - partners-recruiting/client/src/components/landing/useActiveSection.ts
  - partners-recruiting/client/src/components/landing/br2b.behaviors.test.tsx
  - partners-recruiting/client/src/components/landing/InquiryConsent.tsx
  - partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx
  - partners-recruiting/client/src/components/landing/lp8b.sheetLock.test.tsx
  - _prod_batches/REPORT_PL-BR2B.md
owns_source: 클로드 확인(main = LT1·LP8B 합류본). 빠진 동작(원본 index.html 위치는 DESIGN_ORIGINAL.md 8절에 줄 번호): ① 8.4 계산기 칩 줄 마우스 좌우 드래그(4px 넘게 움직이면 클릭 취소, 터치는 기본 스크롤) + 칩을 담은 뒤 그 칩에 포커스 되돌림(preventScroll) — LandingCalc.tsx 에 pointerdown/scrollLeft 코드 없음 ② 8.8 헤더 탭 현재 구역 표시(IntersectionObserver rootMargin "-40% 0px -55% 0px", 대상 what·calc·compare·reviews·faq·apply, 보이는 구역 링크에만 .is-on) — LandingHeader.tsx:21·34 가 "#what" 에 is-on 고정 ③ 8.6 맨 위로 버튼: 표지(.mh)가 화면에서 벗어나면 .top.is-on — LandingBar.tsx 에 관찰 코드 없음 ④ 8.7 단계 폰 목업 3초 자동 넘김(점 버튼 4개 aria-label "N단계 보기"·aria-current, 포인터·터치·포커스 중 멈춤, 화면 50% 미만이면 멈춤, reduced-motion 이면 자동 넘김 없음) — LandingSteps.tsx 에 없음 ⑤ 8.9 시트 손잡이(.sheet__grab) 아래로 100px 넘게 끌면 닫힘·아니면 원위치, 끄는 동안 .is-drag + --drag — InquirySheet.tsx:110 손잡이에 이벤트 없음. 이미 있는 것(FAQ 분류 칩 LandingFaq, Esc·포커스 가두기·연락처 하이픈 InquirySheet)은 건드리지 마라. 줄 수 Calc 135·Header 43·Steps 95·Bar 90·InquirySheet 184 — 200 넘지 않게 동작은 새 훅 파일 3개로.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-BR2B — 원본 랜딩 동작 채우기(드래그·현재 구역·맨 위로·단계 자동 넘김·시트 끌어 닫기)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. 모든 .ts/.tsx 200줄 이하. 빌드가 다시 만든 productImageManifest.json·server-dist·public/fonts·.env.example 은 커밋하지 마라. 클래스명·CSS·글자는 그대로(landing.css 에 원본 .is-on·.is-drag 등 규칙이 이미 있다 — 없으면 REPORT 에 적고 CSS 는 건드리지 마라). 커밋 `fix(coway): PL-BR2B 원본 랜딩 동작 채우기(드래그·현재 구역·맨 위로·단계 넘김·시트 끌기)` + REPORT.

## 할 일
1. 원본 확인: `_prod_batches/landing_v2/DESIGN_ORIGINAL.md` 8.4·8.6·8.7·8.8·8.9 를 읽고, 원본 코드가 필요하면 zip(`A:/안티그래비티/코웨이/_prod_batches/landing_v2/landing_v2_src.zip`)을 레인 밖 `C:/tmp/br2b_src` 에 풀어 index.html 997~1272줄을 본다.
2. 시험 먼저 — `br2b.behaviors.test.tsx`: ① 칩 줄에 마우스 pointerdown→pointermove(dx −50) 하면 scrollLeft 가 늘고, 그 직후 click 은 칩을 담지 않는다(4px 넘게 움직였으므로), 4px 이하면 담는다; 터치 pointerType 이면 드래그 처리 안 함 ② IntersectionObserver 목에서 #faq 가 보이면 헤더의 #faq 링크만 .is-on ③ .mh 가 안 보이면 .top 에 .is-on, 보이면 없음 ④ 단계: 점 버튼 4개·첫 점 aria-current, 가짜 타이머 3초 뒤 둘째 점 aria-current, reduced-motion 목이면 3초 뒤에도 그대로 ⑤ 시트 손잡이 pointerdown→move(dy 120)→up 이면 onClose 1회, dy 50 이면 onClose 0회. 실패 확인.
3. 훅 3개(useDragScroll·useActiveSection·useSheetDrag)로 동작을 넣고 각 컴포넌트에 연결. 이벤트 정리(cleanup)·reduced-motion 존중.
3-1. **(사장님 10-31 추가) 문의 시트 동의를 /apply 와 같은 "모두 동의" 묶음으로**: InquirySheet 의 단일 동의 체크박스를 기존 `@/components/ConsentAccordion`(이미 "약관 전체 동의" 체크박스가 있다)으로 교체하고, 항목은 Apply.tsx:25-28 의 consentItems 와 같게 — 필수 "개인정보 수집 및 이용 동의"(privacyConsentSections 본문) + 선택 "광고성 정보 수신 동의"(MARKETING_CONSENT_BODY). Apply.tsx 의 consentItems 를 그대로 복사하지 말고 같은 import(`@shared/privacyConsent`)로 만든다. 제출 버튼은 필수 동의 전에는 비활성(/apply 와 같음). 제출 payload 에 `marketingConsent: Boolean(선택 동의)` 를 넣는다 — `inquiryPayload.ts` 는 다른 계약(PL-BR1)이 고치는 중이니 수정하지 말고, InquirySheet 에서 `{ ...buildInquiryPayload(…), marketingConsent }` 로 덧붙인다. 시험 ⑥: "약관 전체 동의" 클릭 → 두 항목 모두 체크·제출 payload marketingConsent true; 필수만 체크 → marketingConsent false·제출 가능; 필수 미체크 → 제출 버튼 비활성·mutate 0회. InquirySheet 200줄 넘으면 동의 영역을 새 파일 `partners-recruiting/client/src/components/landing/InquiryConsent.tsx` 로 빼라(owns 로 본다).
4. 단일 vitest(br2b + 기존 랜딩 시험 전부) → verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 동작별 원본 줄·구현 위치, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 디자인·CSS·글자·데이터 연결 변경, InquirySheet 의 제출·잠금·추적 로직 변경, 새 의존성.
- 해도 된다: 새 훅 3개, 위 컴포넌트에 이벤트 연결, 시험 1개.
