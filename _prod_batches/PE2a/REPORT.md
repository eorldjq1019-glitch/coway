# PE2a Production Batch Report: 파트너스 Portrait 토큰·폰트·셸

- **배치**: PE2a
- **일시**: 2026-09-05
- **상태**: 완료 (PASS)

---

## 1. 구현 내역

1. **디자인 토큰 & CSS 아키텍처**
   - `partners-recruiting/client/src/tokens.portrait.css`: Portrait 토큰 (Ink `#08304c`, 순백 캔버스 `#ffffff`, 라운드 24/28/16, `--shadow-md`, `--shadow-subtle`, 레인보우 그라데이션) 신설.
   - `partners-recruiting/client/src/index.css`: `@import "./tokens.portrait.css"`, 760px 고정폭 폐기(`.page` max 1200px), 시안 블루 hex 전면 제거.
   - `partners-recruiting/client/src/quality.css`: 포커스 링 `#08304c` 2px 적용 및 스켈레톤/저니/상태 카드 잉크/파스텔화.

2. **폰트 셀프호스팅**
   - `pretendard` & `@fontsource/plus-jakarta-sans` 패키지 설치 (`--legacy-peer-deps`).
   - `partners-recruiting/scripts/copy-fonts.mjs` 생성: `PretendardVariable.woff2` 및 `plus-jakarta-sans-latin-600-normal.woff2`를 `client/public/fonts/`로 복사.
   - 레거시 `ChosunGu` 디렉토리 삭제 및 `index.html` 내 Google Fonts 외부 링크 제거, preload 태그 배치.

3. **셸 컴포넌트**
   - `partners-recruiting/client/src/components/SiteHeader.tsx`: 플로팅 필 내비게이션 (1168px 컨테이너, 10px 레인보우 마크, 탭 칩 `aria-current="page"`, TextSizeControl, 신청하기 링크).
   - `partners-recruiting/client/src/components/ConsultBar.tsx`: 하단 고정 알약 바 (IntersectionObserver 연동, 히어로 CTA 화면 노출 시 숨김).
   - `partners-recruiting/client/src/App.tsx`: SiteHeader 전역 배치 및 ConsultBar (/apply 라우트 제외) 마운트.

4. **검증 테스트**
   - `partners-recruiting/client/src/styles.portrait.test.ts`: 시안 hex 0건, 레인보우 스펙트럼 3개 셀렉터 제한, ChosunGu/googleapis 0건, 760px 0건, 그림자 투명도 8% 이하, 오렌지 hex 스코프 검증 (6/6 PASS).
   - `partners-recruiting/client/src/components/SiteHeader.test.tsx`: /apply 링크 존재 및 탭 aria-current="page" 검증 (2/2 PASS).

---

## 2. 검증 결과

### (1) `npm run check && npm test`
```
> partner-growth-studio@1.0.0 check
> tsc --noEmit

> partner-growth-studio@1.0.0 test
> npm run check:assets && vitest run

✅ [check-assets] All public images are within the 200KB limit.

 RUN  v2.1.9 C:/Users/cs376/안티그래비티/코웨이/partners-recruiting

 Test Files  24 passed (24)
      Tests  80 passed (80)
   Duration  4.32s
```

### (2) `node customer-home/scripts/check-artifacts.mjs PE2a`
- 대상 파일 및 정적 무결성 체크 완료
