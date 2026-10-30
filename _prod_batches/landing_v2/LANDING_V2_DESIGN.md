---
project: 코웨이
title: 세컨드잡 홈 랜딩 v2 교체 설계 (2026-10-30)
---

# 세컨드잡 홈 랜딩 v2 교체 설계

> 사장님 10-30: "렌탈부업_랜딩페이지_코드.zip 이걸로 세컨드잡 프론트 변경해주고 관리자랑 연결해줘" + "그대로 디자인md 수정해서 개인정보처리방침 같은 거나 이런 거 누르면 다 잘 나오게 해줘".
> 판정 기준: **보내 준 디자인 그대로** + **관리자에서 바꾸는 값이 새 화면에 그대로 나온다** + **누르는 링크·버튼이 전부 동작한다**.

원본: `_prod_batches/landing_v2/landing_v2_src.zip` (정적 index.html 1273줄 — CSS 11~669줄, 본문, 인라인 스크립트 997~1273줄 / components/hero-parallax.ts·parallax-scrolling.tsx(GSAP+Lenis) / components/site-footer.tsx + ui/doodle-crew-footer.tsx(1492줄) / assets/logo.png·hero-person.webp).

## 1. 결정 (기술 — 클로드 확정)

| # | 결정 | 이유 | 제약 |
|---|---|---|---|
| D1 | 정적 HTML 을 그대로 올리지 않고 partners-recruiting 의 `/` 홈을 React 섹션 컴포넌트로 옮긴다 | CSP `script-src 'self'` 라 인라인 스크립트가 막힌다. 정적이면 추천코드(?ref)·UTM·Meta 유입·page_view 추적·ReferralVerifier 가 끊긴다 | .ts/.tsx 200줄 래칫(line-guard) — 섹션당 1파일, 200줄 이하 |
| D2 | CSS 는 원본 `<style>` 을 `client/src/styles/landing.css` 로 옮기되 **모든 선택자를 `.lp` 아래로 한정**(`:root` 토큰 → `.lp`, `body` 규칙 → `.lp`) | 원본 클래스명(.btn .ch .bar .top .q .input .sheet)이 다른 화면·Tailwind 와 섞이면 /apply·/privacy 가 깨진다 | CSS 는 line-guard 대상 아님. 네이티브 CSS 중첩 금지(카카오 인앱 구형 웹뷰) |
| D3 | 패럴랙스는 GSAP+Lenis 대신 이미 설치된 `framer-motion` 의 useScroll/useTransform 으로 같은 4층 yPercent(70/55/40/10) | 새 의존성 0 (레인 npm install 이 정션을 끊은 전례). Lenis 부드러운 스크롤은 하단 바·시트 스크롤 잠금과 충돌 | `prefers-reduced-motion` 이면 정지 |
| D4 | 글꼴은 jsdelivr CDN 링크를 쓰지 않고 이미 자체 호스팅된 Pretendard Variable 을 쓴다 | CSP style-src/font-src 가 jsdelivr 를 막는다 | — |
| D5 | 이미지: `client/public/landing/hero-person.webp`(103KB)·`logo.png`(11KB). PNG 원본(1MB)은 넣지 않는다 | assets 게이트 파일당 200KB | `<picture>` 대신 webp `<img>` 하나 |
| D6 | 홈(`/`)에서만 기존 SiteHeader·ConsultBar 를 숨기고 랜딩 자체 헤더·하단 바(`.bar`)를 쓴다. 다른 경로는 그대로 | 두 개 겹침 방지. 하단 바는 처음부터 보인다(CB1 사장님 요구 유지) | App.tsx 조건 한 줄 |
| D7 | 랜딩 CSS 는 라이트 고정(`.lp{color-scheme:light}` + 자체 배경). 다크 토글은 홈에 없다(SiteHeader 숨김) | 원본이 라이트 단일 디자인 | QA 레인 dark 대비 측정에서 랜딩 자체 색으로 측정 |

## 2. 관리자 연결 (섹션 → 데이터)

