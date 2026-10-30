---
intent: PL-HF1 — 사장님 10-30 "세컨드잡 사이트 설정에서 바꿔 놓으면 처음에 기본 설정이 떴다가 조금 있다가 바뀐 게 뜬다, 문제 있는 것 같다". 첫 화면 문구(윗줄·큰 제목·아랫줄)를 서버 설정(public.config·heroSlides)을 받기 전에 코드 기본값으로 먼저 그리고, 받은 뒤 바꿔 그려서 기본 문구가 깜빡인다. 받는 동안은 문구 자리를 비워 두고(레이아웃 유지, visibility 만 숨김), 한 번 받은 문구는 브라우저에 저장해 다음 방문부터 바로 보이며, 2초 넘게 못 받으면 그때 기본 문구를 보인다.
risk: medium
owns:
  - partners-recruiting/client/src/components/useHeroCopy.ts
  - partners-recruiting/client/src/components/useHeroCopy.test.ts
  - partners-recruiting/client/src/components/HeroScrollSequence.tsx
  - partners-recruiting/client/src/components/HeroCollage.tsx
  - partners-recruiting/client/src/components/HeroScrollSequence.test.tsx
  - partners-recruiting/client/src/components/HeroCollage.test.tsx
  - _prod_batches/REPORT_PL-HF1.md
owns_source: 클로드 확인(main 8593955) — 문구 결정 순수 함수 components/heroCopy.ts(90줄, resolveHeroCopy({prop, config, slide}) — 기본값 DEFAULT_HERO_*, 바꾸지 마라). 사용처 두 곳: HeroScrollSequence.tsx(198줄) :140 `trpc.public.heroSlides.useQuery()`·`trpc.public.config.useQuery()`, :145-147 resolveHeroCopy useMemo → :149 splitHeadline, 문구는 이 컴포넌트와 reduced-motion 분기에서 HeroCollage 로 전달. HeroCollage.tsx(166줄) :97 `trpc.public.config?.useQuery ? … : { data: null }`, :107 resolveHeroCopy. 홈 pages/Home.tsx:72 가 HeroScrollSequence 사용. 시험: HeroScrollSequence.test.tsx·HeroCollage.test.tsx·hk3.test.tsx·px2.test.tsx·HeroCta.c7.test.tsx·pages/Home.test.tsx — 이 중 owns 밖 4개(hk3·px2·HeroCta.c7·Home.test)는 수정 금지이고, 목이 isLoading 을 주지 않으면(undefined) "받음"으로 취급해 지금처럼 바로 문구를 보이게 하라(그래야 그대로 통과).
verify: cd partners-recruiting && npm run check && npm run harness && npm test && npm run build
attempt: 1
open:
  - none
---

# PL-HF1 — 세컨드잡 첫 화면 문구 깜빡임 제거

이 레인에서 실행. owns 밖 수정 금지, push 금지, 금고 접근 금지, BOM 금지, `npm install` 금지, 모든 명령 포그라운드. 한글은 파일 편집 도구로. 모든 파일 200줄 이하. 커밋 `fix(coway): PL-HF1 세컨드잡 첫 화면 문구 기본값 깜빡임 제거` + REPORT.

## 할 일 (순서대로)
1. 시험 먼저(실패 확인) — 새 `components/useHeroCopy.test.ts`(renderHook, trpc 목, 가짜 타이머, localStorage):
   (a) config·heroSlides 둘 다 isLoading true, 저장값 없음 → `ready === false`, 반환 문구는 기본값(화면은 숨김 처리용) (b) 둘 다 받음(isLoading false, data 에 heroCopy) → ready true, 문구 = 설정값, localStorage 키 `partners_hero_copy_v1` 에 {eyebrow, headline, statLine} 저장 (c) 로딩 중 + 저장값 있음 → ready true, 문구 = 저장값(깜빡임 없이 바로) (d) 로딩 중 2000ms 경과 → ready true, 기본값 (e) isError → ready true, 기본값 (f) 목이 isLoading 을 주지 않음(undefined) → ready true(기존 시험 호환) (g) localStorage 접근이 던져도 오류 없이 (a)~(f) 동작 (h) 받은 설정이 저장값과 다르면 받은 설정이 이긴다.
2. 새 `components/useHeroCopy.ts`: `useHeroCopy({ prop })` → `{ eyebrow, headline, statLine, ready }`. 안에서 `trpc.public.config.useQuery()`·`trpc.public.heroSlides.useQuery()` 를 부르고 문구는 기존 `resolveHeroCopy({ prop, config, slide: slides?.[0] })` 로만 정한다(문구 규칙 복제 금지). 2초 타이머는 로딩 중일 때만, 언마운트 시 정리.
3. `HeroScrollSequence.tsx`·`HeroCollage.tsx`: 각자의 config·slides 조회와 resolveHeroCopy useMemo 를 `useHeroCopy` 로 바꾼다(HeroCollage 가 부모에게서 문구 prop 을 받으면 prop 이 우선 — 지금 규칙 그대로). 문구 세 요소(윗줄·큰 제목·아랫줄)의 감싸는 요소에 `ready` 가 false 면 `style={{ visibility: "hidden" }}` 와 `aria-busy="true"`(레이아웃·높이 그대로, 깜빡이는 기본 문구가 눈에 안 보이게). 신청 버튼(CTA)은 늘 보인다. HeroScrollSequence 의 heroSlides 를 다른 용도로도 쓰면 그 조회는 남겨도 된다(같은 쿼리 키라 요청은 한 번).
4. 기존 시험 HeroScrollSequence.test.tsx·HeroCollage.test.tsx 는 목에 isLoading 이 없으면 그대로 통과해야 한다. 실패하면 목에 `isLoading: false` 만 더하라(단언 수정·삭제 금지). owns 밖 시험(hk3·px2·HeroCta.c7·Home.test)은 수정 금지 — 실패하면 멈추고 REPORT.
5. 단일 vitest(새 시험 + 위 6개 시험 파일) → verify 포그라운드 exit 0 → 커밋. REPORT 에 바꾼 줄, (a)~(h) 결과, verify 끝 30줄.

## 하지 마라 / 해도 된다
- 하지 마라: heroCopy.ts·기본 문구 변경, 서버·관리자 수정, 문구 자리 높이를 0 으로(레이아웃 흔들림), 로딩 스피너·글자 깜빡임 애니메이션 추가, `typeof x === "function"` 목 맞춤 분기 추가(HeroCollage.tsx:97 의 기존 `?.useQuery ?` 분기는 useHeroCopy 로 바꾸며 없앤다).
- 해도 된다: 새 훅·시험, 두 컴포넌트의 조회·숨김 처리, 기존 두 시험 목에 isLoading:false 추가.
