# 장팀장 세컨드잡 랜딩 — 원본 디자인 명세 (DESIGN_ORIGINAL)

> 이 문서는 사장님이 외부에서 받은 랜딩 **원본 그대로의 값**이다. 우리가 이식하면서 바꾼 값이 아니라 원본 값이 기준이다.
> 값 옆의 `index.html:줄` 은 원본 `landing_v2_src.zip` 안 `index.html` 의 줄 번호다. `<style>` 은 11~669줄, 마크업은 671~996줄, 인라인 스크립트는 997~1272줄이다.
> 추측한 값은 없다. 원본에 없는 것은 "원본에 없음" 으로 적었다.

---

## 1. 출처·성격

- 원본: `A:/안티그래비티/코웨이/_prod_batches/landing_v2/landing_v2_src.zip`. 구성은 `index.html`(1273줄), `components/ui/parallax-scrolling.tsx`, `components/ui/doodle-crew-footer.tsx`(1492줄), `components/hero-parallax.ts`, `components/site-footer.tsx`, `assets/`(footer.js·hero-parallax.js 번들, hero-person.png·webp, logo.png), `package.json`.
- 한 장짜리 정적 HTML 랜딩이다(React 앱이 아니다). 푸터와 히어로 패럴랙스만 esbuild 로 번들한 JS(`assets/footer.js`, `assets/hero-parallax.js`)를 붙인다. `package.json` 의 이름은 `jangteamjang-rental-landing`, 빌드는 `build:footer`·`build:hero`.
- 문서 제목: `소개만 해도, 렌탈 부업 | 장팀장 세컨드잡 상담실` (index.html:6). 언어 `ko`(index.html:2). 뷰포트 `width=device-width, initial-scale=1, viewport-fit=cover`(index.html:5).
- **토큰의 출처 주석**: 원본 CSS 맨 위 주석이 `/* ── 토큰: DESIGN.md (NOL 관측값) ── */` 이다(index.html:12). 즉 색·반경·그림자·이징·글자 크기는 NOL(놀 유니버스) 화면에서 관측한 값을 토큰화한 것이다. 이후에도 원본 주석에 `NOL star #FDBA39`(index.html:1043 근처 JS 주석), `NOL filter-bottom-sheet`(index.html:302), `라이브 카드 240:360`(index.html:221), `버튼 (높이 48·52 → r16, 40·44 → r12)`(index.html:68) 같은 NOL 관측 근거가 남아 있다.
- 성격: 두 겹으로 쌓였다. (가) 앞쪽 11~346줄은 NOL 형 쇼핑 앱 템플릿(히어로 카드·카테고리 타일·상품 카드·계산기 패널 등) 토큰·컴포넌트이고, (나) 348줄부터는 "미니멀 에디토리얼" 덧씌움이다(index.html:348 주석: "한 가지 배경 · 좁은 가운데 칼럼 · 왼쪽 고정 제목 + 형광펜 밑줄 · 오른쪽 카드 세로 쌓기 · 작은 글자 · 넓은 여백"). 실제 마크업이 쓰는 것은 (나) 위주이고, (가)의 일부(.btn·.chip·.faq·.cmp·.sheet·.input 등)만 계속 쓰인다.
- **마크업에서 사용처를 찾지 못한 원본 선택자**(CSS 에만 있음): `.sec*`, `.hero*`, `.cats/.cat*`, `.card*`, `.grid3`, `.steps/.step*`, `.gborder*`, `.split`, `.calc/.panel/.field/.stepper/.input-unit/.result*`, `.rail/.story*`, `.reels/.reel*`, `.pass*`, `.notice`, `.badge*`, `.pill`, `.apply/.apply__intro/.checks`, `.cmp-note`, `.done*`, `.calc2*`, `.mh__logo`, `.ft/.ft__links`, `.frame`, `.sr-only`. 이 값들은 아래 표에서 "(미사용)" 으로 표시한다.
- 원본 글자 데이터에 "공식대리점 공식 안내(기준: 2026-09)", "코웨이 더좋은 공식대리점 안내 페이지 수입 시뮬레이터의 기본 수수료 단가(2026-10-30 화면 기준)" 가 박혀 있다(index.html:722, 825).

---

## 2. 색 토큰

`:root` (index.html:13~42) + 덧씌움 `:root` (index.html:349).

| 변수 | 값 | 원본 주석의 용도 / 실제 쓰임 | 줄 |
|---|---|---|---|
| `--primary-main` | `#4154FF` | "CTA·선택·포커스만". 버튼 배경, 포커스 링, 선택 칩, 하단 바 | 14 |
| `--primary-press` | `#2432AD` | "호버·눌림". 히어로 배경 그라디언트 가장자리색으로도 같은 값 `#2432AD` 사용 | 15, 553 |
| `--primary-weak` | `#F5F6FF` | 주석 없음. 연한 파랑 면(칩 선택, 후기 카드 2번째 등) | 16 |
| `--primary-weak1` | `#DFE2FF` | 주석 없음. 형광펜 밑줄(.mark), 호버 면 | 17 |
| `--primary-weak2` | `#B2BAFF` | 주석 없음. 알약(.pill)·팁 말풍선 안쪽 테두리 | 18 |
| `--accent-main` | `#E5000F` | "가격·혜택 긴박감에만". 실제로는 입력 오류 글자·오류 테두리에 쓰임(.q .err, .is-bad) | 19, 324, 332 |
| `--accent-weak` | `#FEF5F5` | 주석 없음. .badge--red 배경(미사용) | 20 |
| `--platinum` | `#008161` | "'무료' 류 안심 글자". 체크 표시(✓), 폰 목업 .ok | 21, 273, 434 |
| `--neutral-main` | `#1B1C1F` | 주석 없음. 본문 글자색, 검정 면(휴대폰 테두리, 선택 탭) | 22 |
| `--neutral-sub` | `#6E6F73` | 주석 없음. 보조 글자색 | 23 |
| `--neutral-medium` | `#8B8D92` | 주석 없음. **원본 문서의 가장 약한 글자색(캡션·주의 문구·FAQ 보조줄)**. 원본 값은 이 `#8B8D92` 이다 | 24 |
| `--neutral-weak4` | `#B6B7BB` | 주석 없음. 마크업에서 사용처 없음 | 25 |
| `--neutral-weak3` | `#DADBDF` | 주석 없음. 입력 테두리, 빈 별 색(`#DADBDF`), 점 비활성 | 26 |
| `--neutral-weak2` | `#E9EAEF` | 주석 없음. 카드 1px 테두리, 구분선 | 27 |
| `--neutral-weak1` | `#F2F3F7` | 주석 없음. 호버 면, 폰 말풍선 | 28 |
| `--neutral-weak` | `#F7F8FB` | 주석 없음. 연회색 면(카드 soft, 후기 카드, 푸터 배경 `#F7F8FB` 직접값) | 29, 294 |
| `--white` | `#FFFFFF` | 본문 배경(`body{background:var(--white) !important}`) | 30, 47 |
| `--black` | `#000000` | FAQ 칩 선택 배경 | 31, 251 |
| `--scrim` | `rgb(0 0 0 / .5)` | 시트·모달 뒤 어둠 | 32 |
| `--o-black-60` | `rgb(0 0 0 / .6)` | 반투명 검정(미사용 컴포넌트) | 33 |
| `--o-black-10` | `rgb(0 0 0 / .1)` | 맨 위로 버튼 테두리 | 34 |
| `--o-black-5` | `rgb(0 0 0 / .05)` | 시트 푸터 위 선 | 35 |
| `--star` | `#FDBA39` | 별점·히어로 금색·반짝이·티켓(미사용 .pass) 색 | 349 |
| `--warning-main` | `#CC4100` | 릴스 3번 배경(미사용), 완료 모달 경고 아이콘 글자 | 349, 459, 526 |
| `--warning-weak` | **정의 없음** | `.dm__ico.is-warn{background:var(--warning-weak)}` 에서 참조하지만 `:root` 에 선언이 없다(원본 결함). 경고 아이콘 배경은 투명이 된다 | 526 |

기타 색 직접값(변수 아님): 히어로 배경 `radial-gradient(90% 70% at 50% 100%, #2432AD 0%, #141A4D 45%, #0D0F1A 100%)`(553), 하단 페이드 `rgb(13 15 26 / .3)`(591), 헤더 버튼 링 `rgb(65 84 255 / .45)`(536, 538), 히어로 푸른 조명 `rgb(65 84 255 / .55)`(555), 인물 그림자 `rgb(65 84 255 / .45)`(578), 배지 배경 `rgb(255 255 255 / .96)`(570, 581), 이름표 테두리 `rgb(253 186 57 / .6)`(589), 비교표 우리 열 `rgb(245 246 255 / .6)`(242), 아이콘 SVG 안 선 `#1B1C1F`·파랑 `#4154FF`·왕관 `#FDBA39`(701~725).

**브랜드 테두리 그라디언트**: `--brand-border: linear-gradient(90deg, #4AB0F9 0%, #6181EA 33%, #3549FF 66%, #8249D8 100%)`(index.html:39) — `.gborder`(미사용)에서만 쓰임.

---

## 3. 반경·그림자·이징·간격 토큰

| 토큰 | 값 | 줄 |
|---|---|---|
| 반경 `--r6` | 6px (배지·후기 태그) | 38 |
| `--r12` | 12px (작은 버튼 40·44, 입력, 칩 사각형, 시트 닫기) | 38 |
| `--r16` | 16px (버튼 48·52, 카드, 표, FAQ 박스) | 38 |
| `--r20` | 20px (후기 카드) | 38 |
| `--r24` | 24px (완료 모달, 티켓) | 38 |
| `--r28` | 28px (바텀시트 상단 모서리 `var(--r28) var(--r28) 0 0`) | 38, 305 |
| `--cap` | 9999px (알약) | 38 |
| 그림자 `--shadow-2` | `0 0 8px rgb(0 0 0 / .1)` (맨 위로 버튼, 시트 푸터, 하단 바) | 36 |
| `--shadow-3` | `0 0 6px rgb(0 0 0 / .2)` (마크업 사용처 없음) | 37 |
| 1px 테두리 표현 | 실제 border 대신 `box-shadow: inset 0 0 0 1px <색>` 을 반복 사용(카드 `--neutral-weak2`, 입력 박스·표·FAQ `--neutral-weak3`) | 168, 199, 236, 253 |
| 이징 `--ease-nol` | `cubic-bezier(.33, 1, .68, 1)` | 40 |
| 프레임 `--frame` | 1320px (`.frame`, 미사용) | 41, 58 |
| 거터 `--gutter` | 모바일 16px, 1024px 이상 40px | 41, 43 |
| 본문 칼럼 `--col` | 820px (`.ed` 의 max-width) | 349, 350 |
| `.ed` 패딩 | `0 var(--gutter)`; 1024px 이상은 `0` | 350~351 |

