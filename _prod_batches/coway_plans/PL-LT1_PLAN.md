---
intent: PL-LT1 — 사장님 10-31 "가져온 프론트에 맞춰 글자만 바꿀 수 있게 해 놓자". 세컨드잡 홈(랜딩 v2)의 고정 글자를 카탈로그(키·라벨·기본값·길이)로 뽑고, 관리자 저장값(siteSettings `landingTexts`)이 있으면 그 글자로, 없으면 원본 문구로 보이게 한다. 관리자 편집 화면은 PL-LT2. 설계 _prod_batches/landing_v2/LANDING_V2_DESIGN.md 5절(T1~T7).
risk: medium
owns:
  - partners-recruiting/shared/landingTextFields.json
  - partners-recruiting/shared/landingTexts.ts
  - partners-recruiting/shared/landingTexts.test.ts
  - partners-recruiting/server/routers.ts
  - partners-recruiting/server/lt1.configLandingTexts.test.ts
  - partners-recruiting/client/src/components/landing/useLandingTexts.ts
  - partners-recruiting/client/src/components/landing/LandingText.tsx
  - partners-recruiting/client/src/components/landing/lt1.landingTexts.test.tsx
  - partners-recruiting/client/src/components/landing/LandingHero.tsx
  - partners-recruiting/client/src/components/landing/LandingWhat.tsx
  - partners-recruiting/client/src/components/landing/LandingSteps.tsx
  - partners-recruiting/client/src/components/landing/LandingVs.tsx
  - partners-recruiting/client/src/components/landing/LandingCompare.tsx
  - partners-recruiting/client/src/components/landing/LandingFine.tsx
  - partners-recruiting/client/src/components/landing/LandingBar.tsx
  - partners-recruiting/client/src/components/landing/LandingCalc.tsx
  - partners-recruiting/client/src/components/landing/LandingReviews.tsx
  - partners-recruiting/client/src/components/landing/LandingFaq.tsx
  - partners-recruiting/client/src/components/landing/LandingApply.tsx
  - partners-recruiting/client/src/components/landing/InquirySheet.tsx
  - _prod_batches/REPORT_PL-LT1.md
owns_source: 클로드 확인(main 3c25c50). 랜딩 컴포넌트 줄 수 Hero 139·What 103·Steps 95·Vs 50·Compare 59·Fine 17·Bar 89·Calc 134·Reviews 108·Faq 42·Apply 116·InquirySheet 183(PL-LP8B 잠금 안내·신청 시작 기록 합류본 — 이 계약에서는 InquirySheet 의 **고정 제목·안내 글자 자리만** 바꾸고 로직 줄은 건드리지 마라. 200줄 넘으면 글자 교체를 줄이는 쪽으로). 설정 전달 server/routers.ts public.config(:34-35 Promise.all 의 getSetting 목록, :44 applyLockedWeekdays·applyContactMethods 읽기, 반환 객체에 키 추가). 첫 화면 윗줄·제목·설명은 기존 heroEyebrow/heroHeadline/heroStatLine(useHeroCopy) — 카탈로그에 넣지 않는다. 캐시 방식 본보기 client/src/components/useHeroCopy.ts(localStorage + config 도착 시 갱신). 랜딩 글자를 단언하는 기존 시험: lp1.shell·lpw.wiring·lp2.calc·lp2.content·lp2.inquiry·lp3.footer·lp4.contrast(기본값이 원본과 같으면 그대로 통과해야 한다).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-LT1 — 랜딩 글자 카탈로그·관리자 저장값 반영

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로(커밋 전 diff 에 "??" 없는지). 모든 .ts/.tsx 200줄 이하. 빌드가 다시 만든 productImageManifest.json·server-dist·public/fonts·.env.example 은 커밋하지 마라. 커밋 `feat(coway): PL-LT1 랜딩 글자 카탈로그·관리자 저장값 반영` + REPORT.

