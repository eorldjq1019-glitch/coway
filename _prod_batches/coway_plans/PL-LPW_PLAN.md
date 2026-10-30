---
intent: PL-LPW — 랜딩 v2 마무리. ① LP1 셸 Home 에 LP2(계산기·후기·FAQ·신청·문의 시트)·LP3(푸터)를 원본 순서대로 붙이고 시트 열기·빈 섹션 링크 숨김을 연결 ② 사장님 10-30 "새로 가져온 문구를 기본으로 바꿔 놔 — 코드로, 관리자에 기본 문구라고 적힌 것들도 위치 다 바뀌었으니 맞게": 세컨드잡 기본 첫 화면 문구와 관리자 카드의 기본 문구·칸 설명을 새 랜딩 기준으로 통일 ③ 운영에 저장된 옛 첫 화면 문구(기본값보다 우선한다)를 비우는 스크립트(미리보기 기본, 실행은 클로드가 배포 후).
risk: medium
owns:
  - partners-recruiting/client/src/pages/Home.tsx
  - partners-recruiting/client/src/pages/Home.test.tsx
  - partners-recruiting/client/src/pages/Home.faq.test.tsx
  - partners-recruiting/client/src/components/landing/LandingHero.tsx
  - partners-recruiting/client/src/components/landing/lp1.shell.test.tsx
  - partners-recruiting/client/src/components/landing/lpw.wiring.test.tsx
  - partners-recruiting/client/src/components/heroCopy.ts
  - partners-recruiting/client/src/components/heroCopy.test.ts
  - partners-recruiting/client/src/components/useHeroCopy.test.ts
  - partners-recruiting/client/src/components/HeroCollage.test.tsx
  - partners-recruiting/client/src/components/HeroCta.c7.test.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/hk3.test.tsx
  - partners-recruiting/client/src/components/px2.test.tsx
  - customer-home/client/src/components/admin/AdminPartnerHeroCopyCard.tsx
  - customer-home/client/src/components/admin/lpw.heroCopyCard.test.tsx
  - customer-home/scripts/ds/clear-hero-copy.mjs
  - customer-home/scripts/ds/clear-hero-copy.test.mjs
  - _prod_batches/REPORT_PL-LPW.md
owns_source: 클로드 확인(main fa903b5 = LP1~3 합류). Home.tsx(41줄) 현재 순서 LandingHeader → main(LandingHero·What·Steps·Vs·Compare·Fine) → LandingBar. 붙일 것: LandingCalc({onInquiry}), LandingReviews(), LandingFaq(), LandingApply({onInquiry(method)}), InquirySheet({open,onClose,initialMethod}), LandingFooter({hide}), LandingHeader({hide:{calc,reviews}}), LandingHero·LandingBar({onInquiry}). 원본 순서(_prod_batches/landing_v2/landing_v2_src.zip index.html): 히어로 → 하는 일 → 카테고리 → 4단계 → 같은 정수기 → #calc → #compare → #reviews → #faq → #apply → 유의사항 → 푸터 → 하단 바. 첫 화면 문구: partners heroCopy.ts:1-3 DEFAULT_HERO_EYEBROW "코웨이 공식 세컨드잡"·HEADLINE "0원으로 시작하는\n코웨이 소개 부업"·STAT_LINE "지인에게 코웨이 렌탈을 소개하고, …"(이 문자열을 단언하는 시험: heroCopy.test·useHeroCopy.test·HeroCollage.test·HeroCta.c7.test·HeroScrollSequence.test·hk3.test·px2.test — grep 으로 확인). LandingHero.tsx:16-21 useHeroCopy defaults(eyebrow "가전렌탈 세컨드잡", headline "약정 끝난 정수기,\n소개만 해도 수수료.", statLine "")·:121 mh__lead 고정 문구·:122 statLine 은 별도 줄. 관리자 카드 customer-home AdminPartnerHeroCopyCard.tsx:12-14 DEFAULT_EYEBROW "코웨이 공식 세컨드잡 모집"·DEFAULT_HEADLINE "상담만 연결해도\n쌓이는 수수료"·DEFAULT_STAT_LINE, 칸 이름 "윗줄"·"큰 제목"·"아랫줄", 안내 "마지막 단어는 색이 바뀝니다"(이 카드는 관리자 도움말 해시 원천이 아님 — partners.ts sourceFiles 확인). 서버 길이 제한 partnerSchemas.ts heroStatLine max 80. 운영 저장값은 siteSettings/heroEyebrow·heroHeadline·heroStatLine(customer-home server/db/partnerSettings.ts:17 partnerUpsertSetting, get 은 빈 문자열이면 미설정 취급 :65-66). 스크립트 본보기 customer-home/scripts/ds/seed-control.mjs(+ .test.mjs, lib/project.mjs assertProdProject, 실행 `node --env-file=.env --env-file=.env.local --import tsx …`).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build && cd ../customer-home && HARNESS_SKIP_FACTS=1 npm run harness
attempt: 1
open:
  - none
---

# PL-LPW — 랜딩 v2 연결 + 기본 첫 화면 문구 통일

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. 모든 .ts/.tsx 200줄 이하. **스크립트를 `--apply` 로 실행하지 마라**(미리보기·시험만). 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json·server-dist·public/fonts 는 커밋하지 마라. 커밋 `feat(coway): PL-LPW 랜딩 v2 연결·기본 첫 화면 문구 통일` + REPORT.