세로 리듬: 챕터 `.ch` 패딩 56px 0(모바일) / 96px 0(1024+), 챕터 사이 1px 선 `--neutral-weak2`, 챕터 안 열 간격 20px / 48px, 카드 사이 gap 12px(`.ch__body`), 카드 내부 패딩 18px(`.mc`) (index.html:373~383).

---

## 4. 타이포그래피

**글꼴**: `<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">`(index.html:10). 스택은 `"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, "Apple SD Gothic Neo", sans-serif`(index.html:48).

**본문 기본**(body, index.html:47~49): 14px / 줄간격 21px / 자간 0 / `word-break: keep-all` / `overflow-wrap: break-word`. `html` 은 `-webkit-text-size-adjust:100%`, `scroll-behavior:smooth`, `scroll-padding-top:72px`(46).

**실제 쓰인 글자 규격**(마크업이 쓰는 컴포넌트 위주. 크기 / 줄간격 / 굵기 / 자간):

| 용도 | 크기 | 줄간격 | 굵기 | 자간 | 줄 |
|---|---|---|---|---|---|
| 히어로 제목 `.px__title h1` | `clamp(30px, 7.4vw, 60px)` | 1.2 | 900 | -.02em | 572 |
| 히어로 외곽선 큰 글자 `.px__big` | `clamp(88px, 21vw, 260px)` | .86 | 900 | -.04em | 574 |
| 히어로 위 배지 `.px__kick` | 12px | (상속) | 700 | — | 570 |
| 챕터 제목 `.ch__t` | 22px | 32px | 800 | -.01em | 377 |
| 챕터 보조 `.ch__d` | 13px | 20px | (400) | — | 379 |
| 챕터 아이콘 `.ch__ico` | 34px(이모지) | 1 | — | — | 376 |
| 카드 제목 `.mc h3` | 15px | 21px | 700 | — | 386 |
| 카드 본문 `.mc p` | 13px | 20px | (400) | — | 387 |
| 키-값 표 `.kv` | 13px | 19px | th 600, td 600 | — | 393, 396, 397 |
| `.kv td b`(₩0) | 16px | — | (b 기본) | — | 398 |
| 출처·주석 `.note` | 11px | 17px | (400) | — | 407 |
| 보조 글자 `.row3 small` | 11px | — | — | — | 392 |
| 제품 타일 글자 `.tile` | 12px | 14px | 600 | — | 403 |
| 팁 말풍선 `.tile .tip` | 10px | — | 700 | — | 405 |
| 단계 번호 `.ph__n` | 11px | — | 800 | .1em | 414 |
| 단계 제목 `.ph h3` | 17px | 23px | 800 | — | 415 |
| 단계 설명 `.ph p` | 13px | 20px | — | — | 416 |
| 줄무늬 CTA `.stripe` | 14px | 19px | 700 | — | 443 |
| `.stripe small` | 12px | — | 600 | — | 444 |
| 혜택 비교 큰 글자 `.vs .mc b.big` | 18px | 24px | 800 | — | 450 |
| `.vs ul` | 13px | 19px | 600 | — | 452 |
| 계산기 합계 `.sum strong` | 26px (≤380px 에서 24px) | 32px | 800 | — | 600, 602 |
| `.sum b` | 14px | 19px | (b 기본) | — | 598 |
| `.sum small`, `.sum__sub` | 12px | 16px | — | — | 599, 601 |
| `.apl-head` | 14px | — | 700 | — | 603 |
| `.apl-head small` | 11px | — | 500 | — | 604 |
| 가전 칩 이름 `.apl__n` | 12px | 15px | 700 | — | 613 |
| 가전 칩 단가 `.apl__i small` | 10px | 12px | — | — | 614 |
| 가전 칩 수량 뱃지 `.apl__ico b` | 11px | 20px | 800 | — | 612 |
| 가전 칩 이모지 `.apl__ico` | 24px | — | — | — | 610 |
| 줄 제목 `.line b` | 14px | 19px | — | — | 618 |
| 줄 보조 `.line small` | 12px | 16px | — | — | 619 |
| 줄 빈 상태 `.line--empty` | 13px | — | — | — | 620 |
| 수량 글자 `.qty span` | 13px | — | 800 | — | 624 |
| 비교표 `.ch .cmp` | 12px | 18px | thead th 700(12px), tbody th 600 | — | 236, 239, 241, 641 |
| FAQ 질문 `.ch .faq summary` | 14px | 21px | 600 | — | 256, 639 |
| FAQ 답 `.ch .faq .a` | 13px | 20px | — | — | 640 |
| FAQ 답 보조 `.faq .a small` | 11px | — | — | — | 262 |
| FAQ 칩 `.chip` | 14px | — | 선택 시 700 | — | 250~251 |
| 후기 인용 `.rcard q` | 16px | 25px | 700 | — | 501 |
| 후기 태그 `.rcard__tag` | 11px | — | 700 | — | 493 |
| "예시 후기" `.rcard__sample` | 10px | — | 700 | — | 494 |
| 후기 평점 숫자 `.rcard__rate` | 13px | — | 800 | — | 497 |
| 후기 작성자 `.rcard__who` | 13px | 18px | — | — | 502 |
| 후기 작성자 보조 `.rcard__who small` | 12px | — | — | — | 504 |
| 후기 평균 `.rv__avg` | 14px (숫자 22px/26px/800, small 12px/500) | — | 700 | — | 498~500 |
| 신청 레전드 `.method legend` | 14px | — | 700 | — | 275 |
| 연락 방법 칩 `.method span` | 15px (!important) | — | 600 | — | 278, 514 |
| 법적 문구 `.apply__legal` | 11px | 17px | — | — | 283 |
| 유의사항 제목 `.fine h2` | 13px | — | 700 | — | 635 |
| 유의사항 목록 `.fine ul` | 12px | 18px | — | — | 636 |
| 하단 바 보조 `.bar__sub` | 12px (1024+ 14px) | 14px | 600 | — | 651, 655 |
| 하단 바 메인 `.bar__main` | 18px (1024+ 20px) | 22px (1024+ 24px) | 800 | — | 652, 655 |
| 헤더 로고 보조 `.logo small` | 12px | — | 600 | — | 95 |
| 헤더 탭 `.tabs a` | 16px (1024+ 15px) | 19px | 활성 700 | — | 97~98, 470 |
| 모바일 탭 `.mtabs a` | 14px | — | 활성 700 | — | 106~107 |
| 버튼 `.btn` | 16px | 19px | 700 | — | 69 |
| 작은 버튼 `.btn--sm` | 14px | 17px | 700 | — | 74 |
| 시트 제목 `.sheet__hd h2` | 20px | 24px | 700 | — | 313 |
| 시트 설명 `.sheet__hd p` | 13px | 20px | — | — | 314 |
| 시트 입력 라벨 `.q > legend, span.l` | 14px | 17px | 700 | — | 322 |
| 입력 `.input` | 16px | — | — | — | 206 |
| 오류 문구 `.q .err` | 12px | 14px | — | — | 324 |
| 동의 박스 `.consent` | 13px (details 12px/18px) | 20px | — | — | 334, 336 |
| 시트 푸터 안내 `.sheet__ft small` | 11px | 13px | — | — | 320 |
| 칩(시트) `.chips span` | 14px | — | 선택 시 700 | — | 329~330 |
| 완료 모달 제목 `.dm h2` | 20px | 28px | 800 | — | 527 |
| 완료 모달 본문 `.dm p` | 14px | 21px | — | — | 528 |
| 완료 모달 요약 `.dm dl` | 13px | 20px | dd 600 | — | 529~530 |
| 완료 모달 아이콘 `.dm__ico` | 28px | — | 900 | — | 525 |
| 폰 목업 안 글자 `.ph__scr` | 9px | 12px | 제목 11px/800 | — | 422, 425 |
| 폰 목업 `.big`(₩ ●●●,●●●) | 16px | 20px | 800 | — | 435 |
| 폰 목업 칩2 | 8px | — | on 700 | — | 428~429 |
| 히어로 배지 `.kb` | 11px(≤599px 10px) | 14px | 600 | — | 581, 587 |
| `.kb b` | 20px(≤599px 16px) | 24px(≤599px 20px) | 900 | — | 582, 587 |
| 이름표 `.px__tag` | 12px (b 14px) | — | — | — | 589~590 |

원본의 NOL 템플릿 층(미사용)에는 `.hero h1` 24/32 → 1024+ 40/52, `.sec__title` 18/22 → 24/29 등이 있다(117~146, 63~65). 마크업에 안 쓰이므로 위 표에서 뺐다.

---

## 5. 레이아웃

### 5.1 섹션 순서 (마크업)

헤더 → `main#main > .ed` 안에서 아래 순서(index.html:674~925):

| 순서 | 요소 | id | 클래스 | 줄 |
|---|---|---|---|---|
| 0 | 건너뛰기 링크 `a.skip` (href `#main`) | — | `skip` | 672 |
| 1 | 헤더 | — | `hd` (안에 `.ed.hd__row`, `nav.tabs`, `.hd__cta`, `nav.mtabs`) | 674 |
| 2 | 표지·히어로(패럴랙스) | `top` | `mh px px--king` | 690 |
| 3 | 표지 아래 문구·CTA | — | `mh__after` (`mh__lead`, `mh__cta`, `mh__note`) | 718 |
| 4 | 하는 일 | `what` | `ch` | 730 |
| 5 | 제품 15가지 | (없음) | `ch` | 750 |
| 6 | 절차(폰 목업 4단계) | (없음) | `ch` | 777 |
| 7 | 혜택 비교 | (없음) | `ch` | 798 |
| 8 | 수입 계산기 | `calc` | `ch` | 814 |
| 9 | 다른 부업과 비교표 | `compare` | `ch` | 833 |
| 10 | 활동 후기(화면 끝까지) | `reviews` | `rv` | 851 |
| 11 | FAQ | `faq` | `ch` | 864 |
| 12 | 상담 신청 | `apply` | `ch` | 890 |
| 13 | 유의사항 | (없음) | `fine` | 912 |
| 14 | 푸터 마운트 | `footerRoot` | — | 939 |
| 15 | 하단 바 여백 | — | `bar-space` | 941 |
| 16 | 하단 고정 바 | `bar` | `bar` | 945 |
| 17 | 맨 위로 | `toTop` | `top` | 946 |
| 18 | 시트 어둠 / 완료 어둠 / 완료 모달 / 문의 시트 | `sheetDim`, `dmDim`, `doneModal`, `sheet` | `sheet-dim`, `dm-dim`, `dm`, `sheet` | 948~957 |