## 규칙 (확정)
- 카탈로그 `shared/landingTextFields.json`: 배열 `[{ "key": "what.title", "section": "하는 일", "label": "섹션 제목", "default": "<원본 문구 그대로>", "max": 80, "multiline": true, "highlightClass": "mark" }]`. 키는 `섹션.이름` 영문 소문자·점·숫자만(예 `steps.1.title`). section 은 한국어 섹션 이름(관리자 화면 묶음 제목). max 는 기본값 길이의 2배를 10 단위로 올림(최소 20, 최대 200).
- 넣는 글자: 위 owns 의 랜딩 컴포넌트에 **원본에서 그대로 옮겨 적힌 고정 글자 전부**(섹션 제목·부제·카드 제목·설명·배지 글자·버튼 글자·안내 문장·표의 셀 글자). 넣지 않는 것: 첫 화면 윗줄·제목·설명(heroCopy), 관리자 데이터에서 오는 값(단가·후기·FAQ 항목·연락 방법 이름·사업자 정보), 숫자 계산 결과, 접근성 전용 aria 글자, 장식 글자(RENTAL KING).
- 원본에 `<br>` 이 있던 자리는 기본값에 `\n`, 강조 `<span class="X">…</span>` 은 `**…**` + highlightClass "X"(한 칸에 강조 클래스는 하나).
- `shared/landingTexts.ts`: `LANDING_TEXT_FIELDS`(JSON import — 서버 ESM 이면 `with { type: "json" }`), `LANDING_TEXT_DEFAULTS`, `sanitizeLandingTexts(raw: unknown): Record<string,string>`(JSON 문자열 또는 객체 → 카탈로그 키만, 문자열만, trim, 빈 문자열 제외, max 초과는 버림 — 자르지 말고 그 키를 무시).
- 렌더 `LandingText({ k, as? })`: 값 = 저장값 ?? 기본값. `\n` → `<br/>`, `**x**` → `<span className={highlightClass}>x</span>`. 그 외 문자는 텍스트 노드로만(HTML 해석·dangerouslySetInnerHTML 금지).
- `useLandingTexts()`: `trpc.public.config` 의 `landingTexts` + localStorage `partners_landing_texts_v1` 캐시(useHeroCopy 와 같은 방식: 캐시 먼저, config 오면 갱신·저장, 실패해도 기본값). Context 로 한 번만 읽어 각 컴포넌트에 내려도 되고, 훅을 컴포넌트마다 불러도 된다(쿼리 캐시 공유).

## 할 일
1. 시험 먼저:
   - `shared/landingTexts.test.ts`: sanitize — 카탈로그 밖 키 제거, 숫자·객체 값 제거, 빈 문자열 제거, max 초과 키 무시, 깨진 JSON 문자열 → {}. 카탈로그 무결성 — 키 중복 없음, 키 형식 정규식, default 길이 ≤ max, 모든 default 비어 있지 않음, 항목 수 40 이상(원본 고정 글자 누락 방지 — 실제 개수는 REPORT 에).
   - `lt1.landingTexts.test.tsx`: config.landingTexts 없음 → 홈 렌더에 원본 문구(예: 하는 일 섹션 제목 원문)가 그대로; `{ "what.title": "바꾼 제목" }` → 그 자리에 "바꾼 제목", 원문 없음; `"**강조**"` 가 highlightClass span 으로; `"<script>x</script>"` 가 글자 그대로 보이고 script 요소 0개; 카탈로그 밖 키는 무시.
   실패 확인.
2. 카탈로그 JSON 을 원본(각 컴포넌트에 지금 적혀 있는 글자)에서 만든다. 컴포넌트의 고정 글자 자리를 `<LandingText k="…" />` 로 교체(마크업·클래스·구조 그대로).
3. `server/routers.ts` public.config: landingTexts 읽기를 Promise.all 에 추가하되 **반드시 같은 파일의 `readCmsOrNull(() => getSetting("landingTexts"), "landingTexts")` 로 감싼다**(맨 getSetting 이면 시간 초과 시 Promise.all 전체가 거부돼 config 가 통째로 실패한다 — 코덱스 검수). 반환에 `landingTexts: sanitizeLandingTexts(raw)`(null·실패 → {}). 시험에 "landingTexts 읽기가 던져도 config 의 다른 값은 정상" 1건 추가(서버 시험 파일이 필요하면 `partners-recruiting/server/lt1.configLandingTexts.test.ts` 를 새로 만든다 — owns 로 본다).
4. 기존 랜딩 시험이 그대로 통과하는지 확인(기본값 = 원본이므로 바꿀 필요 없음 — 깨지면 기본값을 원본과 다르게 옮긴 것이니 기본값을 고쳐라, 시험 수정 금지).
5. 단일 vitest(새 시험 2 + 랜딩 시험 전부) → verify 포그라운드 끝까지 exit 0 → owns 파일만 경로 지정 add → 커밋(빠뜨리지 마라). REPORT 에 카탈로그 항목 수·섹션별 개수, 컴포넌트별 바꾼 자리 수, 넣지 않은 글자 목록(이유), verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: 디자인·클래스·구조·이미지 변경, heroCopy 키 변경, InquirySheet 로직 줄 변경, 관리자(customer-home) 수정, HTML 렌더, 새 의존성.
- 해도 된다: 새 파일 5개, 랜딩 컴포넌트의 글자 자리 교체, config 키 1개 추가.
