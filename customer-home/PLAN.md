# 파트너스 프론트엔드 콘텐츠 스키마 보정 (실제 필드에 맞추기)

## 배경
직전 작업(`server/db/partnerFrontendContent.ts`, `AdminPartnerHeroSection.tsx`,
`AdminPartnerCareerSection.tsx`)에서 만든 스키마가 partners-recruiting의 실제
공개 페이지 데이터 구조와 필드가 안 맞는다. 실제 원본 구조를 확인했으니 정확히
맞춘다. 이 작업 후 partners-recruiting 쪽에서 이 데이터를 읽어 쓸 예정이므로
필드명이 정확해야 한다.

## 실제 원본 구조 (partners-recruiting, 참고용, 수정하지 말 것)
- `client/src/components/HomeHeroSwiper.tsx`의 `HeroSlide`:
  `{ image, alt, eyebrow, headline, statLine }` — `statLine`은 수익 설정에서
  동적으로 계산되는 값이라 이번 스키마에 포함하지 않는다(그대로 둠).
- `client/src/pages/Home.tsx`의 `activityScenarios`:
  `{ cls, pre, title, story, tag, image, alt }` — `cls`는 CSS 스타일용이라
  스키마에 넣지 않고 프론트에서 순서 기반 순환(index % 3)으로 처리한다.

## 수정할 스키마

### `server/db/partnerFrontendContent.ts`
- `PartnerHeroSlide`를 `{ id, imageUrl, alt, eyebrow, headline, order, enabled, createdAt, updatedAt }`로
  변경 (`title`→`headline`, `subtitle`→`eyebrow`로 이름 변경, `alt` 신규 추가).
- `PartnerCareerCard`를 `{ id, imageUrl, alt, pretext, title, story, tag, order, enabled, createdAt, updatedAt }`로
  변경 (`icon`/`description` 필드 제거, `pretext`/`story`/`tag`/`imageUrl`/`alt` 신규 추가,
  `title`은 유지).
- `upsertHeroSlide`/`upsertCareerCard`의 저장 필드도 위 스키마에 맞게 수정.

### `server/routers.ts`
- `partnerAdmin.upsertHeroSlide`/`upsertCareerCard`의 zod input 스키마를 위 필드에
  맞게 수정.

### `client/src/components/admin/AdminPartnerHeroSection.tsx`
- 입력 폼 필드를 `imageUrl`(업로드), `alt`, `eyebrow`, `headline`, `order`, `enabled`로 수정.

### `client/src/components/admin/AdminPartnerCareerSection.tsx`
- 입력 폼 필드를 `imageUrl`(업로드), `alt`, `pretext`, `title`, `story`, `tag`, `order`, `enabled`로 수정
  (`icon`/`description` 필드 제거).

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 새 필드명이 관리 UI 폼과 서버 스키마 양쪽에서 정확히 일치하는지 확인
- 기존 커밋(428757f)에 이어지는 보정이므로 새로 커밋만 하고 푸시는 하지 말 것
