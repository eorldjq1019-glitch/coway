# 모델 비교 카드를 아코디언 방식으로 변경 — 평소엔 사진+이름만, 클릭하면 그 자리에서 펼쳐져 상세 스펙 표시

## 배경
`client/src/components/home/ProductDetailPanel.tsx`의 "같은 카테고리 모델
비교" 그리드(`model-compare-grid`)가 지금은 카드마다 사진+이름+가격+
소비전력+모델번호+설치조건까지 **항상 한 번에** 다 보여주고, 클릭하면
`onSelectCompareProduct(product.id)`가 호출돼서 **패널 전체가 그 모델로
전환**된다.

사용자가 원하는 것: 평소엔 카드에 **사진+이름만** 간단히 보이고, 카드를
클릭하면 **그 카드가 리스트 안에서 그 자리에 펼쳐지며** 상세 스펙(소비전력,
모델번호, 설치조건, 설명)을 보여준다(아코디언). 패널 전체를 그 모델로
전환하는 기존 동작은 유지하되, 펼쳐진 카드 안의 **별도 버튼**으로만
실행되게 한다(클릭 한 번으로 전환+확장이 동시에 일어나지 않게 분리).

## 작업

### 1. `client/src/components/home/ProductDetailPanel.tsx` 수정

`ChevronDown` import 추가(1번째 줄 lucide-react import 목록에):
```ts
import { ArrowUpRight, Check, ChevronDown, GripVertical, House, Maximize2, Minimize2, Plus, RotateCcw, Sparkles, X } from "lucide-react";
```

컴포넌트 함수 맨 위(`if (!focusedProduct) return null;` 다음)에 상태 추가:
```ts
const [expandedCompareId, setExpandedCompareId] = useState<string | null>(null);
```
(파일 최상단 React import에 `useState`가 없으면 `import React, { useState, type CSSProperties } from "react";`로 추가.)

기존 `model-compare-grid` 안의 `.map()` 블록(현재 `<button
type="button" key={product.id} className={\`model-compare-card
${product.id === focusedProduct.id ? "is-current" : ""}\`}
onClick={() => onSelectCompareProduct(product.id)}>...</button>` 전체)을
아래로 완전히 교체:
```tsx
{sortedComparableProducts.map((product) => {
  const isExpanded = expandedCompareId === product.id;
  return (
    <div key={product.id} className={`model-compare-card ${product.id === focusedProduct.id ? "is-current" : ""} ${isExpanded ? "is-expanded" : ""}`}>
      <button
        type="button"
        className="model-compare-card-header"
        onClick={() => setExpandedCompareId((current) => (current === product.id ? null : product.id))}
        aria-expanded={isExpanded}
      >
        <span className="model-compare-image-wrap">
          <img src={product.image} alt="" />
          {product.badge && <b className={`model-badge badge-${product.badge === "베스트" ? "best" : "recommended"}`}>{product.badge}</b>}
        </span>
        <span>
          <small>{product.model}</small>
          <strong>{product.name}</strong>
          <em>{formatRentalPrice(product, term)}</em>
        </span>
        <ChevronDown size={14} className="model-compare-chevron" />
      </button>
      {isExpanded && (
        <div className="model-compare-card-expanded">
          {formatPower(product) && <p><small>소비전력</small><b>{formatPower(product)}</b></p>}
          <p><small>모델번호</small><b>{product.manufacturerModelNumber ?? "미등록"}</b></p>
          <p><small>설치 조건</small><b>{product.installationConditions ?? "상담 시 확인"}</b></p>
          {product.description && <p className="model-compare-description">{product.description}</p>}
          <button type="button" className="model-compare-switch" onClick={() => onSelectCompareProduct(product.id)}>
            {product.id === focusedProduct.id ? "현재 보는 중인 제품" : "이 모델로 자세히 보기"} <ArrowUpRight size={13} />
          </button>
        </div>
      )}
    </div>
  );
})}
```
(기존에 `<button>` 하나였던 카드를 `<div>`(카드 컨테이너) 안에 `<button>`
(펼치기/접기 헤더) + 조건부 `<div>`(펼쳐진 상세, 그 안에 전환용
`<button>`)로 나눈 것 — HTML에서 버튼 안에 버튼을 못 넣으므로 이렇게
구조를 바꿔야 함.)

### 2. `client/src/pages/HomeUx.css` 수정

