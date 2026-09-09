---
intent: 지갑 히어로 이미지에 720w/960w 중간 후보를 붙여 레티나 폰 다운로드를 327KB→109KB로 줄이고, 원본 1280w는 자산 게이트 예외로 등록해 게이트를 통과시킨다
risk: low
owns:
  - client/src/components/WalletArt.tsx
  - client/src/components/WalletArt.test.tsx
  - scripts/check-assets.mjs
verify: npm run check:assets && npm run check && npx vitest run
attempt: 1
open:
  - none
---

# 지갑 히어로 srcSet 확장 + 자산 게이트 예외 등록

이 파일은 **승인 완료된 지시**다. 되묻지 말고 바로 실행하라.

## 전제 (이미 완료됨 — 다시 하지 마라)

`client/public/brand/` 에 아래 두 파일이 **이미 생성되어 있다.** 재생성·재인코딩 금지.

| 파일 | 크기 | 용량 | pix_fmt |
|---|---|---|---|
| `wallet-front-720.webp` | 720×606 | 109.1 KB | yuva420p (알파 유지) |
| `wallet-front-960.webp` | 960×808 | 196.0 KB | yuva420p (알파 유지) |

원본 `wallet-front.webp` (1280×1077, 327.7 KB, yuva420p) 는 **절대 수정·재인코딩·덮어쓰기 금지.**
사장님 자산이고 화질 보존이 이 작업의 목적이다.

## 작업 1 — `client/src/components/WalletArt.tsx`

`<img>` 가 두 개 있다(zIndex 1 베이스, zIndex 30 플랩). **두 개 모두** srcSet 을 아래로 바꾼다.

바꾸기 전 (두 곳 동일):
```
srcSet="/brand/wallet-front-1x.webp 640w, /brand/wallet-front.webp 1280w"
```

바꾼 뒤 (두 곳 동일):
```
srcSet="/brand/wallet-front-1x.webp 640w, /brand/wallet-front-720.webp 720w, /brand/wallet-front-960.webp 960w, /brand/wallet-front.webp 1280w"
```

- **`sizes` 는 바꾸지 마라.** `(max-width: 640px) 92vw, 640px` 그대로 둔다.
- **`src` 폴백도 그대로** `/brand/wallet-front.webp` 로 둔다.
- 그 밖의 어떤 줄도 건드리지 마라 (zIndex, clipPath, className, 상수, 타입 전부 유지).

## 작업 2 — `scripts/check-assets.mjs` 에 경로 화이트리스트 추가

현재 `MAX_SIZE_BYTES = 200 * 1024` 라 원본 `brand/wallet-front.webp` (327.7KB) 하나 때문에 게이트가 FAIL 한다.

`MAX_SIZE_BYTES` 상수 아래에 예외 맵을 추가한다:
```js
// 히어로 지갑 원본(1280w)은 DPR3 폰·레티나 데스크톱에만 서빙된다.
// 폰 다운로드는 720w/960w 가 받아내므로 이 한 파일만 예외로 둔다.
// 예외는 무제한이 아니라 별도 상한(400KB)을 지킨다.
const EXCEPTIONS = new Map([["brand/wallet-front.webp", 400 * 1024]]);
```

`scanDir` 안의 크기 판정 로직을 아래 규칙대로 고친다:

1. `relPath` 는 반드시 **OS 경로 구분자에 안전하게** 정규화한다.
   `const relPath = path.relative(publicDir, fullPath).split(path.sep).join("/");`
   (윈도우는 `\`, 리눅스는 `/` 이므로 정규화 없이 비교하면 윈도우에서 예외가 안 걸린다.)
2. 그 파일이 `EXCEPTIONS` 에 있으면 **그 파일 전용 상한**(400KB)으로 판정한다.
   - 전용 상한 **이하**면 통과시키되, 다음 형식으로 **눈에 보이게 경고 출력**한다:
     `` console.warn(`⚠️  예외 허용: ${relPath} (${sizeKb} KB, 상한 400KB)`) ``
     (조용히 넘어가면 다음 사람이 예외의 존재를 모른다.)
   - 전용 상한도 **초과하면 여전히 violation 으로 push 해서 FAIL** 시킨다.
     이때 에러 줄에는 실제 적용된 상한(400KB)이 드러나야 한다.
3. `EXCEPTIONS` 에 없는 파일은 지금과 똑같이 `MAX_SIZE_BYTES` 로 판정한다.

**금지:**
- `MAX_SIZE_BYTES` 200KB 값을 올리지 마라. 전역 기준은 그대로다.
- `EXCEPTIONS` 에 `brand/wallet-front.webp` 외 **다른 파일을 추가하지 마라.**
- 상한 초과 시 그냥 통과시키는 구조로 만들지 마라 (예외에도 상한이 있다).

## 작업 3 — `client/src/components/WalletArt.test.tsx`

1. 먼저 파일 전체를 읽는다. 새 후보 2개 때문에 기존 단언이 깨지면 고친다.
   (현재 단언 중 `img[src*='wallet-front']` 개수 2개, zIndex, clipPath 등은 srcSet 변경과 무관하므로 그대로 통과할 것이다. 실제로 깨지는 게 있을 때만 고쳐라 — 멀쩡한 테스트를 바꾸지 마라.)
2. **새 단언을 추가한다**: WalletArt 렌더 결과의 `img[src*='wallet-front']` 두 개 각각의 `srcSet` 에
   **720w 후보와 960w 후보가 둘 다 존재**하는지 확인한다.
   최소한 아래 네 가지를 모두 확인할 것:
   - `/brand/wallet-front-720.webp 720w` 포함
   - `/brand/wallet-front-960.webp 960w` 포함
   - 640w(`wallet-front-1x.webp`)와 1280w(`wallet-front.webp`) 후보도 여전히 존재
   - `sizes` 가 `(max-width: 640px) 92vw, 640px` 로 유지됨
3. 기존 테스트를 삭제하거나 약화시키지 마라.

## 절대 건드리지 말 것 (다른 작업이 동시 수정 중)

`client/src/index.css`, `client/src/quality.css`,
`client/src/pages/Apply.tsx`, `client/src/pages/Strength.tsx`,
`client/src/pages/PartnerTools.tsx`, `client/src/pages/Home.tsx`,
`client/src/components/WalletCard.tsx`, `client/src/components/AssuranceBadges.tsx`,
`client/src/components/ConsentAccordion.tsx`,
`client/src/lib/consultationForm.ts`, `client/src/lib/attribution.ts`

그리고 저장소 루트의 `PLAN.md`, `.handoff-snapshot.json`, `_prod_batches/`,
`../customer-home/` 전체, `dist/` 전체도 손대지 마라.

## 검증

`partners-recruiting` 폴더에서 순서대로 실행하고 **출력 원문**을 보고에 붙인다:
```
npm run check:assets      # exit 0 (예외 경고 한 줄이 보여야 정상)
npm run check             # tsc --noEmit, 0 에러
npx vitest run            # 전부 통과
```

## 커밋

**커밋은 하지 마라.** 클로드가 검수 후 직접 커밋한다(다른 배치의 작업물이 워킹 트리에 섞여 있어
`git add -A` 를 쓰면 안 되기 때문이다). 작업만 마치고 검증 출력과 함께 보고하라.