챕터 각 절의 이모지 아이콘·제목·보조문(원본 글자): 하는 일 💧 "영업 말고, 소개만 해요" / "렌탈 소개 부업이란?"; 제품 🏠 "주변에 필요한 집, 하나쯤 있죠" / "소개할 수 있는 코웨이 제품 15가지"; 절차 📲 "문의 한 번이면 담당자가 끝까지" / "문의부터 첫 입금까지 4단계"; 혜택 🔍 "같은 정수기인데 혜택은 왜 다를까" / "이게 소개가 되는 이유"; 계산기 🧮 "내 예상 수입 직접 계산해 보기" / "소개할 가전을 골라 담으면 평균 단가로 계산해요"; 비교 ⚖️ "다른 부업 모집과 무엇이 다른가요" / "시작 전 꼭 확인할 네 가지"; 후기(제목만) "먼저 시작한 분들의 활동 후기"; FAQ 💬 "자주 묻는 질문" / "공식대리점 안내 답변을 그대로 옮겼어요"; 신청 ✉️ "가볍게, 상담부터" / "신청한다고 가입·결제되지 않아요".

### 5.2 컨테이너 폭

- 본문 칼럼 `.ed`: `max-width: 820px; margin: 0 auto; padding: 0 var(--gutter)` (1024px 이상은 padding 0) (350~351).
- 챕터 `.ch`: 모바일 1열. **1024px 이상**은 `grid-template-columns: 300px minmax(0, 1fr); gap: 48px; padding: 96px 0`, 왼쪽 `.ch__side` 는 `position: sticky; top: 96px; align-self: start` (373~375).
- 헤더 줄 `.hd__row.ed`는 본문 칼럼 폭(820)에 맞춘다. 모바일 탭 `.hd .mtabs{max-width:var(--col);margin:0 auto}` (467~469).
- 히어로 `.px` 는 칼럼을 벗어나 화면 가로 끝까지: 모바일 `margin: 0 calc(var(--gutter) * -1)`, 1024+ `margin: 0 calc((100vw - var(--col)) / -2)` (547~548).
- 후기 트랙 `.rv__track` 도 칼럼을 벗어난다: `width: 100vw; margin-left: calc(50% - 50vw)` (485).

### 5.3 반응형 분기 (@media 값 전체)

| 조건 | 바뀌는 것 | 줄 |
|---|---|---|
| `(min-width: 1024px)` | 거터 16→40px | 43 |
| `(min-width: 1024px)` | 헤더 줄 높이 56→72px, `.tabs` 표시(flex), `.mtabs` 숨김, 헤더 버튼 min-height 48px·r16, 탭 글자 15px | 102, 108, 470 |
| `(min-width: 1024px)` | `.ed` 패딩 0, `.ch` 2열(300px + 1fr), `.ch` 패딩 96px, 후기 `.rv` 패딩 96px, `.mh` 패딩 88px 0 40px·h1 32/40 (미사용 `.mh h1` 만) | 351, 357, 375, 481 |
| `(min-width: 1024px)` | 히어로 높이 `calc(100svh - 72px - 68px)`·min 640, 인물 높이 70%, 배지 3개 위치 `calc(50% - 330px/330px/300px)` | 550, 579, 588 |
| `(min-width: 1024px)` | 후기 트랙 칸 폭 380px·gap 20px·패딩 `4px 40px 8px` | 489 |
| `(min-width: 1024px)` | 하단 바 min-height 68px·메인 20px/24px·보조 14px, `.bar-space` 높이 72px, `.top` bottom 92px | 655, 666 |
| `(min-width: 1024px)` | 푸터(미사용 `.ft`)·FAQ 칩 min-height 42px·padding 0 20px | 252, 287 |
| `(min-width: 600px)` | 제품 타일 3열→4열, 후기 트랙 칸 폭 `46vw` | 402, 488 |
| `(max-width: 599px)` | 히어로 가전 아이콘 위치 이동(`--hum` left 4% top 30% 등), `.px__spark--3` 숨김, `.kb` 축소(padding 8px 10px, 10px; b 16/20), 하단 바 세로 정렬(column, gap 2px) | 567, 587, 654 |
| `(max-width: 420px)` | `.ph` 2열 `132px 1fr`·gap 14px, 후기 버튼 40px | 413, 484 |
| `(max-width: 380px)` | 계산기 합계 1열, 합계 글자 24px | 602 |
| `(hover: hover) and (pointer: fine)` | 모든 호버 효과는 이 조건 안에서만 | 76, 99, 205, 290, 316, 446, 508, 609, 623, 649 |
| `(prefers-reduced-motion: reduce)` | 모션 처리 — 7장 참고 | 540, 594, 663, 668 |

(미사용 템플릿의 분기: 600px `.grid3` 3열·`.rail` 32%, 1024px `.hero` 2열 `403px` 등 — 133~146, 158~161, 166~167, 177, 198, 224~225, 245, 266~268.)

높이 계산: 히어로 `.px__layers` `height: calc(100svh - 110px - 60px); min-height: 560px; max-height: 900px` (549), 1024+ `calc(100svh - 72px - 68px); min-height: 640px` (550).

세이프에어리어: 하단 바·푸터·시트에 `env(safe-area-inset-bottom)` 사용(646~647, 318, 664, 665).

---

## 6. 컴포넌트별 명세

### 6.1 공통 버튼 `.btn` (index.html:69~80)
- `min-height: 52px; padding: 0 22px; border-radius: var(--r16); font 16/19/700; gap: 6px; white-space: nowrap; transition: background-color .15s ease, border-color .15s ease`.
- `.btn--primary`: 배경 `--primary-main`, 글자 `--white`. 호버·눌림 `--primary-press`.
- `.btn--line`: 흰 배경, 글자 `--primary-main`, `box-shadow: inset 0 0 0 1px var(--primary-main)`. 호버 `--primary-weak1`.
- `.btn--weak`: 배경 `--primary-weak`, 글자 `--primary-main`. 호버 `--primary-weak1`.
- `.btn--sm`: `min-height: 40px; padding: 0 14px; border-radius: var(--r12); 14/17`. `.btn--block`: width 100%.
- 포커스: 전역 `:focus-visible{outline: 2px solid var(--primary-main); outline-offset: 2px}` (53). 건너뛰기 링크 `.skip`: 평소 `top:-60px`, 포커스 시 `top:12px`, 배경 `--primary-main`, r12, 700 (55~56).

### 6.2 헤더 (index.html:90~108, 466~470, 534~540, 674~685)
- `.hd`: `position: sticky; top: 0; z-index: 40; background: #fff; border-bottom: 1px solid var(--neutral-weak2)`.
- 줄 `.hd__row`: flex, gap 16px, min-height 56px(1024+ 72px). 로고 `.logo` min-height 44px, 이미지 높이 22px(1024+ 24px), 옆에 작은 글자 "렌탈 소개 부업"(12/600/`--neutral-sub`; 1024+ 숨김).
- 데스크톱 탭 `.tabs`: `display:none`(모바일), 1024+ flex. 각 항목 min-height 40px, padding 0 12px(1024+ 0 10px), r12, 16px(1024+ 15px), 색 `--neutral-sub`, 활성 `.is-on` 색 `--neutral-main` 700. 호버 배경 `--neutral-weak1`. 항목: 하는 일 / 수입 계산 / 다른 부업과 비교 / 활동 후기 / 자주 묻는 질문.
- 모바일 탭 `.mtabs`: 알약 필. flex, gap 6px, 가로 스크롤(스크롤바 숨김), 항목 min-height 36px·min-width 44px·padding 0 14px, 배경 `--neutral-weak`, 14px, 색 `--neutral-sub`; 활성은 배경 `--neutral-main`·글자 흰색·700. 항목: 하는 일 / 수입 계산 / 비교 / 후기 / FAQ / 상담 신청.
- 헤더 CTA "문의하기": `.btn.btn--primary.btn--sm` (1024+ min-height 48px, r16). **애니메이션**: `::before` 퍼지는 링(`cta-ring 2.4s ease-out 1s infinite`, 0%→`0 0 0 0 rgb(65 84 255/.45)`, 70%~100%→`0 0 0 10px rgb(65 84 255/0)`), `::after` 빛 지나가기(`cta-shine 3.6s ease-in-out 1.6s infinite`, `linear-gradient(100deg, transparent 30%, rgb(255 255 255/.35) 50%, transparent 70%)`, 배경 크기 220% 100%, 위치 -120%→220%) (535~539).
- 탭 현재 구역 표시는 스크립트(8장)가 `.is-on` 을 옮긴다.

