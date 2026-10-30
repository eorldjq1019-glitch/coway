---
intent: PL-CS1 — 사장님 10-31 본사 요청 "공식대리점, 대리점, 공식 이런 거 다 빼라(코웨이는 나와도 됨)" + "장팀장렌탈이라고 프론트에 적혀 있잖아"(브랜드 = 장팀장렌탈). 고객 사이트(coway.cowaygoodlife.kr, 운영 제목 "코웨이 공식대리점 온라인 쇼룸 | 렌탈 맞춤 상담")의 고객이 보는 글자에서 공식·대리점을 뺀다. 관리자 화면·디자인은 범위 밖. 세컨드잡은 PL-BR1 에서 끝났다.
risk: medium
owns:
  - customer-home/client/index.html
  - customer-home/client/src/components/home/ProductJsonLd.tsx
  - customer-home/client/src/components/home/ReferralBanner.tsx
  - customer-home/client/src/components/home/SiteFooter.test.tsx
  - customer-home/client/src/components/home/SiteFooter.tsx
  - customer-home/client/src/components/promo/PromoLifestyle.test.tsx
  - customer-home/client/src/lib/i18n/seoMeta.ts
  - customer-home/client/src/lib/pdfEstimateUtils.ts
  - customer-home/client/src/lib/productFormTexts.ts
  - customer-home/client/src/lib/quoteImage.ts
  - customer-home/client/src/locales/ko.json
  - customer-home/client/src/pages/LegalPage.test.tsx
  - customer-home/client/src/pages/LegalPage.tsx
  - customer-home/client/src/store/pages/StoreGuide.test.tsx
  - customer-home/client/src/store/storeA11y.b8b.test.ts
  - customer-home/client/src/store/storeTexts.ts
  - customer-home/server/agent/agentConfirmSms.ts
  - customer-home/server/db/legalDefaults.privacy.ts
  - customer-home/server/db/legalDefaults.terms.ts
  - customer-home/server/db/storeReviewSubmit.ts
  - customer-home/server/guideSeo.test.ts
  - customer-home/server/og1.test.ts
  - customer-home/server/routers/securityMfa.ts
  - customer-home/server/seo/guideSeo.ts
  - customer-home/server/seo/storeSeoData.ts
  - customer-home/server/seo/storeSeoRender.ts
  - customer-home/server/seo1.test.ts
  - customer-home/server/seo1b.test.ts
  - customer-home/server/seo2b.test.ts
  - customer-home/server/store.officialReviews.test.ts
  - customer-home/server/store.reviewSubmit.test.ts
  - customer-home/server/storeSeo.test.ts
  - customer-home/server/storeSeoFallback.test.ts
  - customer-home/server/storeSeoRoutes.test.ts
  - customer-home/server/storeSwitch.test.ts
  - customer-home/shared/branchScope.test.ts
  - customer-home/shared/branchTypes.test.ts
  - customer-home/shared/branchTypes.ts
  - customer-home/shared/businessInfoDefaults.ts
  - customer-home/shared/guideMarkdown.test.ts
  - customer-home/shared/guides/beforeContract.ts
  - customer-home/shared/guides/capacity.ts
  - customer-home/shared/guides/directWaterGuide.ts
  - customer-home/shared/guides/guides.registry.test.ts
  - customer-home/shared/guides/hotColdIce.ts
  - customer-home/shared/guides/index.ts
  - customer-home/shared/guides/installSpace.ts
  - customer-home/shared/guides/rentalBasics.ts
  - customer-home/shared/guides/totalCost.ts
  - customer-home/shared/guides/visitVsSelf.ts
  - customer-home/shared/homeBenefits.ts
  - customer-home/shared/leadOutcome.ts
  - customer-home/shared/storeTitles.test.ts
  - customer-home/shared/storeTitles.ts
  - customer-home/client/src/locales/en.json
  - customer-home/client/src/locales/id.json
  - customer-home/client/src/locales/ja.json
  - customer-home/client/src/locales/ms.json
  - customer-home/client/src/locales/th.json
  - customer-home/client/src/locales/vi.json
  - customer-home/client/src/locales/zh.json
  - customer-home/client/src/pages/cs1.noOfficialWords.test.ts
  - _prod_batches/REPORT_PL-CS1.md