196번째 줄 근처의 기존
`.model-compare-card{display:grid;grid-template-columns:42px 1fr auto;align-items:center;gap:8px;width:100%;padding:7px;border:1px solid rgba(133,101,79,.18);background:rgba(255,250,244,.62);text-align:left;color:#493a31;cursor:pointer;transition:border-color .18s,background .18s,transform .18s}.model-compare-card:hover,.model-compare-card.is-current{border-color:#d46f3a;background:#fffaf4;transform:translateY(-1px)}.model-compare-card img{width:42px;height:42px;object-fit:contain;background:#eee7dc}.model-compare-card>span{display:grid;gap:2px;min-width:0}.model-compare-card small,.model-compare-card strong,.model-compare-card em{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.model-compare-card small{font-size:9px;color:#9c897b}.model-compare-card strong{font-size:11px}.model-compare-card em{font-size:10px;color:#a25a31;font-style:normal;font-weight:700}.model-compare-card i{font-size:9px;color:#a25a31;font-style:normal}`
를 아래로 교체(카드는 이제 `<div>`라서 `cursor:pointer`는 헤더 버튼으로
옮기고, 헤더를 3열 그리드로, 펼침 상세 블록과 전환 버튼 스타일을 새로
추가):
```css
.model-compare-card{border:1px solid rgba(133,101,79,.18);background:rgba(255,250,244,.62);transition:border-color .18s,background .18s}
.model-compare-card:hover,.model-compare-card.is-current{border-color:#d46f3a;background:#fffaf4}
.model-compare-card-header{display:grid;grid-template-columns:42px 1fr auto;align-items:center;gap:8px;width:100%;padding:7px;border:0;background:transparent;text-align:left;color:#493a31;cursor:pointer}
.model-compare-card img{width:42px;height:42px;object-fit:contain;background:#eee7dc}
.model-compare-card-header>span:nth-child(2){display:grid;gap:2px;min-width:0}
.model-compare-card small,.model-compare-card strong,.model-compare-card em{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.model-compare-card small{font-size:9px;color:#9c897b}
.model-compare-card strong{font-size:11px}
.model-compare-card em{font-size:10px;color:#a25a31;font-style:normal;font-weight:700}
.model-compare-chevron{color:#a25a31;transition:transform .18s ease}
.model-compare-card.is-expanded .model-compare-chevron{transform:rotate(180deg)}
.model-compare-card-expanded{display:grid;gap:6px;padding:0 10px 10px;border-top:1px solid rgba(133,101,79,.15)}
.model-compare-card-expanded p{display:flex;justify-content:space-between;gap:10px;margin:6px 0 0;font-size:10px}
.model-compare-card-expanded small{color:#9c897b}
.model-compare-card-expanded b{text-align:right;color:#493a31;font-weight:600}
.model-compare-description{display:block;color:#7c6a5b;font-size:10px;line-height:1.5;text-align:left!important}
.model-compare-switch{display:flex;align-items:center;justify-content:center;gap:5px;width:100%;margin-top:4px;border:1px solid #d46f3a;padding:7px;background:transparent;color:#a25a31;font-size:10px;font-weight:700}
.model-compare-switch:hover{background:#fdece0}
```

같은 파일 199번째 줄 근처, `.model-compare-filter` 규칙이 있는 줄에서
아래 부분을 찾아서 **완전히 제거**할 것(더 이상 필요 없는, 항상-보이는
4열 상세 컬럼 강제 규칙):
```css
.model-compare-card{grid-template-columns:42px minmax(0,1fr) minmax(86px,.72fr) auto}.model-compare-details{display:grid!important;gap:2px;padding-left:8px;border-left:1px solid rgba(133,101,79,.15)}.model-compare-details small{font-size:8px;color:#9c897b}.model-compare-details b{overflow:hidden;color:#5b4739;font-size:9px;line-height:1.25;text-overflow:ellipsis;white-space:nowrap}
```
(같은 줄의 `.model-compare-filter{...}`, `.model-compare-empty{...}`,
`@media(max-width:700px){...}` 부분은 그대로 유지 — 위에 인용한
`.model-compare-card`/`.model-compare-details` 관련 부분만 제거.
`@media(max-width:700px)` 블록 안에 있던
`.model-compare-details{display:none!important}`도 이제 그 클래스가
안 쓰이므로 같이 제거해도 되고, 남아있어도 어차피 매치 안 되니 무해함 —
제거 권장.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 같은 카테고리 모델이 여러 개인 제품 패널을 열어서
  모델 비교 리스트의 각 카드가 평소엔 사진+모델명+이름+가격만 보이는지,
  (2) 카드를 클릭하면 그 카드만 그 자리에서 펼쳐지며 소비전력/모델번호/
  설치조건이 나오는지, 다른 카드를 클릭하면 이전 것은 접히고 새 것만
  펼쳐지는지, (3) 펼쳐진 카드 안 "이 모델로 자세히 보기" 버튼을 눌러야만
  패널 전체가 그 모델로 전환되는지(카드 헤더 클릭만으로는 전환 안 되는지),
  (4) 모바일 폭(700px 이하)에서도 레이아웃이 안 깨지는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