## 새 기본 문구 (확정 — 그대로 쓴다)
- 윗줄(eyebrow): `가전렌탈 세컨드잡`
- 큰 제목(headline): `약정 끝난 정수기,\n소개만 해도 수수료.`
- 아랫줄(statLine): `내가 소개한 고객이 렌탈 계약을 하면 그 건의 수수료를 받아요.\n제품 설명과 계약 접수는 담당자와 전용 앱이 도와드려요.`

## 할 일 (순서대로)
1. 시험 먼저(실패 확인):
   - 새 `lpw.wiring.test.tsx`: Home 렌더 시 섹션 순서가 #what → #steps → #calc → #compare → #reviews → #faq → #apply(단가·후기 있음 목) 이고 푸터 "개인정보처리방침" href "/privacy"; 단가 없음 목이면 #calc 없음 + 헤더·푸터의 "수입 계산" 링크 없음; 후기 0건이면 #reviews 없음 + "활동 후기" 링크 없음; 히어로 "1분 무료 상담 문의"·하단 바·계산기 상담 버튼·신청 섹션 "문의 남기기" 각각 누르면 시트(role=dialog "문의하기")가 열리고, 신청 섹션에서 "카카오톡" 고른 뒤 열면 시트 연락 방법이 카카오톡으로 선택돼 있다.
   - 새 `customer-home/client/src/components/admin/lpw.heroCopyCard.test.tsx`: 카드의 "비우면 기본 문구" 3줄이 위 새 기본 문구(큰 제목·아랫줄은 줄바꿈을 공백으로)와 같고, 칸 설명에 "로고 옆"·"둘째 줄은 금색"·"제목 아래" 가 보인다; placeholder 도 새 문구.
   - 새 `customer-home/scripts/ds/clear-hero-copy.test.mjs`(seed-control.test.mjs 방식): 인자 없으면 미리보기(쓰기 0회, 현재 값 3개 출력), `--apply` 만 있고 `--allow-prod` 없으면 운영 프로젝트에서 거부(쓰기 0회), `--apply --allow-prod` 면 heroEyebrow·heroHeadline·heroStatLine 세 키만 settingValue "" 로 쓰고 다른 키는 건드리지 않는다(쓰기 정확히 3회).
2. partners `heroCopy.ts`: DEFAULT_HERO_* 3개를 새 기본 문구로. 옛 문구를 단언하던 시험 7개(owns)는 **기대 문자열만 새 문구로 바꾼다**(단언 삭제·약화 금지 — REPORT 에 파일별 expect 개수 전·후).
3. `LandingHero.tsx`: defaults 를 heroCopy.ts 의 DEFAULT_HERO_* import 로(문자열 중복 제거). :121 고정 mh__lead 를 statLine 으로 교체(`white-space: pre-line` 으로 `\n` 줄바꿈, 비면 lead 줄 없음)하고 :122 별도 mh__stat 줄은 지운다. lp1.shell.test 의 관련 단언을 새 동작으로 교체.
4. `Home.tsx`: 원본 순서로 배치 — LandingHeader(hide) → main: Hero · What · Steps · Vs · LandingCalc · Compare · LandingReviews · LandingFaq · LandingApply · Fine → LandingFooter(hide) → LandingBar → InquirySheet. `const [sheet, setSheet] = useState<{open:boolean; method?:string}>({open:false})`, 모든 onInquiry 가 시트를 연다(Apply 는 method 전달). hide 판정: calc = config.commission 에 단가(perUnitKrw 또는 byCategory 값)가 하나도 없음(LandingCalc 의 null 조건과 같은 함수 — landingCalc.ts 에 있으면 import), reviews = public.content testimonial 0건. Home.test·Home.faq.test 를 새 구성에 맞게 교체(FAQ 단언은 LandingFaq 기준으로 되살린다).
5. customer-home `AdminPartnerHeroCopyCard.tsx`: DEFAULT_* 3개를 새 기본 문구로. 칸 이름 옆 위치 설명 — 윗줄 "(로고 옆 작은 글자)", 큰 제목 "(Enter 로 줄을 나누면 둘째 줄은 금색)", 아랫줄 "(제목 아래 설명 문장)". 기존 "마지막 단어는 색이 바뀝니다" 문구는 "Enter 로 줄을 나누면 둘째 줄이 금색으로 바뀝니다." 로. "비우면 기본 문구:" 표시는 줄바꿈을 공백으로. 그 외 그대로(200줄 이하).
6. `customer-home/scripts/ds/clear-hero-copy.mjs`: seed-control.mjs 와 같은 골격(assertProdProject·미리보기 기본·`--apply --allow-prod`). 미리보기는 세 키의 현재 settingValue 출력, apply 는 partnerUpsertSetting(키, "") 3회 후 다시 읽어 세 값이 빈 문자열인지 확인해 출력. 다른 컬렉션·키 쓰기 금지.
7. 단일 vitest(바뀐 시험 전부) + `node --test customer-home/scripts/ds/clear-hero-copy.test.mjs` → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, 시험 결과, `grep -rn "0원으로 시작하는\|상담만 연결해도\|코웨이 공식 세컨드잡" partners-recruiting/client/src customer-home/client/src --include=*.ts --include=*.tsx` 결과(0줄이어야 한다 — 남으면 사유), verify 끝 30줄(두 앱).

## 하지 마라 / 해도 된다
- 하지 마라: 스크립트 `--apply` 실행, 서버 스키마·저장 함수 수정, LP2·LP3 컴포넌트 내부 수정(props 로만 연결), 옛 홈 컴포넌트 파일 삭제, 시험 단언 삭제.
- 해도 된다: 위 owns 파일, 기대 문자열 교체, Home 재배치.