| 랜딩 섹션 | 데이터 출처(관리자 화면) | 비었을 때 |
|---|---|---|
| 히어로 kick 문구 / h1 / 보조 문구 | `config.heroCopy` eyebrow·headline·statLine (세컨드잡 운영 → 사이트 설정 "첫 화면 문구") — `useHeroCopy` 재사용(캐시·2초 타임아웃·깜빡임 방지 유지). h1 은 `\n` 으로 줄을 나누고 둘째 줄을 `.gold` 로 | 랜딩 원문("가전렌탈 세컨드잡" / "약정 끝난 정수기,\n소개만 해도 수수료.") — useHeroCopy 에 기본값 인자 추가 |
| 수입 계산기 `#calc` | `config.commission`(관리자 단가 규칙 → 세컨드잡 단가) + `incomeSimulatorCategories` + `shared/referralPayout.computePayout`(원천징수율 config) | **원본의 하드코딩 평균 단가 표는 쓰지 않는다**. 단가 미설정이면 섹션·헤더 링크 숨김(기존 IncomeSimulator 와 같은 규칙) |
| 후기 `#reviews` | `public.content({type:"testimonial"})` (세컨드잡 운영 → 콘텐츠 "후기") name·quote·role·asOf | **원본의 예시 후기 5개(김○○ 등)는 넣지 않는다**(표시광고 위험). 0건이면 섹션·헤더·푸터 링크 숨김. 관리자 데이터에 별점이 없으므로 별점·평균 표시는 뺀다 |
| FAQ `#faq` | `public.content({type:"faq"})` → `useFaqFilter` (관리자 콘텐츠 FAQ, 비면 faqFallback 10개) | 폴백 10개(JSON-LD 와 같음) |
| 신청 `#apply` 연락 방법 | `config.applyContactMethods` (사이트 설정 "신청 화면 연락 방법") — 꺼진 방법은 DOM 에서 제거 | 셋 다 |
| 카카오 버튼 | `config.kakaoChannelUrl` | 숨김 |
| 문의하기 시트 | `public.submitConsultation` → 관리자 "세컨드잡 지원자 관리"에 쌓인다. 값 매핑: 이름·연락처·희망 시간(preferredTime, ApplyTimeOptions 4개와 같은 문구)·연락 방법(`"문자"` → `"문자 메시지"`, 꺼진 방법 제외)·동의(consentVersion=PRIVACY_CONSENT_VERSION)·idempotencyKey(시트 열 때 uuid 1개)·getAttribution()(추천코드·UTM·Meta)·허니팟 website | 요일 잠금(`applyLockedWeekdays`)이면 서버 오류 문구를 그대로 보여 준다. 성공 시 기존 신청과 같이 gaLead()(Meta Lead 포함) 후 `/apply/complete?...` 로 이동(원본 완료 모달 대신) |
| 푸터 사업자 정보 | `config.businessInfo` + `BUSINESS_INFO_DEFAULTS` (기존 SiteFooter 와 같은 규칙) | 기본값(주식회사 코웨이더좋은대리점 …) |
| 푸터 "공식 안내" 링크 | 개인정보처리방침 → `/privacy`, 이용약관 → `/terms` (같은 앱 경로 — 관리자 법적 문서 v4 예약분 그대로 보임), 공식대리점 안내 → `VITE_CUSTOMER_SITE_URL`(비면 숨김) | — |
| 페이지 추적 | 기존 홈과 같음: `public.track` page_view·cta_click·kakao_click(visitorId+attribution), `gaCtaClick` | — |

정적 그대로 두는 섹션: 하는 일(3카드)·주변에 필요한 집(카테고리)·4단계·같은 정수기 비교·다른 부업 비교표·유의사항. 원본 문구 그대로(단, "파트너스" 금지어 없음 확인됨).

## 3. 남는 것 / 사장님 확인(마지막에 모아서)
- 기존 홈에서 쓰던 관리자 "세컨드잡 프론트 → 경력 카드(partnerCareerCards)·히어로 슬라이드 이미지"는 새 디자인에 들어갈 자리가 없어 홈에서 안 보인다(데이터·관리자 화면은 그대로 둔다). 살릴 자리를 원하면 다음 배치로.
- 수입 계산기 단가: 원본은 제품별 평균 단가(25~30만 원)를 박아 두었지만 관리자 단가 설정을 따른다.

## 5. 홈 화면 문구 편집 (2026-10-31 추가 — 사장님 "가져온 프론트에 맞춰 글자만 바꿀 수 있게")

