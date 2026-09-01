---
intent: 스크린리더가 외국어 페이지에서 한국어를 읽는 접근성 갭을 없앤다
risk: medium
owns:
  - customer-home/client/src/locales/**
  - customer-home/client/src/components/home/**
  - customer-home/client/src/components/common/**
  - customer-home/client/src/pages/Home.tsx
  - customer-home/client/src/pages/CustomerPortal.tsx
  - customer-home/scripts/harness/baseline.json
verify: cd customer-home && npm run check && npm run harness
attempt: 1
prior_failure: []
open:
  - none
---

# 다국어 B5 — `aria-label` / `alt` 접근성 텍스트 (마지막 추출 배치)

B1~B4 에서 **의도적으로 이월**해 둔 항목이다. 누락이 아니라 연기였고, 이제 처리한다.

## 왜 필요한가

화면에 보이는 문구는 8개 언어로 다 옮겼지만, **`aria-label` 과 `alt` 는 한국어로 남아 있다.**
베트남어 페이지를 스크린리더로 읽으면 버튼 설명만 한국어로 나온다.
**시각장애 사용자에게는 이 부분이 화면 텍스트와 동등한 비중**이다.

## 대상 — 실측 34건

```
 9  ProductDetailPanel.tsx          2  ShowroomHudCard.tsx
 4  ShowroomRealsceneView.tsx       2  ShowroomBottomApplianceBar.tsx
 3  TextSizeControl.tsx             2  HomeMinimap.tsx
 3  HomeTourStage.tsx               1  ShowroomFloorplanView / PlanSummaryDialog /
                                       PlanShareDialog / MobileProductModelSheet /
                                       MobileCartSheet
```

**관리자 화면(`components/admin/**`, `pages/Admin*`)은 제외한다.** 한국어 전용이다.

## 작업 방식 — B1~B4 와 동일

1. `aria-label="..."` / `alt="..."` 의 한국어를 `a11y.*` 네임스페이스 키로 `ko.json` 에 추가
2. 호출부를 `aria-label={t("a11y.xxx")}` 로 교체
3. **나머지 7개 언어도 전부 채운다.** `ko.json` 에만 넣으면 폴백으로 한국어가 나가
   지금과 똑같은 상태가 된다. 이번 작업의 목적이 사라진다.

### 키 네임스페이스

**`a11y.*` 로 분리하라.** 화면 카피와 섞지 마라.
접근성 문구는 나중에 별도로 감수·점검할 대상이라 골라낼 수 있어야 한다.

```
a11y.productPanel.zoomIn
a11y.textSize.increase
a11y.minimap.title
```

### 동적 값이 섞인 경우

`` aria-label={`${product.name} 삭제`} `` 같은 형태는 **보간으로** 옮겨라.
```
"a11y.cart.removeItem": "{name} 삭제"
→ t("a11y.cart.removeItem", { name: product.name })
```
**제품명은 `resolveProductText(product, lang, "name")` 로 얻어 넘겨라.**
그래야 베트남어 페이지에서 제품명까지 번역된 상태로 읽힌다.

### 번역 규칙

- **간결한 동작 설명**으로 옮겨라. 마케팅 문구가 아니다.
  `"제품 설계 보드 확대"` → `"Zoom in product board"` (O) / 장식적 표현 (X)
- 플레이스홀더·브랜드명·단위 보존은 앞 배치와 동일
- `alt=""`(장식 이미지의 빈 alt)는 **그대로 두라.** 의도적으로 비운 것이다.

## 하지 말 것 — 단, 이건 해도 된다

- **하지 마라**: `alt=""` 를 채우는 것. 장식 이미지는 빈 alt 가 정답이다.
- **하지 마라**: 관리자 화면의 `aria-label` 번역.
- **하지 마라**: `legal.*` 값 수정.
- **하지 마라**: `server/**`, `useI18n.ts`, `resolveProductText.ts` 수정.
  → **단, `resolveProductText` 를 import 해 제품명을 얻는 것은 해도 된다.** 위 §동적 값 참조.
- **하지 마라**: `git push`. 커밋까지만 한다.

## 완료 조건

1. `npm run check` → tsc 0 errors
2. `npm run harness` → **14개 게이트 전건 PASS, Exit 0**

3. **🔴 고객용 한글 `aria-label`/`alt` 0건**:
   ```bash
   grep -rhoP '(aria-label|alt)="[^"]*[가-힣][^"]*"' client/src/components/home client/src/components/common client/src/pages/Home.tsx client/src/pages/CustomerPortal.tsx
   ```
   → **출력 없음.** 남아 있으면 그 줄과 이유를 적을 것.

4. **8개 언어 키 집합 일치 + 플레이스홀더 보존 + 한글 잔존 0**:
   ```bash
   node -e "
   const ko=require('./client/src/locales/ko.json');
   for(const L of ['en','ms','id','th','vi','zh','ja']){const d=require('./client/src/locales/'+L+'.json');
   const miss=Object.keys(ko).filter(k=>!(k in d)).length, extra=Object.keys(d).filter(k=>!(k in ko)).length;
   const bad=Object.keys(d).filter(k=>{const a=(String(ko[k]||'').match(/\{\w+\}/g)||[]).sort().join(',');const b=(String(d[k]).match(/\{\w+\}/g)||[]).sort().join(',');return a!==b;}).length;
   const kor=Object.entries(d).filter(([,v])=>/[가-힣]/.test(String(v))).length;
   console.log(L,'누락',miss,'초과',extra,'불일치',bad,'한글',kor);}"
   ```
   → 모든 언어 **전부 0**

5. **`a11y.*` 키 수 보고** — 34건 근처여야 한다. 크게 적으면 놓친 것이다.

6. **정적 키 게이트 유지**: `node scripts/check-i18n.mjs` → 코드→사전 누락 **0**

7. `git status --short` → `owns` 밖 파일이 없을 것. **커밋 금지.**
