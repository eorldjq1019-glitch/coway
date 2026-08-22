# 파트너스 프론트엔드 콘텐츠 관리자 편집 기능 (customer-home 쪽 — 관리 UI)

## 배경
partners-recruiting의 공개 홈페이지(Home.tsx)에 하드코딩된 히어로 슬라이드
(`HomeHeroSwiper.tsx`의 `HERO_SLIDES`)와 커리어/특장점 카드(`Home.tsx`의
`activityScenarios`)를 관리자가 편집 가능하게 만든다. 관리 화면은 이미 통합된
customer-home 관리자 페이지("파트너스 관리" 섹션)에 추가한다. 실제 공개 페이지가
이 데이터를 읽어가는 작업(partners-recruiting 쪽)은 별도로 진행하므로, 여기서는
**Firestore 스키마 + CRUD API + 관리 UI만** 만든다.

## Firestore 컬렉션 (신규)
- `partnerHeroSlides`: `{ id, imageUrl, title, subtitle, order, enabled, createdAt, updatedAt }`
- `partnerCareerCards`: `{ id, icon, title, description, order, enabled, createdAt, updatedAt }`
  (partners-recruiting의 `activityScenarios` 기존 필드 구조를 그대로 참고해서 필드명
  맞출 것 — 필요시 `partners-recruiting/client/src/pages/Home.tsx`의 `activityScenarios`
  타입 정의를 읽고 그대로 따라갈 것)

## 서버
- 신규 `server/db/partnerFrontendContent.ts`: `listHeroSlides`, `upsertHeroSlide`,
  `deleteHeroSlide`, `listCareerCards`, `upsertCareerCard`, `deleteCareerCard`.
  정렬은 `order` 필드 기준 오름차순(Firestore `orderBy`는 숫자 필드라 안전하게 사용 가능).
- `server/routers.ts`(또는 기존 파트너스 관리 서브라우터)에 프로시저 추가, 게이트는
  `firebaseAdminProcedure`.
- 이미지 업로드는 기존 `server/_core/imageGeneration.ts` 또는 기존 storage 업로드
  유틸을 재사용 (새로 만들지 말 것). Storage 경로는 `partners-assets/hero-slides/...`,
  `partners-assets/career-cards/...` 컨벤션 유지.

## 클라이언트
- 신규 `client/src/pages/AdminPartnerFrontend.tsx`: 히어로 슬라이드 목록(순서/이미지/
  제목/부제/활성화 토글, 추가/삭제), 커리어 카드 목록(아이콘/제목/설명/순서, 추가/삭제).
  기존 `AdminPartnerContent.tsx` 등 다른 관리자 CRUD 페이지의 UI 패턴 그대로 재사용
  (새 디자인 시스템 만들지 말 것).
- `App.tsx`에 `/admin/partner-frontend` 라우트 lazy 등록.
- `AdminShell.tsx`의 "파트너스 관리" 섹션에 네비게이션 항목 추가.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 관리 UI에서 슬라이드/카드 추가·수정·삭제·순서변경이 Firestore에 실제 반영되는지 확인
- Git 상태 확인 후 커밋(푸시는 하지 말 것)
