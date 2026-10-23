---
intent: PL-PX2 — 전체 실검수 1차(_prod_batches/AUDIT_VISUAL_20261023.md PX2) 세컨드잡 사이트 화면 결함 5건 + 사장님 10-23 "상담 시 안내로 일단 달아두고" 광고 문구 각주. 핵심 원인: Tailwind v4 @theme 에 `--color-card` 가 없어 `bg-card` 를 쓰는 17개 파일이 **투명 배경**(하단 '궁금한 점이 있으신가요?' 바가 본문과 겹쳐 보이는 원인). **prelaunch 브랜치 전용.**
risk: medium
owns:
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/src/App.tsx
  - partners-recruiting/client/src/pages/PartnerTools.tsx
  - partners-recruiting/client/src/pages/PartnerTools.test.tsx
  - partners-recruiting/client/src/quality.static.test.ts
  - partners-recruiting/client/src/quality.css
  - partners-recruiting/client/src/pages/LeadSurvey.tsx
  - partners-recruiting/client/src/components/heroLayout.ts
  - partners-recruiting/client/src/components/heroLayout.test.ts
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/px2.test.tsx
  - _prod_batches/REPORT_PL-PX2.md
owns_source: 클로드 확인(prelaunch 05754d2, 서브 조사) — 투명 카드: partners-recruiting/client/src/index.css:7-17 @theme·:19-38 :root/.dark 에 `--color-card` 없음(grep 0건), `bg-card` 사용 17개 파일(ConsultBar.tsx:81 등). 하단 여백은 index.css:230 `body:has([aria-label="상담 신청 빠른 실행"]) { padding-bottom … }` 로 이미 있음 / /apply 이중 머리: App.tsx:44 `<SiteHeader />` 항상 렌더 + pages/Apply.tsx:131-135 자체 `<header className="apply-header">`(‹ · 코웨이 공식대리점 · TextSizeControl 'Aa' = aria-label "글자 크기 조절") / /tools: PartnerTools.tsx:106 `<header className="tools-hero">`, :108 `coway <span>공식대리점</span>`, :109 locale-toggle "EN"(:13 ko copy `language: "EN"`), 제목 :13·:20 `<em>공식대리점 활동 도구</em>`(em 기본 기울임), quality.static.test.ts:64-76 'PARTNER STARTER KIT' 위치 규칙 / 모바일 히어로: HeroScrollSequence.tsx:17 headlineOpacity `[0,0.22,0.32,1]→[1,1,0,0]`, :25 카드 이동 `[0,0.30]`, heroLayout.ts:46-63 모바일 시작 위치, 시험 HeroScrollSequence.test.tsx:65-78(progress 0/0.22/0.32 → 1/1/0)·heroLayout.test.ts:16-46 / 설문 안내: LeadSurvey.tsx:20·:23 `<main className="survey-page py-16 px-4">` max-width 없음, quality.css:48·:56 테두리 `oklab(0 0 0 / 0.12)`(어두운 화면에서 안 보임) / 광고 문구: components/heroCopy.ts:2 "상담만 연결해도\n쌓이는 수수료", :3 "초기 비용 0원, …" — 렌더 HeroScrollSequence.tsx:168 h1·:170 statLine, HeroCollage.tsx HeroHeadlineBlock.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-PX2 — 세컨드잡 사이트 화면 정리

owns 밖 수정 금지(특히 Apply.tsx·SiteHeader.tsx·ConsultBar.tsx·heroCopy.ts 는 건드리지 마라), push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. 한글은 파일 편집 도구로, 커밋 전 diff 에 `??` 없는지 확인. 200줄 규칙. **실패하는 시험 먼저**(px2.test.tsx). 하네스 포그라운드. 커밋 항목별 `fix(coway): PL-PX2-<번호> …` + REPORT(verify 원문 끝 30줄).

## 할 일
1. **투명 카드 근본 수정**: index.css 의 @theme(inline 포함)에 `--color-card: var(--color-background);` 와 `--color-card-foreground: var(--color-foreground);` 를 추가(라이트·어두운 화면 모두 배경색을 따른다). 각 컴포넌트의 `bg-card` 는 그대로 둔다. 시험(px2.test.tsx): index.css 원문에 `--color-card` 정의가 있다 / ConsultBar 가 렌더될 때 클래스 bg-card 유지.
2. **/apply 이중 머리**: App.tsx:44 를 `{!isApply && <SiteHeader />}` 로(신청 화면은 자체 머리만 — 이미 있는 isApply 판정 재사용). 시험: /apply 에서 SiteHeader 없음, 다른 경로엔 있음.
3. **/tools 머리**: PartnerTools.tsx 의 브랜드 줄(:107-110 — 'coway 공식대리점' 링크와 EN 토글)을 렌더하지 않는다(사이트 머리가 이미 있음). 한·영 copy 객체와 언어 전환 상태 코드는 지우지 말고 버튼만 숨긴다. `<em>` 기울임은 index.css 에 `.tools-hero em { font-style: normal; }`. quality.static.test.ts:64-76 규칙(PARTNER STARTER KIT 위치)은 그대로 통과해야 한다. PartnerTools.test.tsx 에 "EN 버튼 없음·제목 기울임 없음(클래스/스타일)" 추가.
4. **모바일 히어로**: HeroScrollSequence.tsx:17 headlineOpacity 구간을 `[0,0.08,0.18,1]` → `[1,1,0,0]` 으로(카드가 제목 영역에 오기 전에 제목이 사라짐). HeroScrollSequence.test.tsx:65-78 기대값을 새 구간 기준(progress 0 → 1, 0.08 → 1, 0.18 → 0)으로 갱신(단언 삭제 금지). heroLayout.ts 는 바꾸지 않는다(시험이 이미 정적 비교차를 보장).
5. **만료 설문 안내**: LeadSurvey.tsx:20·:23 의 main 에 `max-w-[560px] mx-auto` 추가. quality.css:48·:56 테두리를 `var(--color-border)` 로(색 리터럴 금지 규칙 지킴).
6. **광고 문구 각주**: HeroScrollSequence.tsx 의 statLine `<p>`(:170) 바로 아래, 그리고 HeroCollage.tsx HeroHeadlineBlock 의 statLine 아래에 `<p className="text-[11px] text-muted-foreground mt-1">* 자세한 조건은 상담 시 안내</p>`(문구는 컴포넌트 안 상수 하나로). heroCopy.ts 문구는 그대로. 시험: 두 히어로에 각주 문구 1회.

## 하지 마라 / 해도 된다
- 하지 마라: 관리자 '첫 화면 문구' 로직 변경, ConsultBar 위치·문구 변경, 언어 전환 기능 삭제, 색 리터럴 추가.
- 해도 된다: 새 시험 파일, 기존 시험 기대값을 새 사실로 갱신.
