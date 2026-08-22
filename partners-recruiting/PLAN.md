# 파트너스 홈페이지 이미지 고도화

## 사전 확인 사항 (검증 완료)
- `embla-carousel-react@8.6.0` 이미 설치됨 (신규 의존성 추가 불필요, PRD가 요구하는
  "autoplay 없음 + 스와이프 제어"에 정확히 맞음)
- 재사용할 사진: `client/src/pages/Strength.tsx`의 `coway-merit-*` 4장
  (자유시간/부수입/능력별수입/지원금)
- PRD 원문 카피는 `../PRD_파트너스_리크루팅.md` 20~29줄 참고
- **중요**: PRD의 수익 수치(최고 249,694원, 월 평균 18,819원, 직장인 월 평균 95만원 등)는
  벤치마크 사이트(cowaypartners.com) 스캔값이라 우리 실제 데이터가 아님. 사용자 확인 결과
  **플레이스홀더로 진행하기로 결정** — 실제 수치가 아닌 자리표시자 상수로 분리해서 넣고,
  나중에 실제 수치가 확정되면 그 상수 파일 하나만 고치면 되도록 구현할 것. 절대 하드코딩된
  최종값처럼 박아넣지 말 것 (주석으로 "TODO: 실제 수치로 교체" 명시).

## Phase 1 — Home 히어로 스와이퍼 구현
파일: `client/src/pages/Home.tsx` (intro-art 블록, `<section id="about">` 안),
`client/src/index.css` (`.intro-art` 관련 규칙)

- `.intro-art` 블록(SVG 마퀴 하나짜리)을 `embla-carousel-react` 기반 3~4슬라이드
  컴포넌트로 교체
- 슬라이드 데이터 구조: `{ image, eyebrow, headline, statLine }` —
  `coway-merit-*` 4장(`/manus-storage/coway-merit-flexible-time_10ecbb24.jpg`,
  `coway-merit-income_db7096b6.jpg`, `coway-merit-performance_432a64a6.jpg`,
  `coway-merit-support_1adb263d.jpg`) 재사용
- 카피는 PRD 원문 톤 유지하되 수익 수치는 위 지침대로 플레이스홀더 상수로 분리
  (예: `PLACEHOLDER_TOP_EARNING`, `PLACEHOLDER_AVG_EARNING` 같은 이름으로 별도 export,
  실제 렌더링 텍스트는 `"최고 {PLACEHOLDER_TOP_EARNING}원 (기준월 미정)"` 형태)
- 스와이프만 지원, autoplay 없음 (PRD F1-1 스펙)
- 첫 슬라이드 `fetchPriority="high"` + eager, 나머지 `loading="lazy"`
  (기존 `coway-marquee` 이미지에 이미 적용된 패턴 유지)
- 하단 페이지네이션 `1/4` 형태 인디케이터
- CSS: 기존 `.intro-art::before`의 하늘색 캡슐 배경 장식은 슬라이드 배경으로 유지,
  텍스트 가독성 위해 이미지 위 그라디언트 오버레이 추가

## Phase 2 — career-section 3카드에 사진 추가
파일: `client/src/pages/Home.tsx` (`<section className="career-section">`),
`client/src/index.css` (`.career-card` 관련 규칙)

- 현재 `.career-card`는 단색 배경 + 흰 원 장식만 있는 텍스트 카드
- 카드별로 `coway-merit-*` 중 톤이 맞는 사진을 상단 40%에 배치
  (카드 색상 배경은 유지, 사진은 상단 라운드 이미지로 삽입)
  - card-a(제품 정보 공유) ← `coway-merit-income`
  - card-b(교육·활동 도구) ← `coway-merit-flexible-time`
  - card-c(상담 상태 확인) ← `coway-merit-support`
- `loading="lazy"` 적용, `object-fit: cover`로 카드 폭에 맞춤
- 기존 `::after` 원형 장식이 사진 위에 겹치지 않도록 z-index 조정

## Phase 3 — `coway-link-banner` 배경 이미지 교체 (선택, 여유 있으면)
파일: `client/src/pages/Home.tsx` (`.coway-link-banner`), `client/src/index.css`

- 현재 배경: `img_bg_bt_01` (generic 벡터형 PNG)
- Phase 1/2가 이미 실사 톤을 강하게 밀기 때문에 이 배너는 안 건드려도 이질감 없음 →
  우선순위 낮음, Phase 1/2 완료 후 시간 남으면 진행, 없으면 스킵해도 됨

## Phase 4 — 죽은 자산 정리 (Phase 1~3과 독립적, 별도 커밋)
- `client/public/manus-storage/`에서 코드 어디서도 참조 안 되는 파일 삭제 대상:
  air-purifier, bidet, mattress, massage-chair, induction, dehumidifier, style-care,
  water-purifier, water-softener, rental-*, kitchen/bathroom-composited,
  coway-living-expanded 계열 (customer-home 전용 자산이 파트너스 쪽에도 중복 존재하던 것들)
- 삭제 전 반드시 `grep -rn "<파일명>" client/src`로 실제 미사용 재확인 후 삭제
  (Phase 1/2에서 새로 참조를 추가하는 `coway-merit-*` 4장은 삭제 대상 아님, 절대 지우지 말 것)
- `dist/`, `dist/public/`은 빌드 산출물이라 손대지 않음

## 검증
- 매 Phase 후 `npx tsc --noEmit` / `npm run build` 0 에러 확인
- Phase 1/2 완료 후 로컬 build 결과물을 정적 서버로 띄워서 실제로 스와이프/카드 이미지가
  깨짐 없이 보이는지 확인
- 플레이스홀더 수치가 실제 최종 텍스트처럼 보이지 않고 "TODO" 주석 또는 명확히 구분되는
  상수명으로 분리돼 있는지 최종 확인
