# 신규 공개 콘텐츠 연결(heroSlides/careerCards) vitest 테스트 추가

## 배경
최근 세션에서 `server/db/frontendContent.ts`(신규: `listPublicHeroSlides`,
`listPublicCareerCards`)와 `server/routers.ts`의 `public.heroSlides`/
`public.careerCards` 쿼리, 그리고 `HomeHeroSwiper.tsx`/`Home.tsx`의 폴백 로직을
추가했는데 테스트가 하나도 없다. 이 기능(특히 "데이터 없으면 하드코딩 폴백"
로직)에 대한 최소한의 vitest를 추가한다.

**주의**: 이 저장소는 partners-recruiting의 `server/rateLimit.ts`/
`rateLimit.test.ts` 작업이 이미 완료돼 있다(건드리지 말 것). 이 작업은
`server/frontendContent.test.ts`와 (필요시) 클라이언트 폴백 로직 테스트만
신규로 추가하는 것으로 범위를 한정한다.

## 작업
1. 신규 `server/frontendContent.test.ts`:
   - `listPublicHeroSlides()`가 `enabled === true`인 문서만 `order` 오름차순으로
     반환하는지 (Firestore를 실제로 호출하지 않고, 기존 다른 테스트 파일들이
     Firestore를 어떻게 모킹하는지 패턴을 찾아서 동일하게 모킹할 것 — 예:
     `server/operations.test.ts`의 모킹 방식 참고).
   - Firestore 조회가 예외를 던지면 `public.heroSlides`/`public.careerCards`
     tRPC 프로시저가 빈 배열을 반환하는지(라우터 레벨 try/catch 검증).
2. 신규 `client/src/components/HomeHeroSwiper.fallback.test.tsx` 또는
   기존 client 테스트 컨벤션에 맞는 파일명으로: `heroSlidesQuery.data`가
   `undefined`/빈 배열일 때 `buildHeroSlides(config)` 하드코딩 배열을 쓰는지
   검증하는 순수 로직 테스트(컴포넌트 전체 렌더링 대신, 매핑 로직을 함수로
   분리해서 테스트하기 어려우면 컴포넌트 테스트로 작성해도 됨 — 과설계 없이
   실용적으로 판단).

## 검증
- `npx vitest run` 전체 통과 (기존 테스트 회귀 없음)
- `npx tsc --noEmit` 통과
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
