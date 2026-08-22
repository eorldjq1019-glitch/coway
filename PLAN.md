# 모바일 반응형 UI/UX 점검 및 수정

## 배경
전체적인 반응형 뼈대(미디어쿼리, breakpoint, safe-area, dvh 처리)는 이미 두 앱 모두
customer-home(HomeUx.css: 700px/1000px/380px 다중 breakpoint), partners-recruiting
(index.css: 480px/720px/761px breakpoint) 기준으로 상당히 잘 갖춰져 있음. 새로 뼈대를
갈아엎을 필요는 없음(YAGNI). 코드 실사 점검 결과, **모바일 사용자가 실제로 겪는 구체적
결함 5건**을 확인했고 이것만 고치면 됨 — 대상은 고객이 실제로 쓰는 공개 페이지(홈/신청서/
포털)로 한정, 관리자(Admin*) 화면은 데스크톱 전용이라 범위 제외.

## 확인된 문제 (모두 iOS Safari 자동 확대 유발 또는 가독성 저하)

iOS Safari는 포커스되는 input/select/textarea의 `font-size`가 16px 미만이면 화면을
강제로 확대(zoom)한다. 아래는 전부 16px 미만이라 사용자가 입력 필드를 탭할 때마다
화면이 튀는 문제가 발생한다.

1. **`partners-recruiting/client/src/index.css:121`** — `.consult-form input, .consult-form select { font-size: 14px }`
   → 파트너스 상담 신청 폼(Apply.tsx), 전환에 가장 중요한 폼인데 이름/연락처 입력 시마다 확대됨.
2. **`partners-recruiting/client/src/index.css:84`** — `.faq-search-wrap input { font-size: 13px }`
   → 홈(Home.tsx) FAQ 검색창.
3. **`customer-home/client/src/pages/CustomerPortal.css:1`** — 전역 `input { font-size: 10px }`
   → 고객 포털(CustomerPortal.tsx) 재예약 날짜 입력. 10px는 확대 트리거는 물론 그 자체로 안 읽힘.
4. **`customer-home/client/src/pages/HomeUx.css:81`** (max-width:700px) — `.share-link-field input { font-size: 9px }`
   → 홈투어 공유 링크 입력(readOnly라 확대는 안 되지만 9px는 사실상 안 보임 — 가독성 버그).

## 수정 방향 (agy가 실행)
- 위 4곳 모두 **모바일(max-width:700~720px) 구간에서 font-size를 16px 이상으로** 올린다.
  단, `.share-link-field input`은 readOnly 표시용이라 zoom 이슈는 없으므로 12~13px 정도로
  가독성만 개선(굳이 16px까지 안 키워도 됨, 다이얼로그 레이아웃 안 깨지는 선에서).
- padding/border 등 주변 레이아웃이 16px로 인해 줄바꿈/overflow 나면 해당 요소만 최소
  조정(예: input padding 살짝 축소). 새 컴포넌트나 유틸 만들지 말고 기존 CSS 규칙 값만 수정.
- 수정 후 두 파일(`index.css`, `CustomerPortal.css`, `HomeUx.css`) 외 다른 곳 건드리지 말 것.

## 검증 (agy가 실행)
- `npm run check`, `npm run build` 두 앱 각각 실행, 0 에러 확인.
- 각 입력 필드에 실제로 16px(또는 그 이상) 적용됐는지 grep으로 재확인.
- 로컬에서 모바일 뷰포트(375px)로 Apply.tsx, CustomerPortal.tsx, Home.tsx(홈투어) 렌더링해
  레이아웃 깨짐(가로 스크롤 발생 등) 없는지 눈으로 확인.
