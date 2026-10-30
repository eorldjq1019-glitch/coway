---
intent: PL-LP2 — 사장님 10-30 세컨드잡 홈을 새 랜딩으로 교체 + "관리자랑 연결". 랜딩의 데이터 섹션을 관리자 데이터에 연결한 React 컴포넌트로 만든다 — 수입 계산기(관리자 단가)·후기(관리자 콘텐츠)·FAQ(관리자 콘텐츠+폴백)·신청 섹션(관리자 연락 방법·카카오)·문의하기 시트(지원자 관리로 접수). Home 에는 붙이지 않는다(LPW 가 붙인다). 설계 _prod_batches/landing_v2/LANDING_V2_DESIGN.md 2절.
risk: medium
owns:
  - partners-recruiting/client/src/components/landing/LandingCalc.tsx
  - partners-recruiting/client/src/components/landing/landingCalc.ts
  - partners-recruiting/client/src/components/landing/LandingReviews.tsx
  - partners-recruiting/client/src/components/landing/LandingFaq.tsx
  - partners-recruiting/client/src/components/landing/LandingApply.tsx
  - partners-recruiting/client/src/components/landing/InquirySheet.tsx
  - partners-recruiting/client/src/components/landing/inquiryPayload.ts
  - partners-recruiting/client/src/components/landing/useInquirySubmit.ts
  - partners-recruiting/client/src/components/landing/lp2.calc.test.tsx
  - partners-recruiting/client/src/components/landing/lp2.content.test.tsx
  - partners-recruiting/client/src/components/landing/lp2.inquiry.test.tsx
  - _prod_batches/REPORT_PL-LP2.md
owns_source: 클로드 확인(main f25af83). 원본 A:/안티그래비티/코웨이/_prod_batches/landing_v2/landing_v2_src.zip(git 무시 — 레인 밖 C:/tmp/lp2_src 에 풀어 읽기만) index.html 의 #calc(:814-830, 계산 스크립트 :1073-1107 — 단가표 PRODUCTS 는 쓰지 않는다), #reviews(스크립트 :1028-1071 — REVIEWS 예시는 쓰지 않는다), #faq, #apply(:890-905 연락 방법 라디오·공식 신청서 링크·카카오), 문의 시트 :955-990(이름·연락처·희망 시간 4개·연락 방법·동의) 와 제출 :1243-1262. 기존 연결 본보기: 계산기 client/src/components/IncomeSimulator.tsx(189줄, config.commission + incomeSimulatorCategories + shared/referralPayout.computePayout, 단가 없으면 숨김), 후기 TestimonialCards.tsx(public.content testimonial: name·quote·role·asOf), FAQ home/FaqSection.tsx + hooks/useFaqFilter.ts + data/faqFallback.ts, 카카오 home/ContactSections.tsx:13, 연락 방법 pages/useEnabledContactMethods.ts(config.applyContactMethods), 신청 제출 pages/Apply.tsx:72-81(onSuccess: gaLead·trackEvent("apply_submit")·idempotencyKey 갱신·isExisting → /apply/complete?state=existing·그 외 /apply/complete?token&customer)·:117-125(payload: name.trim()·phone·preferredTime·preferredContactMethod·consent true·consentVersion PRIVACY_CONSENT_VERSION·marketingConsent·website·idempotencyKey·...getAttribution()), 클라이언트 검증 lib/consultationForm.ts, 휴대폰 형식 formatKoreanMobilePhone, 희망 시간 문구 pages/ApplyTimeOptions.ts. 서버 enum server/partnersSchemas.ts:6 "전화"|"문자 메시지"|"카카오톡".
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-LP2 — 랜딩 v2 데이터 섹션·문의 시트(관리자 연결)

이 레인에서 실행. owns 밖 수정 금지(Apply.tsx·서버·IncomeSimulator 등 본보기 파일은 읽기만), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. 모든 .ts/.tsx 200줄 이하. 클래스명은 원본 그대로(스타일은 LP1 의 landing.css 가 `.lp` 아래로 준다 — 이 계약에서 CSS 파일을 만들지 마라). 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json 은 커밋하지 마라. 커밋 `feat(coway): PL-LP2 랜딩 v2 계산기·후기·FAQ·신청·문의 시트(관리자 연결)` + REPORT.

## 할 일 (순서대로)
1. 원본 풀기: `mkdir -p /c/tmp/lp2_src && cd /c/tmp/lp2_src && unzip -o "A:/안티그래비티/코웨이/_prod_batches/landing_v2/landing_v2_src.zip"`.
2. 시험 먼저(실패 확인):
   - `lp2.inquiry.test.tsx` — `buildInquiryPayload(form, attribution, idempotencyKey)`: "문자" → preferredContactMethod "문자 메시지", "전화"·"카카오톡" 그대로; name trim; consent true·consentVersion = PRIVACY_CONSENT_VERSION; attribution(referralCode·utmSource 등) 펼침; website 빈 값이면 키 없음. InquirySheet 렌더: config.applyContactMethods=["전화","카카오톡"] 이면 "문자" 선택지가 DOM 에 없다; 켜진 게 하나면 자동 선택; 필수 누락이면 mutate 0회 + 오류 문구; 정상 제출이면 mutate 1회 + 같은 시트에서 두 번 눌러도 idempotencyKey 동일; 성공 콜백에서 gaLead 1회 + `/apply/complete?token=…&customer=…` 이동, isExisting 이면 `/apply/complete?state=existing`; 서버 오류면 메시지 표시 + 이동 0회.
   - `lp2.calc.test.tsx` — config.commission 없음 → LandingCalc 렌더 결과 null; 단가 있음 → 카테고리 담기·수량 ± 시 실수령 = computePayout 결과(원천징수율 config), "세전"·"12개월 누적" 표시; 원본 단가 숫자(300000·270000 등)가 소스에 없다(`landingCalc.ts`·`LandingCalc.tsx` 원문 검사).
   - `lp2.content.test.tsx` — LandingReviews: testimonial 0건 → null, 2건 → 카드 2장(name·quote·role), "예시 후기"·별점 없음. LandingFaq: 관리자 FAQ 없음 → faqFallback 10개 중 첫 항목 질문 보임, 클릭하면 답 펼침. LandingApply: 연락 방법 필터·카카오 URL 없으면 카카오 버튼 없음·"공식 신청서" 링크 href "/apply".