### 6.3 히어로 — "렌탈 영업왕 무대 · 패럴랙스" (index.html:542~594, 690~716)
- 구조: `section.mh.px.px--king#top` > `.px__layers[data-parallax-layers]` 안에 `data-parallax-layer` 1~4 네 층 + `.px__fade`. 바깥 `.px` 는 텍스트 가운데, padding 0.
- `.px__layers`: `position:relative; overflow:hidden; background:var(--neutral-main); color:#fff`, 높이는 5.3 참고. 각 층은 `position:absolute; inset:0; will-change:transform` (551).
- **패럴랙스 4층 yPercent** (원본 `parallax-scrolling.tsx:27~32`, `hero-parallax.ts` 같은 값): 층 1 = 70, 층 2 = 55, 층 3 = 40, 층 4 = 10. 모두 `ease: "none"`, 두 번째 층부터 `"<"`(첫 번째와 동시에 시작). ScrollTrigger: `trigger = [data-parallax-layers]`, `start: "0% 0%"`, `end: "100% 0%"`, `scrub: 0`.
- 층 1 `.px__sky` — 배경과 조명 (553~556): 배경 `radial-gradient(90% 70% at 50% 100%, #2432AD 0%, #141A4D 45%, #0D0F1A 100%)`. 안에 스포트라이트 `i.px__spot`(left 50%, top -10%, width 70%, height 110%, `translateX(-50%)`, 배경 `radial-gradient(50% 60% at 50% 40%, rgb(255 255 255/.16), transparent 70%)`, `filter: blur(4px)`), `i.px__spot.px__spot--2`(**width 120%**, top 30%, 배경 `radial-gradient(40% 40% at 50% 60%, rgb(65 84 255/.55), transparent 70%)`), `span.px__rays`(`repeating-conic-gradient(from 0deg at 50% 110%, rgb(255 255 255/.05) 0deg 4deg, transparent 4deg 14deg)`, 마스크 `radial-gradient(70% 90% at 50% 100%, #000 30%, transparent 75%)`).
- 층 2 `.px__items` — 가전 일러스트 4개와 반짝이 3개 (557~567, 695~707): 일러스트는 인라인 SVG(굵은 선 `stroke-width 2.5`, 선색 `#1B1C1F`, 면 `#fff`, 포인트 `#4154FF`), `.px__i` 불투명도 .95.
  - `.px__i--pur`(정수기): left 7%, bottom 20%, width `clamp(54px, 9vw, 110px)`, rotate(-8deg).
  - `.px__i--air`(공기청정기): right 7%, bottom 18%, width `clamp(46px, 8vw, 96px)`, rotate(6deg).
  - `.px__i--hum`(가습기): left 17%, top 38%, width `clamp(34px, 5vw, 64px)`, rotate(-12deg).
  - `.px__i--food`(음식물처리기): right 18%, top 42%, width `clamp(34px, 5vw, 62px)`, rotate(10deg).
  - 반짝이 `.px__spark`(✦, 색 `--star`, 22px, `spark 2.4s ease-in-out infinite`): `--1` left 28% top 34%; `--2` right 27% top 30% 16px 지연 .8s; `--3` left 40% top 60% 12px 지연 1.4s. `@keyframes spark`: 0%·100% `opacity .3; scale(.7) rotate(0)`, 50% `opacity 1; scale(1.15) rotate(20deg)`.
  - ≤599px: `--hum` left 4% top 30%, `--food` right 4% top 32%, `--pur` left 2% bottom 24%, `--air` right 2% bottom 24%, `spark--3` 숨김.
- 층 3 `.px__title` — 제목과 큰 글자 (569~574, 700~704): `display:grid; align-content:start; justify-items:center; padding: 6vh var(--gutter) 0; z-index:1`.
  - 배지 `.px__kick`: 알약, 배경 `rgb(255 255 255/.96)`, 글자 `--neutral-main` 12px/700, padding `6px 14px 6px 10px`, gap 10px, 안에 로고 이미지(높이 16px) + "가전렌탈 세컨드잡".
  - 제목 h1: "약정 끝난 정수기,<br><span.gold>소개만 해도</span> 수수료." — `margin:14px 0 0`, 크기·굵기는 4장, `text-shadow: 0 2px 18px rgb(0 0 0/.35)`, z-index 2. `.gold` 색 `--star`.
  - **외곽선 장식 글자 `.px__big`** (574, 마크업 `RENTAL<br>KING`, aria-hidden): `position:absolute; left:50%; top:36%; transform:translateX(-50%); z-index:0; color:transparent; -webkit-text-stroke: 1.5px rgb(255 255 255/.22); white-space:nowrap`, 크기·굵기·자간은 4장.
- 층 4 `.px__front` — 인물·배지·이름표 (576~590, 708~716): `z-index:2; pointer-events:none`.
  - 인물 `.px__person`(`<picture>` webp + png): `position:absolute; left:50%; bottom:0; translateX(-50%); height:64%`(1024+ 70%), 이미지 `filter: drop-shadow(0 -6px 30px rgb(65 84 255/.45))`, 이미지 크기 속성 739×1500, `fetchpriority="high"`, alt "정장 차림에 선글라스를 쓰고 팔짱을 낀 장팀장".
  - 배지 3개 `.kb`(핵심 조건): 흰 반투명 카드(`rgb(255 255 255/.96)`), r16, padding 10px 14px, 글자 11/14/600 `--neutral-main`, `box-shadow: 0 8px 24px rgb(0 0 0/.25)`, 큰 글자 `b` 20/24/900 색 `--primary-main`, `animation: kb-float 4s ease-in-out infinite`(`translate 0 0 ↔ 0 -8px`). 내용: `₩0` 가입비·교육비 / `NO` 출퇴근·의무 실적 / `3.3%` 사업소득 처리. 위치 — `kb--1` left `calc(50% - 210px)` bottom 34% rotate(-4deg); `kb--2` right `calc(50% - 214px)` bottom 42% rotate(3deg) 지연 1.2s; `kb--3` right `calc(50% - 190px)` bottom 16% rotate(-2deg) 지연 2.2s. 1024+: left/right `calc(50% - 330px)`, `330px`, `300px`. ≤599px: `kb--1` left 10px bottom 30%, `kb--2` right 10px bottom 40%, `kb--3` right 10px bottom 15%.
  - 이름표 `.px__tag`: `position:absolute; left:50%; bottom:22px; translateX(-50%); z-index:3`, 알약, 배경 `--neutral-main`, `box-shadow: inset 0 0 0 1px rgb(253 186 57/.6)`, 글자 흰색 12px, 안에 왕관 SVG(18×14, 면 `#FDBA39`, 선 `#1B1C1F` 1.2) + `<b>장팀장</b>`(색 `--star`, 14px) + " 렌탈 상담 팀장". 줄 연결: `white-space: nowrap`.
  - 하단 페이드 `.px__fade`: 높이 24px, `linear-gradient(transparent, rgb(13 15 26/.3))`, z-index 5.
- 표지 아래 `.mh__after`: padding `28px 0 40px`(1024+ `40px 0 64px`), 가운데. 문구 `.mh__lead`(14px/22px, `--neutral-sub`, max-width 30em, margin-top 32px), CTA 두 개(`.btn--primary` "1분 무료 상담 문의" 시트 열기, `.btn--line` "예상 수입 계산" → `#calc`), `.mh__note`(11/17, `--neutral-medium`, margin-top 12px) (368~370, 592~593).
- 원본 Lenis 보조 CSS: `html.lenis, html.lenis body{height:auto}`, `.lenis.lenis-smooth{scroll-behavior:auto !important}`, `.lenis.lenis-stopped{overflow:hidden}` (543~546).

### 6.4 챕터 `.ch` 공통 (index.html:372~380)
- `.ch`: grid 1열 gap 20px padding 56px 0; `.ch + .ch` 위 1px `--neutral-weak2`; 1024+ 2열 `300px | 1fr`, gap 48px, padding 96px 0, `.ch__side` sticky top 96px.
- `.ch__ico` 34px 이모지, margin-bottom 14px. `.ch__t` 22/32/800/-.01em. **`.mark` 형광펜 밑줄**: `background: linear-gradient(transparent 62%, var(--primary-weak1) 62%, var(--primary-weak1) 92%, transparent 92%); padding: 0 2px`. `.ch__d` 13/20 `--neutral-sub`, margin-top 10px. `.ch__body`: grid, gap 12px, align-content start.

### 6.5 카드 (index.html:382~398)
- `.mc`: r16, `box-shadow: inset 0 0 0 1px var(--neutral-weak2)`, padding 18px, 흰 배경. 변형 `.mc--soft` 배경 `--neutral-weak` 그림자 없음 / `.mc--blue` 배경 `--primary-weak`, 그림자 `inset 0 0 0 1px var(--primary-weak1)`.
- `.row3`: 세로 목록. 각 행 flex gap 14px, padding 14px 0, 위 1px `--neutral-weak2`(첫 행은 선 없음·padding-top 0). 아이콘 `i` 40×40 r12 배경 `--neutral-weak` 20px 이모지.
- `.kv` 키-값 표: width 100%, border-collapse, 13/19, 행 padding 9px 0, 위 1px 선, th 폭 34%·600·`--neutral-sub`, td 600; `td b`(₩0) 색 `--primary-main` 16px.
- `.vs`(혜택 비교): grid gap 8px. 큰 글자 18/24/800(파란 카드는 `--primary-main`). `ul` 체크 항목 13/19/600, `li::before` `"✓ "` 색 `--primary-main` 800.
- `.tiles`(제품 타일): 3열(600+ 4열) gap 8px; `.tile` 가운데 정렬 grid gap 6px padding `16px 6px 12px` r16 배경 `--neutral-weak` 12/14/600, 이모지 28px. `.tile .tip`("많이 찾는"): 위 -9px 가운데, 알약, 배경 `--primary-weak`, 안쪽 테두리 `--primary-weak2`, 글자 `--primary-main` 10px/700, min-height 20px.

### 6.6 단계 (폰 목업 4단계, index.html:409~440, 777~796)
- `ol.phones`: grid 가로 흐름 `grid-auto-columns: 100%`, gap 24px, `overflow-x:auto`, `scroll-snap-type: x mandatory`, 스크롤바 숨김.
- 항목 `.ph`: `scroll-snap-align:start; scroll-snap-stop:always`, padding-left 3px, 2열 `160px 1fr`(≤420px `132px 1fr`, gap 14px), gap 22px, 세로 가운데.
- 휴대폰 `.ph__dev`: `aspect-ratio: 9 / 19.5; border-radius: 30px; padding: 5px; background: var(--neutral-main); box-shadow: inset 0 0 0 1px rgb(255 255 255/.12)`. 옆 버튼 `::before`(left -2px, top 22%, height 9%, width 3px), `::after`(right -2px, top 26%, height 13%). 화면 `.ph__scr`: r25, 흰색, padding `30px 10px 12px`, flex column gap 6px, 9px/12px. 다이내믹 아일랜드 `::before`(top 8px, 가운데, 44×13, 알약, `--neutral-main`), 홈 인디케이터 `::after`(bottom 5px, 48×3, opacity .8).
- 화면 안 요소: `.f` 입력 모양(높이 20, r6), `.chips2`(칩 8px; `.on` 파랑), `.b` 하단 버튼(margin-top auto, 높이 22, r7, 배경 `--primary-main`), `.msg` 말풍선(max-width 88%, 배경 `--neutral-weak1`, 모서리 `9px 9px 9px 3px`), `.msg.me`(오른쪽, 배경 `--primary-main`, 모서리 `9px 9px 3px 9px`), `.row`, `.ok`(색 `--platinum`), `.big`, `.c`, `.badge2`.
- 점 `.dots`: gap 6px, 점 6×6 원 `--neutral-weak3`, 활성(`aria-current="true"`) 폭 18px·알약·`--neutral-main`, `transition: width .2s var(--ease-nol), background-color .2s`.
- 4단계 글자(원본): STEP 01 "무료 상담 문의" / STEP 02 "지점 담당자 안내" / STEP 03 "전용 앱으로 접수" / STEP 04 "다음 달 말일 입금". 아래 안내 "앱 화면은 이해를 돕기 위한 예시입니다".

