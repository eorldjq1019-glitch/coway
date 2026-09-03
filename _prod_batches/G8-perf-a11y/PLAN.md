---
intent: 8개 언어 사전을 전부 로드하고(285KB), 진입 번들 507KB에 청크 분할이 없으며, 씬 JPG 30MB가 WebP 없이 배포되고, 핀치 줌이 막혀 있고, 바텀시트에 dialog 접근성이 없다. 성능·접근성을 실사용 수준으로 올린다
risk: medium
owns:
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite.config.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/vite/chunks.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/i18n/useI18n.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/lib/i18n/loadLocale.ts
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/index.html
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/public/assets/**/*.webp
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/convert-webp.mjs
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/SceneImage.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/MobileCartSheet.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/MobileProductModelSheet.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/ShowroomRealsceneView.css
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/client/src/components/home/1an/ShowroomRealsceneView.tsx
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/package.json
  - C:/Users/cs376/안티그래비티/코웨이/customer-home/scripts/check-bundle-size.mjs
verify: cd "C:/Users/cs376/안티그래비티/코웨이/customer-home" && npm run build && node scripts/check-bundle-size.mjs && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - 우클릭 차단은 사장님 결정으로 유지
---

# G8 — 성능·접근성 (G4c·G5b 완료 후)

> 하네스는 마지막에 한 번만. `PROGRESS.md` 체크포인트. 두 번에 나눠도 된다(1~3 / 4~6).

## 사실(감사에서 확인)
- `client/src/lib/i18n/useI18n.ts:6-13` 8개 로케일 JSON 정적 import → `categoryMapping-*.js` 285KB. `vite.config.ts` `build`에 `manualChunks` 없음, 진입 청크 507KB.
- `client/public/assets` 30MB/74개, 씬 JPG 460~855KB, WebP 없음. `client/index.html` viewport `maximum-scale=1`(WCAG 1.4.4 위반). 외부 폰트 CSS 2개(jsdelivr Pretendard, Google Fonts) 렌더 블로킹.
- `MobileCartSheet.tsx:53-54`, `MobileProductModelSheet.tsx:100-101` div 바텀시트, `role="dialog"`·포커스 트랩·ESC 없음. `ShowroomRealsceneView.css:194-199` 화살표 36px. 1안 쇼룸에 `prefers-reduced-motion` 미적용. `main.tsx:78-82` 우클릭 차단(유지).

## 할 일
1. **로케일 동적 로드**: `loadLocale.ts` — `import(`../../locales/${lang}.json`)`(vite glob `import.meta.glob("../../locales/*.json")`)로 현재 언어만. `useI18n`은 ko를 기본 번들에 두고 나머지는 지연 로드, 로드 전엔 ko 폴백. 언어 셸(`/en/`)에서는 초기 언어를 즉시 로드.
2. **청크 분할**: `vite/chunks.ts` — `manualChunks`: `react`(react, react-dom, wouter), `trpc`(@trpc/*, @tanstack/*), `firebase`, `ui`(radix-ui/*, lucide-react). `vite.config.ts`는 import만. `scripts/check-bundle-size.mjs`: `dist/public/assets/index-*.js` gzip 전 ≤ 260KB, 로케일 청크가 언어별 분리돼 있으면 OK, 아니면 exit 1.
3. **폰트**: Pretendard·Plus Jakarta Sans를 `client/public/fonts/`에 self-host(woff2, 사용 weight만 400/500/600/700), `index.html`에서 CDN `<link>` 제거 → `<link rel="preload" as="font">` + `@font-face`(`font-display: swap`). 라이선스 파일 동봉(OFL).
4. **줌 허용**: `maximum-scale=1` 제거(`width=device-width, initial-scale=1`).
5. **WebP**: `scripts/convert-webp.mjs`(sharp가 devDependencies에 있으면 사용, 없으면 설치하지 말고 보고 후 이 항목 건너뜀) — `client/public/assets/scene_*.jpg` → 같은 이름 `.webp`(품질 82). `SceneImage.tsx`를 `<picture><source type="image/webp">` + jpg 폴백으로. 원본 jpg는 유지.
6. **접근성**: 두 바텀시트를 기존 shadcn `Sheet`(Radix Dialog) 기반으로 교체 — `role="dialog"`·`aria-modal`·포커스 트랩·ESC·배경 스크롤 잠금. 화살표 `.mobile-nav-arrow` 44×44px. `prefers-reduced-motion: reduce`에서 씬 전환 애니메이션 즉시 전환(CSS `@media` + JS 스와이프 애니메이션 duration 0).

## 하지 말 것
- 우클릭 차단 유지. 관리자·서버 수정 금지. **200줄 초과 금지**.

## 보고
빌드 후 진입 청크·로케일 청크 크기 표 / check 출력 / WebP 변환 수(또는 건너뜀 사유) / 하네스 마지막 6줄
