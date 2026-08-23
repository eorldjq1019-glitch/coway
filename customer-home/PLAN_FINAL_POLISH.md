# 마무리 — 언스타일 클래스 4개 채우기 + 글래스모피즘 확실하게 적용

## 배경 A: 스타일 없는 클래스 4개
전수조사 결과 아래 4개 클래스가 CSS 어디에도 없다(원본 export에도 없음 —
Firestore 이전 이후 새로 추가된 기능이라 원본에 대응 코드가 없는 것으로
확인됨. 즉 "복원"이 아니라 새로 채워야 함):
- `client/src/components/home/ConsultSentView.tsx`의 `.sent-actions`,
  `.booking-manage-launch`
- `client/src/components/home/OtherHomeModals.tsx`의 `.booking-cancel-button`,
  `.cancel-action`

## 배경 B: 글래스모피즘이 안 느껴짐
직전에 `.rental-panel`만 살짝(94%→88% 투명도) 손댔는데, 사용자가 "그런
느낌이 전혀 안 난다"고 지적. `responsive-glassmorphism-ui` 스킬 기준으로 더
확실하게, 패널뿐 아니라 주요 오버레이 표면 전체(패널, 하단 플랜바, 모바일
방 시트, 다이얼로그)에 일관되게 적용할 것.

## 작업

### 1. 언스타일 클래스 채우기 (`client/src/index.css` 또는 `HomeUx.css` — 기존
파일 구조에 맞는 곳에 추가, 새 CSS 파일 만들지 말 것)
```css
.sent-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; }
.booking-manage-launch { display: flex; align-items: center; justify-content: center; gap: 6px; border: 1px solid #d46f3a; padding: 11px; background: transparent; color: #b6532e; font-size: 11px; font-weight: 700; }
.booking-manage-launch:hover { background: rgba(212,111,58,.08); }
.booking-cancel-button { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; border: 1px solid #d8c6b4; padding: 10px; background: transparent; color: #8a6a4c; font-size: 10px; }
.booking-cancel-button:hover { background: rgba(138,106,76,.08); color: #6b4f36; }
.cancel-action { background: #c0392b !important; color: #fff !important; }
```
(색상은 기존 브랜드 팔레트(오렌지 `#d46f3a` 계열, 취소는 경고색)와 일관되게
맞춘 것 — 그대로 써도 되고 기존 버튼들과 더 잘 어울리게 미세 조정해도 됨,
과설계 금지.)

### 2. 글래스모피즘 강화 (`responsive-glassmorphism-ui` 스킬 기준)
아래 표면들에 일관된 유리 효과 토큰을 적용할 것 — **배경 불투명도 82~88%,
`backdrop-filter: blur(16~20px)`, 옅은 흰색 테두리, 그림자로 붕 뜬 느낌**:

- `.rental-panel`: 이미 blur(18px)+border 있음 — 배경을
  `rgba(249,245,235,.82)`로 한 번 더 낮춰서(88%→82%) 실제로 뒤 배경 사진이
  살짝 비치는 게 눈에 보이게 할 것. `box-shadow`에 옅은 상단 하이라이트 추가:
  `box-shadow: 0 18px 55px rgba(0,0,0,.18), inset 0 1px 0 rgba(255,255,255,.4);`
- `.rental-planner`(하단 플랜바): 현재 배경이 불투명에 가까우면(`background:
  rgba(32,31,24,.75)` 근처였는지 확인) `.75`~`.8` 범위로 유지하되
  `backdrop-filter: blur(16px)`가 있는지 확인하고 없으면 추가, 상단
  `border-top`을 `1px solid rgba(255,255,255,.25)`로 톤 맞출 것.
- `.room-product-sheet`(모바일 방 시트): 배경에 `backdrop-filter: blur(18px)`,
  `background: rgba(249,245,235,.9)` 정도(시트는 콘텐츠가 많아 가독성 위해
  패널보다 살짝 더 불투명하게), 상단 테두리에 옅은 흰색 하이라이트 추가.
- `.consult-dialog`, `.summary-dialog` 등 다이얼로그 배경도 같은 톤으로
  `backdrop-filter: blur(20px)` + `rgba(..., .9)` 수준으로 통일(다이얼로그는
  텍스트 밀도가 높아 패널보다 더 불투명하게 — 가독성 우선, 스킬의 "가독성
  방어 규칙" 그대로 적용).

**주의**: 각 요소의 기존 색상 값(브랜드 크림톤 `249,245,235` 계열, 다크
플랜바는 `32,31,24` 계열)은 그대로 유지하고 **투명도(alpha)와 blur, border만
조정**할 것 — 색상 자체를 새로 디자인하지 말 것. 기존 index.css/HomeUx.css의
해당 셀렉터를 찾아서 값만 바꾸는 식으로 작업(전부 grep으로 위치 찾은 후
수정).

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
