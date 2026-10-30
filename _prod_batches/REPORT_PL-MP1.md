# REPORT_PL-MP1 — 세컨드잡 사이트 Meta 픽셀(PageView + 신청 완료 Lead)

## 1. 수정한 파일 목록 (`owns` 대조)
- `partners-recruiting/client/public/meta-pixel-init.js`: 신규 생성 (Meta Pixel 초기화 및 중복 방지 플래그, PageView 1회 전송)
- `partners-recruiting/client/index.html`: head에 `/meta-pixel-init.js` 스크립트 추가 및 body 직후 noscript 픽셀 fallback 태그 삽입
- `partners-recruiting/vercel.json`: Content-Security-Policy의 `script-src`에 `https://connect.facebook.net`, `connect-src`에 `https://www.facebook.com https://connect.facebook.net` 추가
- `partners-recruiting/server/vercelConfig.test.ts`: Meta Pixel 도메인 CSP 허용 여부 단언 테스트 추가
- `partners-recruiting/client/src/lib/metaPixel.ts`: 신규 생성 (`metaPageView`, `metaLead` 헬퍼 함수 구현)
- `partners-recruiting/client/src/lib/metaPixel.test.ts`: 신규 생성 (단위 테스트 4종 작성)
- `partners-recruiting/client/src/lib/ga4.ts`: `gaPageView` 및 `gaLead` 호출 시 `metaPageView()`, `metaLead()` 연동
- `_prod_batches/REPORT_PL-MP1.md`: 보고서 작성

## 2. dist 빌드 산출물 확인
- `partners-recruiting/dist/public/index.html` 내 `meta-pixel-init.js` 포함 1건 확인:
```html
partners-recruiting\dist\public\index.html:126:    <script src="/meta-pixel-init.js"></script>
```

## 3. 시험 결과
- 단위 시험 (`client/src/lib/metaPixel.test.ts`, `client/src/lib/ga4.test.ts`, `server/vercelConfig.test.ts`):
```text
Test Files  4 passed (4)
Tests  30 passed (30)
Duration  1.11s
```

## 4. verify 명령 실행 결과 (`cd partners-recruiting && npm run check && npm run harness && npm test && npm run build`)
- Exit Code: `0`
- 검증 게이트 11개 전체 100% PASS:
```text
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (3.16s)
  ✅ PASS : 2. fake-fallback (0.68s)
  ✅ PASS : 3. i18n (0.62s)
  ✅ PASS : 4. assets (0.44s)
  ✅ PASS : 5. prebuild-test (0.79s)
  ✅ PASS : 6. build (6.30s)
  ✅ PASS : 7. brand (0.47s)
  ✅ PASS : 8. test (26.44s)
  ✅ PASS : 9. line-guard (0.04s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.34s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.09s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 40.38초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

- 전체 Vitest 테스트 126개 파일 614개 테스트 전건 통과:
```text
Test Files  126 passed (126)
Tests  614 passed (614)
Duration  24.25s
```

- 프로덕션 빌드 완료 끝 30줄:
```text
../dist/public/assets/index-ZI_akJqN.js                24.62 kB │ gzip:   8.61 kB
../dist/public/assets/Home-VlOvzuF_.js                 30.63 kB │ gzip:   9.55 kB
../dist/public/assets/vendor-data-B-8kCcWD.js          98.36 kB │ gzip:  27.17 kB
../dist/public/assets/HeroScrollSequence-Dvl0Hpr8.js  177.00 kB │ gzip:  35.28 kB
../dist/public/assets/vendor-BpARqS9_.js              401.86 kB │ gzip: 127.98 kB
✓ built in 4.88s

  server-dist\index.js  78.8kb

Done in 18ms
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```

## 5. 범위 밖 / 처리하지 않은 항목
- 없음 (모든 항목 완료)
