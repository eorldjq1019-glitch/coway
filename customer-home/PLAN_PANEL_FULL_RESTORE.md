# 제품 설계 보드 패널 — 전체 본문 및 드래그 버그 완전 복원 (2차, 정밀)

## 배경
직전 작업은 패널 헤더(확대/축소/초기화/닫기 버튼)만 복원했는데, 실제로는
**패널 본문 전체가 원본과 다른 구조로 통째로 재작성되어 있었다** — 이용기간
(3/5/7/9년)·월희망가격대 선택 UI, 컨텍스트 배지("거실·제품#01", "플랜에 담김"),
모델 비교 섹션의 필터/정렬 UI, 상세 스펙, 플랜 담기 버튼 문구/아이콘까지 전부
원본과 다르다. 사용자가 스크린샷으로 직접 확인하고 지적함.

**추가로 확인된 심각한 버그**: `ProductDetailPanel.tsx`가 인라인 스타일에
`--panel-offset-x`/`--panel-offset-y`를 설정하는데, 실제 CSS
(`client/src/pages/HomeUx.css`의 `.panel-interactive`)는
`transform: translate3d(var(--panel-x), var(--panel-y), 0) ...`로
`--panel-x`/`--panel-y`를 읽는다. **변수명이 안 맞아서 드래그로
`panelOffset` state는 바뀌는데 화면엔 전혀 반영이 안 된다** — 이게 "드래그
이동이 안 된다" 버그의 원인이다.

**이번엔 아래 원본 코드를 정확히 기준 삼아 전체를 이식할 것 — 임의로 재설계하지
말고 그대로 옮길 것.**

## 작업

### 1. `client/src/components/home/ProductDetailPanel.tsx` — CSS 변수명 버그 수정
`panelStyle` 객체의 `"--panel-offset-x"`, `"--panel-offset-y"`를
`"--panel-x"`, `"--panel-y"`로 이름 변경(값 계산 로직은 그대로, 키 이름만
수정). 이 한 줄 수정만으로 드래그가 실제로 화면에 반영되기 시작한다.

### 2. `client/src/components/home/ProductDetailPanel.tsx` — panel-head에 누락된 핸들러 추가
`panel-head` div에 `onLostPointerCapture={onEndPanelDrag}` 속성 추가(현재
onPointerDown/Move/Up/Cancel만 있고 이게 빠져있음 — 원본엔 있음).
`panel-head-actions`의 `onPointerDown={(event) => { event.stopPropagation(); }}`를
`onPointerDown={(event) => { event.stopPropagation(); onEndPanelDrag(); }}`로
수정(원본과 동일하게 드래그 취소 호출 추가).

### 3. `client/src/components/home/ProductDetailPanel.tsx` — props 확장
인터페이스에 아래 추가:
```ts
budget: string;
onTermChange: (term: string) => void;
onBudgetChange: (budget: string) => void;
products: Product[];
```
(`terms`, `budgets`, `summaryRoomLabels`는 `./types`에서 직접 import — 이미
그 파일에 `export const terms`, `export const budgets`,
`export const summaryRoomLabels`로 존재함)

`import { ArrowUpRight, Check, Maximize2, Minimize2, Plus, RotateCcw, Sparkles, X } from "lucide-react";`에
`House` 추가.
`import { Product, getRentalFee, formatRentalPrice } from "./types";`에
`terms, budgets, summaryRoomLabels` 추가.

### 4. `client/src/components/home/ProductDetailPanel.tsx` — 본문 JSX를 원본 구조로 전면 교체
현재 `<div className="panel-header">...</div>`부터
`<div className="panel-body">...</div>` 전체(현재 96~183줄 근처, `panel-media`/
`panel-specs`/`panel-pricing`/`panel-compare-block`/`compare-header`/
`compare-list` 등 전부)를 **삭제**하고, 아래 원본 구조로 교체할 것(클래스명·
문구 그대로, 절대 새로 만들지 말 것):