owns_source: 클로드 확인 — git grep -lE "공식 또는 대리점" -- client/src client/index.html shared server(customer-home, md 제외) 중 관리자(경로·파일명에 admin/Admin/adminHelp) 제외 33개 + 같은 조건의 시험 21개 + 다른 로케일 7개(ko 외 en·id·ja·ms·th·vi·zh — 같은 키의 번역). 운영 고객 사이트 제목 코웨이 공식대리점 온라인 쇼룸  또는  렌탈 맞춤 상담(index.html·seoMeta·storeSeo*). ko.json 은 관리자 문구 키도 함께 들어 있다 — 관리자 키(admin·roleMenuPerms 등)는 건드리지 마라. 법인명 shared/businessInfoDefaults.ts "주식회사 코웨이더좋은대리점" 은 법적 표기(사장님이 개인사업자 정보 줄 때 바꾼다). 운영 처리방침·약관 **본문**은 DB(legal_docs)라 이 계약 밖 — 코드 기본값(server/db/legalDefaults.*.ts)만.
verify: cd customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 2
prior_failure:
  - 1차는 50개 파일 글자를 바꿨지만 커밋·REPORT 없이 종료했다(대상 파일에 공식·대리점 6줄 남음)
open:
  - none
---

## 2차 이어서 하기 (먼저 읽어라)
작업 트리에 1차 변경(50개 파일)이 미커밋으로 있다. 되돌리지 말고 이어서: 남은 공식·대리점 줄을 마저 바꾸고, 새 시험 cs1.noOfficialWords.test.ts 와 기존 시험을 단독으로 돌린 뒤 verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋 → REPORT.

# PL-CS1 — 고객 사이트 "공식·대리점" 제거(브랜드 장팀장렌탈)

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로(커밋 전 diff 에 "??" 없는지). 모든 .ts/.tsx 200줄 이하. 디자인·구조·데이터 로직 변경 금지(글자만). 커밋 `fix(coway): PL-CS1 고객 사이트 문구에서 공식·대리점 제거(장팀장렌탈)` + REPORT.

## 바꾸는 규칙 (확정 — PL-BR1 과 같은 규칙)
- 운영 주체·브랜드 뜻("코웨이 공식대리점", "코웨이 더좋은 공식대리점", "공식대리점 온라인 쇼룸") → `장팀장렌탈`(예: 제목 `장팀장렌탈 온라인 쇼룸 | 코웨이 렌탈 맞춤 상담`). "코웨이" 는 제품·제조사 뜻으로 남겨도 된다.
- "공식 혜택"→`혜택`, "공식 안내"→`안내`, "공식 가격"→`정가`, "공식 후기"·"공식 리뷰"→`후기`, 그 외 "공식"·"대리점" 은 빼고 문장이 자연스럽게. 영어 식별자·파일명·키 이름(officialReviews 등)은 바꾸지 마라(글자만).
- 다른 로케일(en·id·ja·ms·th·vi·zh): ko 에서 바꾼 같은 키의 번역에서 "official dealer/agency" 류 표현을 브랜드 `Jangtimjang Rental`(ja·zh 는 `장팀장렌탈` 그대로 가능)·자연스러운 문장으로. 키 추가·삭제 금지.
- 법인명(businessInfoDefaults.ts)·관리자 문구는 바꾸지 마라.

## 할 일
1. 시험 먼저 — 새 `cs1.noOfficialWords.test.ts`: 위 owns 의 고객 화면 소스(시험·businessInfoDefaults 제외)와 ko.json 의 고객 키 값들에 정규식 `/공식|대리점/` 이 0건(관리자 키는 제외 목록으로), index.html `<title>` 에 "장팀장렌탈". 실패 확인.
2. 규칙대로 교체. 기존 시험(owns 의 *.test.*)은 **기대 문자열만** 새 문구로(단언 삭제 금지).
3. verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 파일별 바꾼 줄 수, `git grep -nE "공식|대리점"` 남은 줄(관리자·법인명 외 0 이어야), verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 관리자 화면·관리자 로케일 키·법인명·DB 문서 변경, 디자인 변경, 키·식별자 이름 변경, 시험 단언 삭제.
- 해도 된다: 위 규칙의 글자 교체, 로케일 번역 교체, 시험 기대값 교체, 새 시험 1개.
