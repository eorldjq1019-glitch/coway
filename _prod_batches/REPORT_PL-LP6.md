# REPORT PL-LP6 — 세컨드잡 아이콘·공유 썸네일·설명 문구 장팀장렌탈

- **작업 일시**: 2026-10-31
- **커밋 의도**: 세컨드잡 사이트의 브라우저 아이콘·홈 화면 추가 아이콘(장팀장렌탈 브랜드 '장' 아이콘)과 카톡·SNS 공유 썸네일(og-jtj.jpg)·설명 문구(장팀장렌탈 세컨드잡) 교체 완료.

## 1. 생성된 이미지 파일 및 해상도·크기

| 파일 경로 | 해상도 | 크기 | 용량 제한(200KB) 준수 |
|---|---|---|---|
| `partners-recruiting/client/public/og-jtj.jpg` | 960 × 504 | 56,976 bytes (55.64 KB) | ✅ PASS (200KB 이하) |
| `partners-recruiting/client/public/brand/jtj-icon-128.png` | 128 × 128 | 3,372 bytes (3.29 KB) | ✅ PASS (200KB 이하) |
| `partners-recruiting/client/public/brand/jtj-icon-64.png` | 64 × 64 | 1,564 bytes (1.53 KB) | ✅ PASS (200KB 이하) |
| `partners-recruiting/client/public/brand/jtj-icon-32.png` | 32 × 32 | 833 bytes (0.81 KB) | ✅ PASS (200KB 이하) |

- **썸네일 내용 검증**: 원본 `og.html`을 Playwright로 렌더링 후 스크린샷 캡처. "약정 끝난 정수기, 소개만 해도 수수료" 카피 문구, 로고, 인물 사진이 포함된 960×504 레이아웃 정상 생성 확인.

## 2. 변경된 파일 목록 및 주요 변경 사항

- `partners-recruiting/client/index.html`:
  - `meta[name="description"]` 및 `meta[property="og:description"]` 문구 갱신
  - `meta[property="og:image"]` 경로를 `/og-jtj.jpg`로 교체
  - `link[rel="icon"]`을 `/brand/jtj-icon-64.png` (type="image/png")로 교체
  - `link[rel="apple-touch-icon"]`을 `/brand/jtj-icon-128.png`로 교체
  - `application/ld+json` Organization `name`을 `장팀장렌탈`로 변경
- `partners-recruiting/scripts/build-route-heads.mjs`:
  - `og:image` 및 `twitter:image`를 `${siteUrl}/og-jtj.jpg`로 변경
  - `og:site_name`을 `장팀장렌탈`로 변경
- `partners-recruiting/shared/routeHeads.ts`:
  - 루트 경로 `/` description 문구 갱신
- `partners-recruiting/scripts/build-route-heads.test.mjs`:
  - 단언 대상 og:image, og:site_name, twitter:image, Organization name을 새 값으로 갱신
- `partners-recruiting/server/routeHeads.c4.test.ts`:
  - 테스트 픽스처 HTML 내 `og:image`를 `/og-jtj.jpg`로 갱신

## 3. dist/public/index.html og 메타 태그 추출 결과

```html
<meta property="og:type" content="website"
<meta property="og:locale" content="ko_KR"
<meta property="og:title" content="장팀장렌탈 | 가전렌탈 세컨드잡"
<meta property="og:description" content="약정 끝난 정수기, 소개만 해도 수수료. 가입비·교육비 0원, 출퇴근·의무 실적 없는 장팀장렌탈 가전렌탈 세컨드잡 활동 안내와 상담 신청."
<meta property="og:image" content="https://good.cowaygoodlife.kr/og-jtj.jpg"
<meta property="og:url" content="https://good.cowaygoodlife.kr/"
<meta property="og:site_name" content="장팀장렌탈"
```

## 4. verify 결과

실행 명령: `cd partners-recruiting && npm run check && npm run harness && npm test && npm run build` (Exit code: 0)

하네스 요약:
```
============================================================
🛡️  [PARTNERS PLATFORM] 검증 하네스 (Verification Harness)
============================================================

  ✅ PASS : 1. typecheck (3.11s)
  ✅ PASS : 2. fake-fallback (0.68s)
  ✅ PASS : 3. i18n (0.71s)
  ✅ PASS : 4. assets (0.48s)
  ✅ PASS : 5. prebuild-test (0.97s)
  ✅ PASS : 6. build (6.50s)
  ✅ PASS : 7. brand (0.43s)
  ✅ PASS : 8. test (38.77s)
  ✅ PASS : 9. line-guard (0.09s) - 200줄 초과 파일 1개 / baseline 1개 이하 준수
  ✅ PASS : 10. audit (1.63s) - high 0건, critical 0건 (총 0건 / baseline 0건 이하 준수)
  ✅ PASS : 11. node-engines (0.13s)

------------------------------------------------------------
📊  검증 결과: 총 11개 게이트 중 11개 통과 / 0개 실패 (소요 시간: 53.51초)
------------------------------------------------------------
🎉  [검증 성공] 모든 검증 게이트를 100% 통과했습니다.
```

빌드 및 테스트 최종 요약:
```
 Test Files  138 passed (138)
      Tests  677 passed (677)

✓ built in 7.78s
  server-dist\index.js  80.2kb
[copy-dist] Mirrored local dist/public to local dist
✅ [build-jsonld] FAQ JSON-LD injected into dist/public/index.html
✅ [build-jsonld] FAQ JSON-LD injected into dist/index.html
✅ [build-route-heads] Built route heads for 10 routes.
check-public-artifacts: OK
```
