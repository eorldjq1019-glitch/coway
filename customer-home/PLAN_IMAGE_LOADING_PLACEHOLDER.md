# 제품/장면 이미지 로딩 중 빈 화면 대신 플레이스홀더 배경 추가

## 배경
제품 이미지(`<img>`)들이 로드되기 전엔 아무 배경 없이 빈 채로 있다가
갑자기 이미지가 채워져서 화면이 깜빡이는 느낌을 준다. 전체를 JS 기반
스켈레톤 시스템으로 새로 만드는 건 과한 작업이므로, **CSS만으로** 이미지
컨테이너에 은은한 배경색을 깔아서 로딩 중에도 빈 흰 배경이 아니라 자연스러운
플레이스홀더처럼 보이게 한다(이미 일부 요소는 `background: #eee7dc` 같은
배경이 있음 — 없는 곳들에 일괄 추가).

## 작업 (`client/src/index.css`)

아래 셀렉터들에 `background` 속성이 없으면 추가하고, 있으면 그대로 둘 것
(각 파일에서 `grep -n "해당 클래스"`로 현재 상태 확인 후 판단):
```css
.appliance-image { background: rgba(255,255,255,.08); }
.summary-product img { background: #f3ece2; }
.room-sheet-products img { background: #eee7dc; }
```
(`.model-compare-card img`, `.all-products-card img`는 이미 이번 세션에
추가된 다른 작업에서 `background: #eee7dc`가 있으므로 건드리지 말 것 —
grep으로 이미 있는지 먼저 확인.)

모든 대상 `<img>` 요소에 공통으로 부드러운 페이드인 효과 추가:
```css
.appliance-image, .summary-product img, .room-sheet-products img, .model-compare-card img, .all-products-card img { transition: opacity .25s ease; }
```

## 작업 (JSX — `loading="lazy"` 추가)
아래 컴포넌트들의 제품 관련 `<img>` 태그에 `loading="lazy"` 속성이 없으면
추가할 것(이미 있으면 건드리지 말 것):
- `client/src/components/home/RoomSheet.tsx`의 `<img src={product.image} alt="" />`
- `client/src/components/home/ProductDetailPanel.tsx`의 모델 비교 카드 `<img>`
- `client/src/components/home/AllProductsDialog.tsx`의 `<img>`(이미 있다면 그대로)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 느린 네트워크(크롬 개발자도구 Network 쓰로틀링)로
  방을 이동하거나 다이얼로그를 열어봐서, 이미지 로딩 전에 완전히 빈 흰
  배경이 아니라 은은한 배경색이 먼저 보이는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