| # | 결정 | 이유 | 제약 |
|---|---|---|---|
| T1 | 디자인·구조·이미지는 고정, **글자만** 관리자에서 바꾼다. 비우면 원본 문구 | 사장님 지시. 코빌웹 "전시, 글자 변경 정도" 와 같은 원칙 | 섹션 추가·삭제·순서 변경·이미지 교체 없음 |
| T2 | 글자 목록(카탈로그) 정본 = `partners-recruiting/shared/landingTextFields.json` — 항목 `{key, section, label, default, max, multiline?, highlightClass?}`. 관리자 쪽은 같은 내용의 사본 `customer-home/shared/landingTextFields.json` + 두 파일 바이트 동일 시험 | 두 앱이 같은 키·기본값·길이 제한을 봐야 한다(한쪽만 고치면 조용히 어긋남). 앱 간 import 금지 규칙 → 사본 + 동일성 게이트 | 키 이름 변경 = 저장값 유실 → 키는 한 번 정하면 바꾸지 않는다 |
| T3 | 저장 = siteSettings 키 `landingTexts` 하나, 값은 `{키: 글자}` JSON(바꾼 칸만, 빈 칸은 저장하지 않음). 저장은 **전용 프로시저 `updateLandingTexts`(대표 이상)** — 바뀐 키만 `{키: 글자 | null}` 로 보내고 서버가 트랜잭션 안에서 최신값과 키 단위로 합친다(null = 삭제) | 기존 `updateSettings` 는 보내지 않은 칸(카카오 URL·수익 문구 등)까지 빈 값으로 덮어써서 쓸 수 없다(partnerSettings.ts:84-89 — 코덱스 검수). 두 관리자 동시 저장 시 덮어쓰기 방지 | 서버 가드가 카탈로그 밖 키·길이 초과·문자열 아닌 값 거부(입력이 z.record 라 가드가 유일한 서버 검증) |
| T4 | 세컨드잡 서버 `public.config` 가 `landingTexts` 를 카탈로그 키만 걸러(문자열·trim·max 이하) 내려 준다. 클라이언트는 `useLandingTexts()` 로 기본값 위에 덮어쓴다. localStorage 캐시(`partners_landing_texts_v1`)로 첫 화면 깜빡임 방지(useHeroCopy 와 같은 방식) | 저장값이 깨져도 홈은 기본 문구로 뜬다 | HTML 금지 — 글자는 텍스트로만 렌더. `\n` 은 줄바꿈, `**강조**` 는 그 자리 원본 강조 클래스(highlightClass)로만 감싼다. `dangerouslySetInnerHTML` 금지 |
| T5 | 첫 화면 윗줄·제목·설명은 기존 `heroEyebrow/heroHeadline/heroStatLine` 그대로(카탈로그에 넣지 않는다) | 이미 운영 중인 키, 바꾸면 저장값 이전 필요 | — |
| T6 | 관리자 "세컨드잡 홈 화면" 탭 → "홈 화면 문구": 섹션별 접힘 목록, 칸마다 라벨·현재 값·"비우면 기본 문구: …"·글자 수. 옛 히어로 슬라이드·커리어 카드 편집은 지우지 않고 맨 아래 "예전 홈 자료(지금 홈에 표시되지 않음)" 접힘 안으로 | 만든 모듈은 지우지 않는다(사장님 09-25) | 대표 이상만 저장 |
| T7 | 데이터 섹션의 내용(단가·후기·FAQ 항목·연락 방법·사업자 정보)은 카탈로그 밖 — 지금처럼 각 관리 화면. 카탈로그는 그 섹션들의 제목·안내 글자만 | 같은 값을 두 곳에서 관리하지 않는다 | — |

작업: **LT1**(세컨드잡 — 카탈로그 추출·useLandingTexts·config) → **LT2**(관리자 — 편집 화면·가드·저장·사본·동일성 시험, LP8A 합류 뒤).

## 4. 작업 분할 (병렬 레인)
- **LP1 셸**: landing.css, Home.tsx(정적 섹션 + 히어로 + 하단 바), LandingHeader, App.tsx 숨김 조건, useHeroCopy 기본값 인자, 이미지, DESIGN.md, 옛 홈 구조 시험 교체.
- **LP2 데이터**: LandingCalc·LandingReviews·LandingFaq·LandingApply·InquirySheet(+순수 함수 inquiryPayload.ts, useInquirySubmit.ts) — Home 에 붙이지 않고 단독 시험.
- **LP3 푸터**: DoodleCrewFooter 를 200줄 이하 파일로 쪼개 이식 + LandingFooter(링크·사업자 정보) — 단독 시험.
- **LPW 연결**: Home 에 LP2·LP3 붙이기, 헤더/푸터 링크 숨김 규칙, 전체 verify, QA 레인.