### 6.7 줄무늬 CTA `.stripe` (index.html:442~446)
- flex, 양끝 정렬, gap 12px, min-height 52px, padding 0 16px, r12, 배경 `--primary-main`, 글자 흰색 14/19/700, width 100%. `small` 12px/600 opacity .85. `.stripe--soft`: 배경 `--primary-weak`, 글자 `--primary-main`. 호버: 기본 `--primary-press`, soft `--primary-weak1`. 쓰이는 곳 3군데(혜택, 계산기, 신청).

### 6.8 수입 계산기 — 가전 골라 담기 (index.html:596~624, 814~831)
- 합계 `.sum`: grid `minmax(0,1fr) auto`, gap `4px 12px`, padding `18px 20px`, r16, 배경 `--neutral-weak`. 제목 "이번 달 예상 수입" + 보조 "실수령액 기준 (3.3% 사업소득세 반영)", 금액 `strong#sumNet` 26/32/800 `--primary-main` nowrap, 아래 `.sum__sub`(위 1px 선, 12/16, "세전 N원 · 12개월 누적 N원"), `aria-live="polite"`.
- 칩 줄 `.apl`: grid 가로 흐름, `grid-auto-columns: 84px`, gap 8px, `scroll-snap-type: x proximity`, padding `10px 2px 6px`, margin `-6px -2px 0`, 스크롤바 숨김, `overscroll-behavior-x: contain`, `cursor: grab`. 윗줄 `.apl-head`: "가전 골라 담기" / "← 옆으로 밀어서 더 보기 →"(11px/500 `--neutral-medium`).
- 칩 `.apl__i`: grid 가운데, gap 4px, padding `10px 4px`, r16, 배경 흰색, `box-shadow: inset 0 0 0 1px var(--neutral-weak2)`, `transition: background-color .15s ease, box-shadow .15s ease`, 선택 불가(user-select none). 담김 `.is-on`: 배경 `--primary-weak`, 그림자 `inset 0 0 0 1px var(--primary-main)`. 호버: 기본 `--neutral-weak1`, `.is-on` `--primary-weak1`.
- 이모지 원 `.apl__ico`: 48×48 원, 배경 `--neutral-weak`(담김이면 흰색), 24px 이모지. 수량 뱃지 `b`: `position:absolute; top:-4px; right:-6px; min-width:20px; height:20px; padding:0 5px; 알약; 배경 --primary-main; 흰 글자 11px/20px/800`.
- 이름 12/15/700 nowrap, 단가 `small` 10/12 `--neutral-sub` ("평균 30만" 꼴).
- 담은 줄 `ul.lines`: r16, `inset 0 0 0 1px var(--neutral-weak2)`. `.line`: flex 양끝, gap 10px, padding `14px 16px`, 위 1px 선(첫 줄 없음), 제목 `b` 14/19, 보조 `small` 12/16 `--neutral-sub`("N대 × 평균 N원 = N원"). 빈 상태 `.line--empty`: 가운데, `--neutral-medium`, 13px, padding `22px 16px`("위에서 가전을 눌러 담아 보세요").
- 수량 `.qty`: gap 4px. 버튼 44×44 원 `inset 0 0 0 1px var(--neutral-weak3)` 18px/700, 호버 `--neutral-weak1`. 숫자 `span` min-width 34px 13px/800.
- 안내문 `.note`(원본 글자): "평균 단가는 코웨이 더좋은 공식대리점 안내 페이지 수입 시뮬레이터의 기본 수수료 단가(2026-10-30 화면 기준)입니다. 수수료는 약정기간이 길수록, 방문관리(코디)를 선택할수록 높아지며, 실제 지급액은 제품·약정·관리방식·원천징수(3.3%)·본사 정산에 따라 달라지고 보장되지 않습니다." 아래 `.stripe--soft` "내 제품별 수수료 상담받기 / 문의하기 ›".
- (미사용) `.calc2` 계산기 축소판(627~631).

### 6.9 비교표 `.cmp` (index.html:235~245, 641~642, 833~849)
- `.cmp-wrap{overflow-x:auto}`. 표: width 100%, `border-collapse:separate; border-spacing:0`, r16, overflow hidden, `inset 0 0 0 1px var(--neutral-weak3)`, 칼럼 안에서는 12px/18px. 셀 padding `12px 10px`(칼럼 밖 기본 14px 12px), 아래 1px `--neutral-weak2`(마지막 행 없음), text-align left, vertical-align top.
- `thead th`: 배경 `--neutral-weak`, 700, 12px, `--neutral-sub`. `thead th.me`: 배경 `--primary-weak`, 글자 `--primary-main`. `tbody th`: 600, 폭 26%, `--neutral-sub`. `td.me`: 700, 색 `--neutral-main`, 배경 `rgb(245 246 255 / .6)`.
- 원본 열: 확인할 것 / 렌탈 소개(우리) / 렌탈몰 창업형 / 직급·후원형. 행 4개(시작 비용, 구매·재고, 모집 수당, 하는 일). 아래 `.note`: "2026-10-30 웹 조사(모집 페이지 문구·언론 보도)에서 반복해 보인 경향이며 특정 회사를 가리키지 않습니다."

### 6.10 후기 캐러셀 `.rv` (index.html:479~508, 851~862, 1028~1071)
- `.rv`: padding 56px 0(1024+ 96px 0), 위 1px `--neutral-weak2`. 머리 `.rv__head`: flex, 양끝, gap 16px, margin-bottom 20px; 오른쪽 `.rv__ctl`(이전 ‹ / 멈춤 / 다음 › 버튼 3개, gap 8px, ≤420px gap 6px).
- 버튼 `.rv__btn`: 44×44 원(≤420px 40×40), `inset 0 0 0 1px var(--neutral-weak3)`, 18px/700, 호버 `--neutral-weak1`, `transition: background-color .15s ease`. 멈춤/재생 아이콘은 SVG 14×14, 색 `#1B1C1F`.
- 평균 `.rv__avg`: flex gap 8px, margin 12px 0 0, 14px/700 — 별 5개 + 큰 숫자(22/26/800) + "후기 N개 평균 · 예시"(12px/500 `--neutral-sub`).
- 트랙 `.rv__track`: `width:100vw; margin-left:calc(50% - 50vw)`; grid 가로, `grid-auto-columns: 82vw`(600+ `46vw`, 1024+ `380px`), gap 12px(1024+ 20px), padding `4px 16px 8px`(1024+ `4px 40px 8px`), `scroll-snap-type: x mandatory`, `scroll-padding: 0 16px`(1024+ `0 40px`), 스크롤바 숨김, `overscroll-behavior-x: contain`. 포커스 `outline: 2px solid --primary-main; outline-offset: -2px`. `role="region" aria-roledescription="carousel" tabindex="0"`.
- 카드 `.rcard`: `scroll-snap-align:start`, flex column gap 14px, min-height 220px, padding 22px, r20, 배경 `--neutral-weak`; **`:nth-child(3n+2)` 는 배경 `--primary-weak`**. 위줄 `.rcard__top`: 태그(`.rcard__tag` min-height 22 padding 0 8px r6 흰 배경 11px/700 `--neutral-sub`) + "예시 후기"(`.rcard__sample` 10px/700 `--neutral-medium`). 별점 줄 `.rcard__rate`: flex gap 6px 13px/800.
- 인용 `q`: `quotes: "“" "”"`, 16/25/700, `flex:1`. 작성자 `.rcard__who`: flex gap 10px 13/18; 아바타 `.rcard__av` 36×36 원 흰색 18px 이모지; `small` 12px `--neutral-sub`.
- **별점**: SVG 14×14, 경로 `M7 .8l1.9 4 4.3.5-3.2 3 .9 4.3L7 10.4 3.1 12.6l.9-4.3-3.2-3 4.3-.5z`. 채움색 **`#FDBA39`**, 빈 별 `#DADBDF`, 반 별은 `linearGradient` 50% 지점에서 `#FDBA39` → `#DADBDF`. `.stars` inline-flex gap 2px. 접근성 `role="img" aria-label="별점 5점 만점에 N점"`.

### 6.11 FAQ 아코디언 (index.html:247~262, 639~640, 864~888)
- 분류 칩 `.faq-chips`: flex gap 8px, 가로 스크롤, margin-bottom 14px. `.chip`: min-height 36px(1024+ 42px), padding 0 16px(1024+ 0 20px), 알약, 배경 `--neutral-weak`, 14px; 선택 `aria-pressed="true"`: 배경 `--black`, 글자 흰색, 700. 분류: 전체/비용/활동/수수료/직장인.
- `.faq`: r16, `inset 0 0 0 1px var(--neutral-weak3)`, overflow hidden. `details` 사이 1px `--neutral-weak2`.
- `summary`: `list-style:none; display:flex; gap:10px; align-items:flex-start; cursor:pointer`, 칼럼 안 padding `15px 16px` 14/21/600(칼럼 밖 기본 18px 20px 16/24). `::before` "Q"(800, `--primary-main`). `::after` 쉐브론: 8×8, 오른쪽·아래 2px 선 `--neutral-medium`, `rotate(45deg)`, margin-top 8px, `transition: transform .25s var(--ease-nol)`; 열림 `rotate(-135deg)` margin-top 12px.
- 답 `.a`: padding `0 16px 16px 38px`(칼럼 안), 13/20 `--neutral-sub`. 보조 `small` 11px `--neutral-medium`.
- 질문 8개(분류): 돈을 내야 하나요?(비용) / 무슨 일을 하나요?(활동) / 다단계 아닌가요?(활동) / 수수료는 언제, 어떻게 받나요?(수수료) / 지원 자격이 있나요?(활동) / 회사에 부업 사실이 통보되나요?(직장인) / 현재 직장의 4대보험에 영향이 있나요?(직장인) / 산재·고용보험에 가입되나요?(직장인).

### 6.12 신청 섹션 (index.html:264~283, 510~516, 890~910)
- 구성: `.stripe` "간편 문의 남기기 / 1분 ›"(시트 열기) + `.mc` 안에 `fieldset.method`(공식 신청서로 바로 가기 — 안내받을 방법, 전화/문자 라디오) + `.apply__btns`(`.btn--line.btn--block` "공식 상담 신청서 열기" `https://good.cowaygoodlife.kr/apply`, `.btn--weak.btn--block` "카카오 채널로 먼저 물어보기") + `.apply__legal` "이 링크로 공식대리점에 가입하면 추천인(이 페이지 운영자)에게 수수료가 발생할 수 있습니다."
- `.method`: 최종적으로 `grid-template-columns: repeat(2, minmax(0, 1fr)) !important`, gap 8px, margin 0 0 18px. 라벨 안 `input`은 투명으로 영역 전체를 덮음. `span`: flex 가로 가운데, gap 8px, min-height 52px, r12, `inset 0 0 0 1px var(--neutral-weak3)`, 15px/600, `transition: background-color .15s ease`. 선택: 배경 `--primary-weak`, `inset 0 0 0 1px var(--primary-main)`, 글자 `--primary-main`. 포커스: 2px 파랑 outline offset 2px. 아이콘 `i` 24×24, SVG 22×22(전화·말풍선).
- 유의사항 `.fine`: padding `40px 0 8px`, 제목 13px/700, 목록 padding-left 16px, grid gap 4px, 12/18 `--neutral-medium` (633~636). 항목 6개.

