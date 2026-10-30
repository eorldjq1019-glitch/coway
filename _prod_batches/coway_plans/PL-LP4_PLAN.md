---
intent: PL-LP4 — 배포 전 QA 레인(클로드 10-30 깨끗한 폴더 dep1030c, main 2da1d61)에서 새 랜딩 홈 "/" 의 화면 점검 위반 — 대비 17건 × 4개 화면(pc·m375 × light·dark), 잘림 1건 × 4. 원인 3개: ① 보조 글자색 `--neutral-medium: #8B8D92` 가 흰 바탕에서 대비 3.32(기준 4.5 미달) ② 장식용 외곽선 글자 "RENTAL KING"(.px__big, color transparent)을 글자로 측정해 대비 1 ③ 장식 빛 `.px__spot--2` 가 width 120% 라 화면 오른쪽 밖으로 나가 잘림 판정.
risk: low
owns:
  - partners-recruiting/client/src/styles/landing.css
  - partners-recruiting/client/src/components/landing/LandingHero.tsx
  - partners-recruiting/client/src/components/landing/lp4.contrast.test.tsx
  - _prod_batches/REPORT_PL-LP4.md
owns_source: 클로드 확인 — facts-full.json 의 partners:{pc,m375}:{light,dark}:/ 항목 low 목록(예 "공식대리점 공식 안내(기준: 2026-09)…" fg rgb(139,141,146) bg 흰색 3.32, "출처: 공식대리점 안내 FAQ" 3.32, 시트 "이름" 3.32, "RENTAL KING" fg rgba(0,0,0,0) 1), clip ["i.px__spot px__spot--2 right=1408"](375 폭에서 right=413). landing.css:17 `--neutral-medium: #8B8D92`(사용처 20여 곳 — 전부 보조 글자), :547 `.lp .px__spot--2 { width: 120%; … }`, :566 `.lp .px__big {… color: transparent; -webkit-text-stroke …}`. LandingHero.tsx:103 `<span className="px__big" aria-hidden="true">RENTAL<br />KING</span>`.
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-LP4 — 랜딩 홈 대비·잘림 위반 수정

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지. **모든 명령은 포그라운드로 끝날 때까지 기다려라.** 한글은 파일 편집 도구로. 빌드가 다시 만든 partners-recruiting/shared/productImageManifest.json·server-dist·public/fonts 는 커밋하지 마라. 커밋 `fix(coway): PL-LP4 랜딩 홈 보조 글자 대비·장식 요소 잘림` + REPORT.

## 할 일
1. 시험 먼저 — 새 `lp4.contrast.test.tsx`: (a) landing.css 원문에서 `--neutral-medium` 값이 `#6E6F73` (b) LandingHero 렌더 시 `.px__big` 요소의 textContent 가 빈 문자열이고 `data-text` 속성이 "RENTAL KING" (c) landing.css 의 `.lp .px__spot--2` 규칙에 `width: 120%` 가 없다. 실패 확인.
2. `landing.css:17` → `--neutral-medium: #6E6F73;` (흰 바탕 대비 4.5 이상). 다른 색 토큰은 그대로.
3. `LandingHero.tsx:103` → `<span className="px__big" aria-hidden="true" data-text="RENTAL KING" />`, landing.css 에 `.lp .px__big::before { content: "RENTAL\A KING"; white-space: pre; }` 추가(장식 글자를 텍스트 노드가 아닌 의사 요소로 — 모양은 그대로). 기존 `.lp .px__big` 규칙은 그대로.
4. `landing.css:547` `.lp .px__spot--2` 의 `width: 120%` → `width: 100%`. 그 외 그대로.
5. 단일 vitest(lp4·lp1.shell·lpw.wiring) → verify 포그라운드 끝까지 exit 0 → 커밋. REPORT 에 바꾼 줄, verify 끝 20줄.

## 하지 마라 / 해도 된다
- 하지 마라: 다른 색·레이아웃·문구 변경, 점검 도구(customer-home/scripts/admin-qa) 수정, 다른 시험 수정.
- 해도 된다: 위 세 곳 + 시험 1개.
