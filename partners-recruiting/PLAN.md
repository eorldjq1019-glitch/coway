# 관리자 편집 콘텐츠를 공개 홈페이지에 실제 연결

## 배경
customer-home 관리자 페이지("파트너스 관리 > 프론트엔드 편집")에서 이제
`partnerHeroSlides`/`partnerCareerCards` Firestore 컬렉션을 CRUD할 수 있다
(필드: 히어로 `{id, imageUrl, alt, eyebrow, headline, order, enabled}`, 커리어
카드 `{id, imageUrl, alt, pretext, title, story, tag, order, enabled}` — 같은
Firebase 프로젝트라 이 앱에서 그대로 읽을 수 있음). 이 앱(partners-recruiting)의
공개 홈페이지(`Home.tsx`, `HomeHeroSwiper.tsx`)가 지금은 하드코딩된
`HERO_SLIDES`/`activityScenarios` 배열을 쓰는데, 이걸 Firestore에서 읽어오도록
바꾼다.

**중요 — 절대 화면이 비면 안 됨**: 관리자가 아직 아무것도 등록 안 했거나(컬렉션
비어있음) API 호출이 실패하는 경우, 반드시 기존 하드코딩 배열로 폴백해야 한다.
이 페이지는 실제 트래픽이 있는 마케팅 페이지이므로 로딩 실패로 빈 화면이 뜨면 안 됨.

## 서버
- 신규 `server/db/frontendContent.ts`: `listPublicHeroSlides()`,
  `listPublicCareerCards()` — `enabled === true`인 문서만, `order` 오름차순 정렬해서
  반환. 컬렉션명(`partnerHeroSlides`, `partnerCareerCards`)과 필드명은 customer-home의
  `server/db/partnerFrontendContent.ts`와 정확히 일치시킬 것(읽기 전용 함수라
  customer-home 코드를 복사하지 말고 이 앱의 기존 db 파일 스타일에 맞춰 새로 작성).
- `server/routers.ts`의 `public` 라우터에 `heroSlides`/`careerCards` 쿼리 추가
  (publicProcedure, 인증 불필요). try/catch로 감싸서 에러 시 빈 배열 반환(폴백은
  클라이언트에서 처리).

## 클라이언트
- `client/src/components/HomeHeroSwiper.tsx`:
  - `trpc.public.heroSlides.useQuery()`로 데이터 조회.
  - 데이터가 있으면 `{ image: imageUrl, alt, eyebrow, headline, statLine }`로 매핑해서
    사용(`statLine`은 기존처럼 `buildHeroStatLines(config)`로 계산해서 index 순서대로
    붙임 — Firestore에는 저장 안 하므로 그대로 로직 유지).
  - 데이터가 비어있거나 로딩/에러 상태면 기존 `buildHeroSlides(config)` 하드코딩
    배열을 그대로 사용(현재 동작 유지).
- `client/src/pages/Home.tsx`:
  - `trpc.public.careerCards.useQuery()`로 데이터 조회.
  - 데이터가 있으면 `{ cls, pre: pretext, title, story, tag, image: imageUrl, alt }`로
    매핑. `cls`는 기존처럼 `card-a`/`card-b`/`card-c`를 index % 3으로 순환 부여.
  - 데이터가 비어있거나 로딩/에러 상태면 기존 하드코딩 `activityScenarios` 배열
    그대로 사용.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 컬렉션이 비어있는 현재 상태에서 Home.tsx가 기존과 동일하게 하드코딩 콘텐츠로
  정상 렌더링되는지 확인 (폴백 경로가 실제로 동작하는지가 핵심)
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