### 6.13 하단 고정 바 `.bar` (index.html:645~666, 945)
- `position:fixed; left:0; right:0; bottom:0; z-index:50`, flex 가운데, gap 12px, `min-height: calc(60px + env(safe-area-inset-bottom))`(1024+ 68px), padding `8px var(--gutter) calc(8px + env(safe-area-inset-bottom))`, 배경 `--primary-main`, 글자 흰색, `box-shadow: var(--shadow-2)`, `transition: background-color .15s ease`, 가운데 정렬. 호버·눌림 `--primary-press`. ≤599px는 세로(column, gap 2px).
- 보조 `.bar__sub` 12/14/600 opacity .85, 메인 `.bar__main` 18/22/800 + `::after` " ›". 글자(원본): "가입비 0원 · 상담 무료 · 문의만으로 가입되지 않아요" / "신청 문의하기". `.bar-space`: 높이 `calc(64px + env(safe-area-inset-bottom))`(1024+ 72px).

### 6.14 맨 위로 `.top` (index.html:297~300, 665~666, 946)
- `position:fixed; right:16px; bottom: calc(76px + env(safe-area-inset-bottom))`(최종값, 1024+ `bottom:92px; right:32px`), z-index 45, 44×44 원, 흰 배경, `box-shadow: inset 0 0 0 1px var(--o-black-10), var(--shadow-2)`, 기본 `opacity:0; pointer-events:none`, `.is-on` 에서 `opacity:1; pointer-events:auto`, `transition: opacity .2s ease`. 안에 위쪽 화살표 SVG 16×16(선 `#1B1C1F` 2px 둥근 끝).
- 이 선언은 앞의 297~300(bottom 84px/104px)을 뒤의 665~666 이 덮어쓴다.

### 6.15 문의 바텀시트 `.sheet` (index.html:302~346, 957~996)
- 어둠 `.sheet-dim`: `position:fixed; inset:0; z-index:90; 배경 --scrim; opacity 0 → .is-on 1; transition: opacity .25s ease`.
- 시트: `position:fixed; left:0; right:0; bottom:0; z-index:91; margin:0 auto; max-width:560px; max-height:92dvh; display:flex; flex-direction:column; 배경 #fff; border-radius: var(--r28) var(--r28) 0 0; transform: translateY(100%); transition: transform .32s var(--ease-nol)`. `.is-on` → `translateY(var(--drag, 0px))`. 끌 때 `.is-drag{transition:none}`.
- 손잡이 `.sheet__grab`: 높이 24px, `cursor:grab; touch-action:none`, 안의 막대 40×4 알약 `--neutral-weak3`.
- 머리 `.sheet__hd`: padding `4px 20px 12px`, 제목 20/24/700 "문의하기", 설명 13/20 `--neutral-sub`("남겨 주시면 희망 시간에 담당자가 연락드려요. 문의만으로 가입·결제되지 않아요."), 닫기 `.sheet__x` 40×40 r12, X 아이콘 SVG 16×16.
- 몸통 `.sheet__body`: `flex:1; overflow-y:auto; overscroll-behavior:contain; padding: 4px 20px 16px`.
- 푸터 `.sheet__ft`: padding `12px 20px calc(12px + env(safe-area-inset-bottom))`, 위 1px `--o-black-5`, `box-shadow: var(--shadow-2)`, 버튼 width 100%("문의 남기기"), 안내 `small` 가운데 11/13 `--neutral-medium`("희망 시간에 담당자가 연락드려요").
- 폼 항목 `.q`: margin 0 0 20px. 이름(최대 20자), 연락처(`tel`, 최대 13자, 자동 하이픈), 희망 상담 시간(라디오 칩 4개: 오전 9~12시 / 오후 12~3시 / 오후 3~5시 / 시간 조율 희망), 연락 방법(전화 기본 선택 / 문자, 아이콘 칩), 필수 동의 체크박스(`.consent`: padding 14px, r12, 배경 `--neutral-weak`, 13/20, 체크 20×20 `accent-color: --primary-main`, 안에 `details` "내용 보기").
- `.input`: width 100%, min-height 44px, padding 0 14px, r12, `border: 1px solid var(--neutral-weak3)`, 16px, 포커스 `outline: 2px solid --primary-main; outline-offset:-2px; border-color:transparent`. 오류 `.is-bad{border-color: --accent-main}`.
- 칩 `.chips`: flex wrap gap 8px. `span` min-height 36px padding 0 14px 알약 배경 `--neutral-weak` 14px. 선택: 배경 `--primary-weak`, 글자 `--primary-main` 700, `inset 0 0 0 1px var(--primary-main)`.
- `body.is-locked{overflow:hidden}` — 시트·모달이 열릴 때 스크롤 잠금.

### 6.16 완료 모달 `.dm` (index.html:518~532, 950~956)
- 어둠 `.dm-dim`: z-index 95, `--scrim`, `transition: opacity .2s ease`.
- 모달: `position:fixed; left:50%; top:50%; z-index:96; width: min(calc(100% - 32px), 400px); max-height: calc(100dvh - 48px); overflow-y:auto; padding: 28px 22px 20px; border-radius: var(--r24); 배경 #fff; 가운데 정렬; transform: translate(-50%, -46%) scale(.96); opacity:0; transition: transform .22s var(--ease-nol), opacity .22s ease`. `.is-on` → `translate(-50%, -50%) scale(1)`, opacity 1.
- 아이콘 `.dm__ico`: 60×60 원, 배경 `--primary-weak`, 글자 `--primary-main` 28px/900. 경고 `.is-warn`: 배경 `--warning-weak`(**미정의 변수**), 글자 `--warning-main`.
- 제목 20/28/800, 설명 14/21 `--neutral-sub`, 요약 `dl`(margin-top 18px, padding `14px 16px`, r12, 배경 `--neutral-weak`, 2열 `auto 1fr` gap `8px 14px`, 13/20), 버튼 영역 `.dm__btns` grid gap 8px margin-top 18px.
- `role="alertdialog" aria-modal="true"`. 세 가지 상태(sent/sms/none)별 제목·설명은 8장.

### 6.17 두들 푸터 (components/ui/doodle-crew-footer.tsx + site-footer.tsx)
- 마운트: `#footerRoot`(`margin-top:40px; min-height:640px; background:#F7F8FB`, index.html:294), `.dcf-cta:not(:has(.dcf-word)){padding:8px 0 4px}`(293). `noscript` 대체 문구 `.ft-fallback`(295, 940).
- 컴포넌트 설명(원본 주석): 스케치북 마지막 장처럼 그린 푸터. 브랜드명을 거대한 드라이브러시 글자로 찍고, 손으로 그린 캐릭터들이 글자 위에 산다. 스크롤로 들어오면 "스토리보드"가 재생된다(바닥선이 그려지고 → 글자가 하나씩 찍히고 → 캐릭터 등장 → 낙서 낙하 → 문구·버튼). 이후에는 눈이 포인터를 따라가고 깜빡이며, 글자는 호버에 흔들리고, 캐릭터 클릭 시 점프하며 대사를 말하고, 낙서는 포인터에서 흩어지고 잡으면 터진다. 의존성은 React 하나, 그림은 전부 인라인 SVG, 잉크 질감은 SVG 필터.
- 소스 타입: `CrewKind = "yeti" | "kid" | "bird" | "cat" | "ghost" | "mushroom" | "purifier" | "aircleaner" | "humidifier" | "foodwaste" | "drop"`(11종, 아트 정의는 `ART` 객체 317~571줄에 yeti·kid·bird·cat·ghost·mushroom·purifier·aircleaner·humidifier·foodwaste·drop 각각). `DoodleKind = "flame" | "sandwich" | "star" | "heart" | "bolt" | "sparkle" | "spiral" | "plane" | "drop" | "bubble"`(10종). `Seat = "front" | "top" | "behind"`(앞에 서기 / 글자 위에 앉기 / 뒤에서 엿보기).
- **PRESETS** (doodle-crew-footer.tsx:266~272):

| 프리셋 | background | ink | accent |
|---|---|---|---|
| auto | `var(--color-background, #ffffff)` | `var(--color-foreground, #0d0d0d)` | `#ff6b2c` |
| paper | `#ffffff` | `#0d0d0d` | `#ff6b2c` |
| night | `#0e0e10` | `#f4f1ea` | `#ff8a3d` |
| riso | `#f4f2ff` | `#2433c9` | `#ff4f8b` |
| sunny | `#ffd94a` | `#141414` | `#e8402a` |

- **ACCENT** (doodle-crew-footer.tsx:297): `flame #ff7a1a`, `flameCore #ffd23f`, `gold #ffd23f`, `heart #ff5c7a`, `bread #f2c48d`, `crumb #fff1d6`, `leaf #5fb247`, `beak #ff9f1c`, `cap #ff4d4d`.
- 기본 크기·글꼴 상수: `FONT_SIZE = 200`; `DEFAULT_FONT = "Arial Black", "Inter Display", Inter, "Helvetica Neue", Helvetica, Arial, sans-serif`; `DEFAULT_SERIF = "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`; 기본 `tracking -0.02`, `height "760px"`, `doodleCount 12`, `preset "auto"`.
- **이 랜딩이 넘긴 값** (site-footer.tsx): `wordmark="장팀장렌탈"`, `preset="paper"`, `palette={{ background:"#F7F8FB", ink:"#1B1C1F", accent:"#4154FF" }}`, `fontFamily`·`serifFamily` = Pretendard 스택, `tracking={-0.03}`, `backToTop={false}`, `height="640px"`, `doodles=["drop","bubble","sparkle","drop","star","bubble","drop","heart"]`, `doodleCount={10}`, `logoSrc="assets/logo.png"`, `tagline=""`, `actions=[]`, `legal=[]`, `socials=[]`, `copyright="© 2026 {상호|장팀장렌탈}. 수수료·수입은 개인마다 다르며 보장되지 않습니다."`, `blurb="코웨이 더좋은 공식대리점 활동자가 운영하는 안내 페이지이며, 코웨이 본사가 운영하는 페이지가 아닙니다."`.
- **캐릭터(CREW) 5명** (site-footer.tsx): 
  1. `purifier`(정수기) letter 0, seat front, offset -0.36 — "약정 끝났으면 혜택부터 확인!"
  2. `humidifier`(가습기) letter 1, seat top, offset 0 — "촉촉하게 소개만 해 주세요~"
  3. `aircleaner`(공기청정기) letter 2, seat behind, offset 0 — "가입비 0원, 공기처럼 가볍게."
  4. `foodwaste`(음식물처리기) letter 3, seat top, offset 0.05 — "모집 수당? 그런 건 없어요."
  5. `drop`(물방울) letter 4, seat front, offset 0.42 — "상담 신청은 무료예요!"
