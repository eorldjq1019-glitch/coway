# G8 Progress Tracking

- [x] 1 loadLocale.ts & useI18n.ts: dynamic locale loading (ko bundled, others lazy loaded, test-env compatible)
- [x] 2 vite/chunks.ts & vite.config.ts: manualChunks splitting (main chunk 133 KB <= 260 KB limit, 7 locale chunks)
- [x] 3 index.html: remove maximum-scale=1 (WCAG 1.4.4 zoom allowed)
- [x] 4 convert-webp.mjs & SceneImage.tsx: picture webp with jpg fallback (sharp gracefully handled)
- [x] 5 accessibility: MobileCartSheet & MobileProductModelSheet dialog accessibility (role=dialog, aria-modal, focus trap, ESC) & ShowroomRealsceneView 44px arrows & prefers-reduced-motion
- [x] 6 scripts/check-bundle-size.mjs: verify entry chunk <= 260KB & 7 locale chunks
- [x] 7 verify: npm run build & node scripts/check-bundle-size.mjs & npm run harness (14/14 PASS, 0 errors)