```tsx
<div className="panel-content-interactive" onPointerDown={(event) => event.stopPropagation()} onDragStart={(event) => event.preventDefault()}>
  <div className="panel-context">
    <span>{summaryRoomLabels[focusedProduct.room]} · 제품 #{String(products.findIndex((product) => product.id === focusedProduct.id) + 1).padStart(2, "0")}</span>
    <b className={isFocusedSelected ? "is-selected" : ""}>{isFocusedSelected ? "플랜에 담김" : "검토 중"}</b>
  </div>
  <div className="product-summary">
    <div className="mini-product-icon"><House size={18} /></div>
    <div>
      <p>{focusedProduct.category}</p>
      <h2>{focusedProduct.name}</h2>
      <span>{focusedProduct.model}</span>
    </div>
  </div>
  <div className="panel-snapshot">
    <span>핵심 사양</span>
    <b>{focusedProduct.specs[0]}</b>
    <b>{focusedProduct.specs[1]}</b>
    {focusedProduct.description && <p className="product-detail-description">{focusedProduct.description}</p>}
    <span>예상 월 렌탈료 <strong>{formatRentalPrice(focusedProduct, term)}</strong></span>
  </div>
  {(focusedProduct.manufacturerModelNumber || formatPower(focusedProduct) || focusedProduct.installationConditions) && (
    <div className="product-detail-specs">
      <span>제품 상세 스펙</span>
      {focusedProduct.manufacturerModelNumber && <p><small>제조사 모델번호</small><b>{focusedProduct.manufacturerModelNumber}</b></p>}
      {formatPower(focusedProduct) && <p><small>소비전력</small><b>{formatPower(focusedProduct)}</b></p>}
      {focusedProduct.installationConditions && <p><small>설치 조건</small><b>{focusedProduct.installationConditions}</b></p>}
    </div>
  )}
  {sortedComparableProducts.length > 1 && (
    <section className="model-compare">
      <div className="model-compare-heading"><span>같은 카테고리 모델 비교</span><small>{sortedComparableProducts.length}개 모델</small></div>
      <div className="model-compare-filter" role="group" aria-label="추천 모델 필터">
        <button type="button" className={badgeFilter === "all" ? "is-active" : ""} onClick={() => onBadgeFilterChange("all")}>전체</button>
        <button type="button" className={badgeFilter === "추천" ? "is-active" : ""} onClick={() => onBadgeFilterChange("추천")}>추천만</button>
        <button type="button" className={badgeFilter === "베스트" ? "is-active" : ""} onClick={() => onBadgeFilterChange("베스트")}>베스트만</button>
      </div>
      <div className="model-compare-sort" role="group" aria-label="모델 비교 정렬">
        <button type="button" className={compareSort === "default" ? "is-active" : ""} onClick={() => onCompareSortChange("default")}>기본</button>
        <button type="button" className={compareSort === "price-asc" ? "is-active" : ""} onClick={() => onCompareSortChange("price-asc")}>요금 ↑</button>
        <button type="button" className={compareSort === "price-desc" ? "is-active" : ""} onClick={() => onCompareSortChange("price-desc")}>요금 ↓</button>
        <button type="button" className={compareSort === "power-asc" ? "is-active" : ""} onClick={() => onCompareSortChange("power-asc")}>전력 ↑</button>
        <button type="button" className={compareSort === "power-desc" ? "is-active" : ""} onClick={() => onCompareSortChange("power-desc")}>전력 ↓</button>
      </div>
      <div className="model-compare-grid">
        {sortedComparableProducts.map((product) => (
          <button type="button" key={product.id} className={`model-compare-card ${product.id === focusedProduct.id ? "is-current" : ""}`} onClick={() => { /* 부모가 focusProductId를 바꾸도록 콜백 필요 시 onSelectCompareProduct(product.id) 형태로 prop 추가할 것 — 없으면 이 카드 클릭시 아무 것도 안 하는 대신 최소한 렌더링은 원본과 동일하게 유지 */ }}>
            <span className="model-compare-image-wrap">
              <img src={product.image} alt="" />
              {product.badge && <b className={`model-badge badge-${product.badge === "베스트" ? "best" : "recommended"}`}>{product.badge}</b>}
            </span>
            <span>
              <small>{product.model}</small>
              <strong>{product.name}</strong>
              <em>{formatRentalPrice(product, term)}</em>
              {formatPower(product) && <small>소비전력 {formatPower(product)}</small>}
            </span>
            <span className="model-compare-details">
              <small>모델번호</small><b>{product.manufacturerModelNumber ?? "미등록"}</b>
              <small>설치 조건</small><b>{product.installationConditions ?? "상담 시 확인"}</b>
            </span>
            <i>{product.id === focusedProduct.id ? "현재" : "보기"}</i>
          </button>
        ))}
      </div>
    </section>
  )}
  {focusedProduct.room === "bathroom" && (
    <div className="bathroom-install-note">
      <span>
        <b>{focusedProduct.id === "bidet" ? "변기 일체형 위생 케어" : "세면·샤워 동선의 설치 제안"}</b>
        <small>{focusedProduct.id === "bidet" ? "현재 변기 위치에서 비데 케어를 검토하세요." : "현장 상담에서 배관·배수 환경을 확인해 주세요."}</small>
      </span>
    </div>
  )}
  <section className="option-section">
    <div className="option-heading"><span>01</span><h3>이용 기간</h3><small>약정 기준</small></div>
    <div className="option-grid">{terms.map((item) => <button key={item} className={term === item ? "active" : ""} onClick={() => onTermChange(item)}>{term === item && <Check size={13} />}{item}</button>)}</div>
  </section>
  <section className="option-section">
    <div className="option-heading"><span>02</span><h3>월 희망 가격대</h3><small>최대</small></div>
    <div className="option-grid">{budgets.map((item) => <button key={item} className={budget === item ? "active" : ""} onClick={() => onBudgetChange(item)}>{budget === item && <Check size={13} />}{item}</button>)}</div>
  </section>
  <button className={`selection-toggle ${isFocusedSelected ? "active" : ""}`} onClick={() => onToggleProduct(focusedProduct)}>
    {isFocusedSelected ? <><Check size={16} /> 플랜에서 선택 완료</> : <><Plus size={16} /> 플랜에 추가하기</>}
  </button>
</div>
```

