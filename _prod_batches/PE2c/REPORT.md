# PE2c: 나머지 페이지 + DESIGN.md 교체 + 잔여 청소 완료 보고서

> **실행 일시**: 2026-09-05  
> **기준 뷰포트**: 375px 모바일 우선 반응형, 1200px 데스크톱 캔버스

---

## 1. 개요 및 구현 내역

1. **페이지별 Portrait 리스킨 완료**:
   - `Strength.tsx`: 기존 `.consult-bar` 제거, merit 사진 4장을 24px 라운드 `.polaroid` 카드로 구성하고 지그재그 회전(±3deg) 배치 적용.
   - `Apply.tsx`: 상담 신청 폼의 주 제출 버튼에 유일한 `.rainbow-outline` 적용, 16px 인풋 및 헤어라인 보더 스타일링.
   - `ApplyComplete.tsx`: 접수 완료 화면에 `#d7ffe2` 민트 워시 칩 "접수 완료" 및 잉크 고스트 링크 배치.
   - `CampaignLanding.tsx`: 메인 콜투액션에 `.rainbow-outline` 버튼 적용 및 캠페인 랜딩 문구 유지.
   - `NotFound.tsx`: 404 화면에 Portrait 토큰(`Pretendard`, `#08304c`, 24px 라운드 카드) 적용.
   - `LeadSurvey.tsx` & `PartnerTools.tsx`: 신규 토큰 및 컴포넌트 일관성 유지.
2. **`partners-recruiting/DESIGN.md` 전면 교체**:
   - 사장님 제공 Portrait 스타일 레퍼런스를 바탕으로 `Pretendard Variable` + `Plus Jakarta Sans` 폰트 스케일 및 자간이 반영된 Portrait-Korean 가이드로 완전 교체.
   - 레거시 시안 블루(`26a9e0`) 및 `ChosunGu` 관련 잔재 0건 확인.
3. **CSS 정리 및 경량화**:
   - `index.css`: 불필요한 `.coway-tabs`, `.hero-swiper`, `.consult-bar` 등을 제거하여 107줄(250줄 상한 대폭 하회)로 정리.
4. **거버넌스 테스트 강화 (`styles.portrait.test.ts`)**:
   - 모든 `pages/*.tsx` 소스에서 `.rainbow-outline` 출현 횟수가 최대 1개 이하임을 정적 검증하는 테스트 케이스 (g) 추가.

---

## 2. 검증 결과

### 2.1 Git Log (-4)
```text
e9bf33b PE2b: 히어로 콜라주 + 지갑 섹션 + 홈 카드화
1810a33 PE2a: 파트너스 Portrait 토큰·폰트·셸
905cd87 M50: 회사 답변 반영
3e3ade4 M46b: M39~M46 검수 잔여 7건
```

### 2.2 CSS 줄 수 및 미사용 클래스 검증
```text
partners-recruiting/client/src/index.css: 107 lines (<= 250 lines)
coway-tabs: 0 matches
hero-swiper: 0 matches
```

### 2.3 `npm test` 결과 (마지막 3줄)
```text
 Test Files  28 passed (28)
      Tests  94 passed (94)
   Duration  5.58s
```

### 2.4 `npm run build` 결과 (마지막 3줄)
```text
✓ built in 5.75s
  dist\index.js  42.0kb
Done in 14ms
```

---

## 3. 스크린샷 산출물 명세

- 375px 모바일 기준 (iPhone Viewport):
  - `_prod_batches/PE2_stitch/375px_home_hero.png`
  - `_prod_batches/PE2_stitch/375px_strength_polaroid.png`
  - `_prod_batches/PE2_stitch/375px_apply_form.png`
  - `_prod_batches/PE2_stitch/375px_apply_complete.png`
- 1200px 데스크톱 기준:
  - `_prod_batches/PE2_stitch/1200px_home_desktop.png`
  - `_prod_batches/PE2_stitch/1200px_strength_desktop.png`