- 푸터 열 3개: "둘러보기"(하는 일 #what / 수입 계산 #calc / 활동 후기 #reviews / 자주 묻는 질문 #faq), "공식 안내"(공식대리점 안내 `https://good.cowaygoodlife.kr/`, 개인정보처리방침 `.../privacy`, 이용약관 `.../terms`), "사업자 정보"(`window.SITE_BUSINESS` 의 채워진 항목만; 비면 "사업자 정보 미기입 — index.html 의 SITE_BUSINESS 에 입력"). 사업자 항목 순서·라벨: 상호/대표(대표자)/사업자등록번호/통신판매업 신고/주소/전화/이메일/개인정보 보호책임자. `window.SITE_BUSINESS` 는 모두 빈 문자열(index.html:928~937).
- 푸터 CSS 핵심 값(doodle-crew-footer.tsx:1366~): `--dcf-bg/--dcf-ink/--dcf-accent` 는 팔레트에서, `--dcf-soft: color-mix(in oklab, ink 62%, bg)`, `--dcf-line: color-mix(in oklab, ink 14%, bg)`, `--dcf-pad: clamp(16px, 4vw, 56px)`. 상단 띠 그리드 `minmax(0,1.1fr) minmax(0,2fr)`, 최대 폭 1360px, 열 4개. 낙서 그림자 `drop-shadow(2px 2px 0 color-mix(in oklab, ink 18%, transparent))`. 말풍선 `border: 2px solid ink; border-radius:16px; box-shadow: 3px 3px 0 ink; 13px/700`. 버튼 `height:46px; border:2px solid ink; box-shadow: 0 3px 0 ink`. 하단 띠 `border-top: 1.5px dashed var(--dcf-line)`. 링크 호버 시 물결 밑줄(`stroke accent 2.2px`)이 `stroke-dashoffset 1→0 .35s cubic-bezier(.4,0,.2,1)`로 그려진다. 반응형 `@media (max-width:860px)` 1열·링크 열 2열, `(max-width:480px)` 버튼 축소.
- 스토리보드 타이밍(`timeline`, doodle-crew-footer.tsx:166~182): 바닥선 60ms, 글자 i번째 `160 + i*80`ms, 캐릭터 시작 = 마지막 글자 + 420ms, 캐릭터 j번째 `+ j*130`ms, 낙서 시작 `crewStart + (C-1)*130*0.5`, 문구 `crewStart + 260`ms, 단어 k번째 `+ k*45`ms, 버튼 `단어 끝 + 120`ms, 버튼 k번째 `+ k*110`ms.
- 푸터 키프레임 이름·길이: `dcf-stamp .62s`, `dcf-draw 1.1s`, `dcf-fade .6s`, `dcf-rise-up .75s`, `dcf-plop .8s`, `dcf-peek .9s`, `dcf-word .6s`, `dcf-popin .55s`, `dcf-fadeup .7s`, `dcf-jiggle .6s`, `dcf-hop .62s`, `dcf-bob 3.2s`, `dcf-swing 4s`, `dcf-peck 5.5s`, `dcf-tail 2.8s`, `dcf-bubble .32s`.

---

## 7. 모션

| 항목 | 값 | 줄 |
|---|---|---|
| 기본 색 전환 | `.15s ease` (버튼, 탭 호버, 칩, 수량 버튼, 닫기 버튼, 후기 버튼, 줄무늬 CTA, 하단 바, 가전 칩 배경 `.15s ease` + 그림자 `.15s ease`) | 69, 97, 204, 315, 443, 506, 607, 622, 647 |
| 전환 이징 `--ease-nol` | `cubic-bezier(.33, 1, .68, 1)` — FAQ 쉐브론 `.25s`, 시트 슬라이드 `.32s`, 모달 `.22s`, 점 `.2s`, 하단 바 등장 `.6s` | 259, 304, 520, 439, 657 |
| 시트 어둠 | `opacity .25s ease` | 303 |
| 모달 어둠 | `opacity .2s ease`, 모달 `opacity .22s ease` | 519, 520 |
| 맨 위로 | `opacity .2s ease` | 297 |
| 헤더 CTA 링 | `cta-ring 2.4s ease-out 1s infinite` | 536 |
| 헤더 CTA 빛 | `cta-shine 3.6s ease-in-out 1.6s infinite` | 537 |
| 하단 바 등장 | `bar-in .6s var(--ease-nol) .3s both` (`translateY(100%)` → none) | 657, 660 |
| 하단 바 빛 | `bar-shine 3.6s ease-in-out 1.2s infinite`, 폭 30%·`skewX(-20deg)`·`left: -40% → 130%` (45%~100%) | 658, 661 |
| 하단 바 화살표 | `bar-nudge 1.2s ease-in-out infinite` (`translateX 0 ↔ 4px`) | 659, 662 |
| 히어로 반짝이 | `spark 2.4s ease-in-out infinite` | 564, 566 |
| 히어로 배지 | `kb-float 4s ease-in-out infinite` (`translate 0 ↔ 0 -8px`) | 581, 586 |
| 히어로 패럴랙스 | 스크롤 연동(`scrub: 0`), `ease: "none"`, 층별 yPercent 70/55/40/10 | parallax-scrolling.tsx:18~43 |
| 부드러운 스크롤 | Lenis 기본값(`new Lenis()`), `gsap.ticker.lagSmoothing(0)` | parallax-scrolling.tsx:46~49, hero-parallax.ts |
| **후기 자동 넘김** | **3.5초(3500ms)마다** 한 칸 | 1059 |
| 단계 폰 자동 넘김 | 3초(3000ms)마다 한 칸 | 1132 |
| 시트 포커스 이동 | 열린 뒤 320ms | 1156 |
| 시트 닫힘 후 숨김 | 320ms 뒤 `hidden` | 1163 |
| 완료 모달 닫힘 후 숨김 | 220ms | 1212 |
| 완료 모달 열림 지연 | 시트 닫고 340ms 뒤 | 1232 |
| 스크롤 | `html{scroll-behavior:smooth; scroll-padding-top:72px}` | 46 |

**reduced-motion 처리**:
- CSS: `@media (prefers-reduced-motion: reduce){ *,*::before,*::after{ transition:none !important; scroll-behavior:auto !important } }` (668). 헤더 버튼 링·빛 `animation:none`(540). 히어로 반짝이·`.kb` `animation:none`(594). 하단 바와 빛·화살표 `animation:none !important`, `.bar::before{display:none}`(663).
- JS: 후기 캐러셀은 reduce 이면 처음부터 일시정지 상태(`paused = reduce`), 이동은 `behavior: "auto"`. 단계 폰은 reduce 이면 자동 넘김을 아예 하지 않고(`tick`에서 return) 이동도 `auto`. 히어로 패럴랙스는 reduce 이면 GSAP·Lenis 를 아예 만들지 않는다(`hero-parallax.ts: if (triggerElement && !reduce)`).
- 푸터: `@media (prefers-reduced-motion:reduce)` 에서 `.dcf *` 의 animation·transition 제거, 감춰진 요소를 `opacity:1`, `.dcf-draw` `stroke-dashoffset:0`, `.dcf-dust` 숨김.

---

## 8. 원본에 있던 동작 (인라인 스크립트가 하던 일, index.html:997~1272)

### 8.1 운영 설정 `CONFIG` (원본 예시값 — 빈 값은 운영 때 채우는 칸)
```
applyUrl:        "https://good.cowaygoodlife.kr/apply"
refCode:         ""   // 공식대리점에서 받은 추천 코드 (?ref=)
kakaoUrl:        ""   // 비면 카카오 버튼 숨김
inquiryEndpoint: ""   // 문의 접수 JSON POST 주소
smsNumber:       ""   // 문자 앱 열기용
utm: { utm_source: "landing", utm_medium: "owned", utm_campaign: "rental_secondjob" }
```
- 접수 우선순위(주석): ① `inquiryEndpoint`(JSON POST) → ② `smsNumber`(문자 앱에 내용 채워 열기) → ③ 둘 다 없으면 공식 신청서 안내.

### 8.2 상담 신청 링크 `applyHref()`
- `applyUrl` 에 `ref`(있으면), `utm_*` 3개, URL 의 `utm_content`(릴스 편: coffee|neighbor|coway 를 그대로 전달), `utm_term`(선택한 연락 방법 `phone`|`sms`) 을 붙인다. 라디오 `name=method` 가 바뀌면 `#applyGo` 링크를 다시 계산. `kakaoUrl` 이 비면 `#kakaoGo` 숨김.

### 8.3 후기 캐러셀 — 원본 예시값 REVIEWS (모두 `sample: true`)
| 태그 | 아바타 | 별점 | 이름 | 메타 | 본문 |
|---|---|---|---|---|---|
| 직장인 | 👔 | 5 | 김○○ | 40대 · 회사원 | 점심시간에 동료 정수기 약정 얘기 듣고 담당자 연결만 해 줬어요. 설명은 담당자님이 다 해 주셨고요. |
| 주부 | 🏠 | 4.5 | 이○○ | 50대 · 주부 | 아파트 이웃들이 정수기 바꿀 때 혜택 비교해 보라고 알려 준 게 시작이었어요. 영업한다는 느낌은 없었어요. |
| N잡 | 📱 | 5 | 박○○ | 30대 · 프리랜서 | 출퇴근이 없어서 본업 사이사이 스마트폰으로만 해요. 접수는 앱으로 바로 돼서 편했어요. |
| 은퇴 후 | ☕ | 4.5 | 최○○ | 60대 · 은퇴 | 가입비가 없다는 게 제일 컸어요. 처음엔 다단계인가 했는데 모집 수당이 없다는 설명 듣고 시작했어요. |
| 직장인 | 💧 | 5 | 정○○ | 30대 · 회사원 | 회사에 알려지는지 제일 걱정했는데, 상담에서 세금 처리부터 먼저 설명해 줘서 안심됐어요. |

- 하나라도 `sample` 이면 안내 "아래는 이해를 돕기 위한 예시 후기입니다. 실제 활동 후기가 모이면 바꿔 드려요." 를 쓰고 카드에 "예시 후기" 표시, 평균에 "· 예시" 를 붙인다. 모두 실제면 "공식대리점 활동자들이 직접 남긴 후기예요."
- 평균 = 별점 평균을 소수 첫째 자리까지 반올림, 평균 별은 0.5 단위로 반올림해 그린다.
- 자동 넘김: 3.5초마다 한 칸(`step()` = 두 번째 카드 offsetLeft − 첫 카드). **멈추는 조건**: `paused`(멈춤 버튼 또는 reduce), `hold`(포인터·터치·포커스가 트랙에 올라와 있음), 탭이 숨겨짐(`document.hidden`), 화면에 안 보임(IntersectionObserver `inView`). 끝에 닿으면 처음으로 되돌아간다(`atEnd`: `scrollLeft + clientWidth >= scrollWidth - 4`). 이전/다음 버튼과 ←/→ 키로 수동 이동(수동 이동 후 타이머 재시작). 멈춤 버튼은 ▶/⏸ 아이콘과 `aria-label`("자동 넘김 멈추기"/"자동 넘김 다시 켜기")을 바꾼다.

### 8.4 수입 계산기 — 원본 예시값 단가표 `PRODUCTS` (id, 이름, 이모지, 평균 단가 원)
| id | 이름 | 이모지 | 평균 단가 |
|---|---|---|---|
| water | 정수기 | 💧 | 300,000 |
| air | 공기청정기 | 🌬️ | 270,000 |
| bidet | 비데 | 🚽 | 280,000 |
| soft | 연수기 | 🚿 | 290,000 |
| mattress | 매트리스 | ☁️ | 300,000 |
| cloth | 의류청정기 | 👔 | 280,000 |
| range | 전기레인지 | 🍳 | 260,000 |
| chair | 안마의자 | 💺 | 250,000 |
| humid | 가습기 | 💨 | 270,000 |
| dehumid | 제습기 | 🌧️ | 270,000 |
| ac | 에어컨 | ❄️ | 300,000 |
| food | 음식물처리기 | 🗑️ | 290,000 |
| onebody | 원바디 | 💆 | 280,000 |
| bed | 안마베드 | 🛌 | 290,000 |
| frame | 침대프레임 | 🪵 | 300,000 |

- 초기 수량: `qty = { water: 1 }`(정수기 1대가 미리 담겨 있다). 칩을 누르면 1대씩 추가, 줄의 −/＋ 로 증감. 수량은 0~99(`Math.max(0, Math.min(99, …))`), 0 이 되면 목록에서 제거.
- 계산: `세전 = Σ(수량 × 평균 단가)`, `실수령 = round(세전 × (1 − 0.033))`, `12개월 누적 = 실수령 × 12`. 숫자는 `toLocaleString("ko-KR")`. 칩 단가 표기는 `man()` — 만 단위로 떨어지면 "30만", 아니면 "27만" 처럼 소수 없이 "만".
- 칩 줄은 마우스로 좌우 드래그 스크롤(4px 넘게 움직이면 클릭 취소), 터치는 기본 스크롤. 담은 뒤 해당 칩에 포커스를 되돌린다(`preventScroll`).

### 8.5 FAQ 분류 칩
- 칩을 누르면 `aria-pressed` 를 그 칩만 true 로 하고, `details` 중 `data-cat` 이 다르면 `hidden`(전체면 모두 표시).

### 8.6 맨 위로 버튼
- 표지(`.mh`) 가 화면에서 벗어나면 `.top.is-on`(IntersectionObserver). 하단 바는 항상 보임.

### 8.7 단계 폰 목업 자동 넘김 (3초)
- 점 버튼 4개 생성(`aria-label` "N단계 보기", 첫 점 `aria-current="true"`). 3초마다 다음 단계로 스크롤(`show((cur+1) % n)`), 멈춤 조건: 포인터·터치·포커스(`hold`), 화면에 50% 미만 보임(IntersectionObserver `threshold .5`), 탭 숨김, reduce. 스크롤하면 가장 가까운 항목으로 `cur` 과 점을 갱신. 점을 누르면 그 단계로 이동 후 타이머 재시작.

### 8.8 탭 현재 구역 표시
- 대상 id: `what`, `calc`, `compare`, `reviews`, `faq`, `apply`. IntersectionObserver `rootMargin: "-40% 0px -55% 0px"`. 보이는 구역의 링크에만 `.is-on`.

### 8.9 문의 바텀시트
- `[data-sheet]` 요소 클릭 → 시트 열기(`preventDefault`). 열 때: 포커스 위치 기억, `hidden` 해제, `body.is-locked`, 다음 프레임에 `.is-on`, 320ms 뒤 이름 입력에 포커스. 닫을 때: `.is-on` 제거, `--drag` 제거, 잠금 해제, 320ms 뒤 `hidden`, 이전 포커스 복원. `window.openInquiry` 는 푸터 버튼이 시트를 열 때 쓰는 연결점.
- 닫기: `[data-close]`(X), 어둠 클릭, Esc. 포커스 트랩: Tab/Shift+Tab 이 시트 안에서만 돈다.
- 손잡이 끌기: 아래로 100px 넘게 끌면 닫힘, 아니면 원위치. 끄는 동안 `.is-drag`(전환 끔)와 `--drag` 로 따라 내려간다.
- 연락처 자동 하이픈: 숫자만 11자리까지, 4자 미만 그대로 / 8자 미만 `000-0000` / 그 외 `000-0000-0000` 꼴(`앞3-가운데-뒤4`).
- 검증 `check()`: 이름 2자 이상("이름을 두 글자 이상 입력해 주세요."), 연락처 `^01[016789]\d{7,8}$`("연락 가능한 휴대전화 번호를 확인해 주세요."), 시간 선택("상담 희망 시간을 선택해 주세요."), 동의("개인정보 수집·이용에 동의해야 문의를 남길 수 있어요."). 첫 오류 항목에 포커스.
- 동의 문구(원본): "[필수] 개인정보 수집·이용 동의 — 수집 항목: 이름, 연락처, 희망 상담 시간, 연락 방법 · 목적: 렌탈 소개 부업 상담 연락 · 보유 기간: 상담 종료 후 지체 없이 파기 · 동의하지 않을 수 있으나, 이 경우 문의를 남길 수 없습니다."
- 제출 흐름: `window.gtag?.("event","inquiry_submit",{method})`, `window.fbq?.("track","Lead")` 호출 후 — `inquiryEndpoint` 있으면 JSON POST(`{...v, phone, page, utm, at(ISO)}`), 성공이면 "sent"; 실패면 힌트 "보내지 못했어요. 잠시 후 다시 눌러 주세요."; 버튼은 "보내는 중…"/"문의 남기기". 엔드포인트 없고 `smsNumber` 있으면 `sms:` 링크(iOS 는 `&body=`, 그 외 `?body=`)로 문자 앱을 열고 "sms". 둘 다 없으면 "none".

### 8.10 완료 모달 문구 (원본 예시값)
| 상태 | 제목 | 설명 | 아이콘 |
|---|---|---|---|
| sent | 신청을 완료했습니다 | `{희망시간}에 {연락방법}(으)로 담당자가 연락드릴게요. 신청만으로 가입·결제되지 않아요.` | ✓ |
| sms | 문자 보내기를 눌러 주세요 | 내용을 채워 문자 앱을 열었어요. 문자 앱에서 보내기를 눌러야 신청이 완료돼요. | ✓ |
| none | 공식 신청서에서 마무리해 주세요 | 아직 이 페이지의 접수 창구가 연결되지 않아 신청이 전송되지 않았어요. 같은 내용으로 공식 상담 신청서를 작성해 주세요. | ! (경고 클래스) |
- 요약(`dl`): 이름/연락처/희망 시간/연락 방법(HTML 이스케이프). 버튼: sent 가 아니면 "공식 상담 신청서 열기"(`apply_official`) + "확인"(sent 는 `btn--primary`, 아니면 `btn--line`). sent 면 폼 리셋. 시트를 닫고 340ms 뒤 모달 열림, 닫기: 확인·어둠·Esc, 포커스 트랩.
- 문자 본문: `[렌탈 부업 문의] {이름} / {연락처} / {시간} / {방법}`.

### 8.11 전환 추적 훅
- `[data-ev]` 클릭 시 `window.gtag?.("event", ev, {method})`, `window.fbq?.("trackCustom", ev)`, `ev === "apply_official"` 이면 `fbq("track","Lead")`. 이벤트 이름: `cta_header`, `cta_hero`, `cta_hero_calc`, `cta_vs`, `cta_calc`, `cta_apply_sheet`, `apply_official`, `apply_kakao`, `cta_bar`.

### 8.12 히어로 스크립트(`hero-parallax.ts`)
- reduce 가 아니면: GSAP ScrollTrigger 타임라인(층 1~4, 70/55/40/10) + Lenis. `body.is-locked` 클래스가 붙으면 `lenis.stop()`, 떼면 `lenis.start()`. 페이지 안 링크(`a[href^="#"]`, `data-sheet` 제외) 클릭은 `lenis.scrollTo(target, { offset: -(헤더 높이 + 8) })` 로 이동.
- 버전(package.json): gsap 3.12.5, @studio-freight/lenis 1.0.42, react 18.3.1, esbuild 0.24.2.

---

## 9. 이식 시 바뀐 점 (참고)

원본 대비 이식본에서 바뀐 것은 아래뿐이다(사장님 전달 사실 그대로).

1. 보조 글자색 `--neutral-medium` `#8B8D92` → `#6E6F73` (흰 바탕 대비 3.32 → 4.5 이상, QA 대비 점검 결과).
2. GSAP + Lenis → framer-motion (같은 4층 값, Lenis 부드러운 스크롤 없음).
3. 외곽선 장식 글자 "RENTAL KING" 을 `::before` 로 (모양 동일).
4. `.px__spot--2` width 120% → 100% (화면 밖 잘림).
5. 글꼴 CDN → 자체 호스팅 Pretendard.
6. 예시 후기·별점·하드코딩 단가표 대신 관리자 데이터.
7. 완료 모달 대신 `/apply/complete` 이동.
8. 모든 선택자를 `.lp` 범위로 한정.