(`model-compare-card`의 클릭 핸들러는 원본에서 `setFocusProductId(product.id)`를
불렀는데, 지금 구조에서는 `focusProductId` state가 `Home.tsx`에 있으므로 새
prop `onSelectCompareProduct: (id: string) => void`를 인터페이스에 추가하고
`Home.tsx`에서 `onSelectCompareProduct={setFocusProductId}`로 연결할 것 — 위
JSX 주석 부분을 `onClick={() => onSelectCompareProduct(product.id)}`로 채울 것.)

`aria-label="선택 제품 상세 정보"`는 유지, 최상단 `<aside>` 구조는 그대로 두고
그 안의 `panel-head`(이미 복원됨, 건드리지 말 것) 다음에 오는 내용만 위 구조로
교체.

### 5. `client/src/pages/Home.tsx` — 새 props 연결
`<ProductDetailPanel ... />` 호출부에 추가:
```tsx
budget={plan.budget}
onTermChange={plan.setTerm}
onBudgetChange={plan.setBudget}
products={products}
onSelectCompareProduct={setFocusProductId}
```

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- `--panel-x`/`--panel-y` 변수명이 CSS와 정확히 일치하는지 다시 한번 확인
  (`grep -n "panel-x\|panel-y" client/src/pages/HomeUx.css`로 실제 CSS가
  읽는 변수명 재확인 후 JS가 그거랑 정확히 같은 이름을 쓰는지 대조)
- Git 상태 확인 후 커밋, **그리고 이번엔 커밋 후 바로 `git push origin main`까지
  실행할 것**(사용자가 검수 후 바로 push까지 요청함)