3. `inquiryPayload.ts`: 위 순수 함수 + 클라이언트 검증(이름 2자 이상, 휴대폰 `^01[016789]\d{7,8}$`(하이픈 제거 후), 희망 시간 필수, 연락 방법 필수, 동의 필수 — consultationForm.ts 의 규칙·오류 문구와 같게. 가능하면 그 함수를 import 해서 재사용).
4. `useInquirySubmit.ts`: `trpc.public.submitConsultation.useMutation` + Apply.tsx:72-81 과 같은 onSuccess(gaLead·trackEvent("apply_submit","landing_sheet")·isExisting 분기·이동)·onError(메시지 상태). **idempotencyKey 는 훅이 마운트될 때 `crypto.randomUUID()` 하나를 만들고 성공했을 때만 새로 만든다 — 시트를 닫았다 다시 열거나 실패 후 재시도해도 같은 키**(응답 유실 뒤 재개방 중복 신청 방지 — 코덱스 검수). 시험에 "닫고 다시 열어 제출해도 키 동일" 추가.
5. `InquirySheet.tsx`: 원본 시트 마크업(.sheet·.sheet-dim·.sheet__grab·.q·.input·.err·.consent), props `open`·`onClose`·`initialMethod?`. **포털(createPortal) 금지 — 호출한 곳(.lp 안)에 그대로 렌더**(스타일이 `.lp` 아래로만 정의된다). **동의 칸 바로 위에 Apply.tsx 와 같은 개인정보 수집·이용 고지(수집 항목·목적·보유기간 — Apply.tsx 가 쓰는 privacyConsentSections 데이터를 import 해 같은 내용)를 접힘 가능한 형태로 표시**하고, 시험에 "고지의 수집 항목 문구가 시트에 보인다" 추가(코덱스 검수: 이름·전화 입력 직전 고지 누락). 열리면 첫 입력 포커스·Esc 닫기·포커스 가두기·`document.documentElement.classList.add("lp-lock")`(닫으면 제거). 연락처 입력은 formatKoreanMobilePhone. 희망 시간 4개는 ApplyTimeOptions.ts 문구. 동의 문구 옆 `/privacy` 링크(새 탭 아님). 허니팟 `website` 숨김 입력. 제출 버튼 전송 중 disabled + "보내는 중…".
6. `LandingCalc.tsx` + `landingCalc.ts`(순수 계산): IncomeSimulator 와 같은 데이터·계산 함수, 원본 #calc 마크업(.apl 가로 칩·.line 수량·#sumNet 실수령·세전·12개월 누적). 칩 목록은 incomeSimulatorCategories, 단가는 config.commission(byCategory 우선, 없으면 perUnitKrw). 단가가 하나도 없으면 null. "내 제품별 수수료 상담받기" 버튼은 `onInquiry` prop. **IncomeSimulator 가 보여 주는 고지(기준일 asOf·원천징수 3.3%·실적에 따라 달라지며 보장하지 않는다는 문구 등 IncomeSimulator.tsx 의 안내 문구 전부)를 합계 아래에 같은 내용으로 표시**하고 시험에 단언 추가(코덱스 검수: 예상 수입 노출 시 비보장 고지 필수).
7. `LandingReviews.tsx`: 원본 #reviews 마크업(.rv·.rcard·이전/다음/일시정지 버튼·3.5초 자동 넘김·reduced-motion 정지·화면 밖이면 정지). 데이터는 public.content testimonial. 0건이면 null. 별점·평균·"예시 후기" 표시 없음. `asOf` 가 있으면 카드 하단 작은 글자.
8. `LandingFaq.tsx`: 원본 #faq 아코디언 마크업, 데이터 useFaqFilter(public.content faq).
9. `LandingApply.tsx`: 원본 #apply — 연락 방법 라디오(useEnabledContactMethods 와 같은 필터, 값 표시는 "전화"/"문자"/"카카오톡"), "문의 남기기" 버튼 → `onInquiry(method)`, "공식 신청서로" 링크 → wouter `Link href="/apply"`(추천코드·UTM 은 attribution 저장소가 이미 넘긴다), 카카오 버튼은 config.kakaoChannelUrl 있을 때만 + 클릭 시 `track({eventType:"kakao_click"…})`.
10. 단일 vitest(lp2 시험 3개 + Apply.test·ap2.contactMethods.test·IncomeSimulator.test) → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 파일별 줄 수, 시험 결과, `grep -nE "300000|270000|김○○|예시 후기" client/src/components/landing` 0줄, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: Home.tsx·App.tsx·landing.css 수정(LP1 몫), 서버·스키마·Apply.tsx 수정, 원본 하드코딩 단가표·예시 후기, `dangerouslySetInnerHTML`, `typeof … === "function"` 류 목 맞춤 분기, 기존 시험 수정.
- 해도 된다: landing/ 아래 새 파일, 기존 훅·함수 import 재사용.
