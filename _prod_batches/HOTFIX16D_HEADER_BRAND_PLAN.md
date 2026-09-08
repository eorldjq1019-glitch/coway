---
intent: 사장님 지시(2026-09-07 스크린샷) — 파트너스 헤더가 밋밋하다(10px 무지개 점 + 텍스트, 회색 탭, 글자 크기 컨트롤이 CTA보다 눈에 띔). 코웨이 CI 원형 로고(사장님 제공, 클로드가 32·64·128 webp로 partners public/brand에 배치)를 넣고 브랜드감 있게 다듬는다. "본문으로 바로가기" 링크는 16-C에서 숨김 처리(로고 클릭이 홈=본문)
risk: low
owns:
  - partners-recruiting/client/src/components/SiteHeader.tsx
  - partners-recruiting/client/src/components/SiteHeader.test.tsx
  - partners-recruiting/client/src/components/TextSizeControl.tsx
  - partners-recruiting/client/src/tokens.portrait.css
  - partners-recruiting/client/src/index.css
  - partners-recruiting/client/index.html
  - _prod_batches/HOTFIX16-D/**
verify: cd partners-recruiting && node ../customer-home/scripts/check-artifacts.mjs HOTFIX16-D && npm test && npm run build && python ../_prod_batches/HOTFIX16-D/check_header.py
attempt: 1
prior_failure:
  - none
open:
  - none
---

# HOTFIX16-D — 파트너스 헤더 브랜드 리디자인 (2026-09-07)

## 자산(이미 존재, 수정 금지)
`partners-recruiting/client/public/brand/coway-logo-circle-{32,64,128}.webp` — 코웨이 CI 원형(#0aa5e3 원 + 흰 wordmark), 알파 배경. sha256 접두: 32=f70ce7f3c944, 64=178cc62b530a, 128=4cf731db07a2. 다른 로고 생성·다운로드 금지.

## 디자인 결정(클로드 확정, 선택지 없음) — ui-ux-pro-max 점검 기준 반영
1. **컨테이너**: 높이 56→**60px**(모바일 56 유지), `rounded-[30px]`, 배경 `rgba(255,255,255,.82)` + `backdrop-filter: blur(14px) saturate(1.4)`(`-webkit-` 포함), 테두리 1px `rgba(8,48,76,.08)`, 그림자 `--shadow-md`. 스크롤 40px 이상이면(`useEffect` scroll 리스너, cleanup 필수) 배경 `.94`·그림자 강화 클래스 토글. `prefers-reduced-transparency`/`backdrop-filter` 미지원 시 흰 배경 폴백(`@supports not`).
2. **브랜드 블록(좌)**: `<img src="/brand/coway-logo-circle-64.webp" srcSet="…-32.webp 1x, …-64.webp 2x, …-128.webp 4x" width=32 height=32 alt="코웨이">` + 세로 구분선(1px, 16px 높이, `rgba(8,48,76,.15)`) + 2줄 워드마크: 위 "코웨이 파트너스" 15px/700 `#08304c`, 아래 "공식 대리점 세일즈 파트너" 10.5px/500 `#5b7083`(모바일 `<360px`는 아래 줄 숨김). 기존 `.rainbow-mark` 점은 삭제하지 말고 **워드마크 우측 상단 4px 점**으로 축소해 브랜드 악센트로 유지(무지개 CTA와 톤 일치). 전체가 홈 링크(`aria-label` 유지). 로고는 `loading="eager"`, `decoding="async"`, CLS 방지 width/height 고정.
3. **탭(중앙)**: pill 그룹 배경 `#f1f5f9`, 선택 탭 흰 배경 + `--shadow-subtle` + `#08304c`, 비선택 `#5b7083`(대비 4.5:1 이상 — `#797979`는 대비 미달이라 사용 금지). 탭 폰트 13px/600, 패딩 `px-3.5 py-2`(터치 44px 확보 위해 `min-h-[36px]` + 그룹 여백). 선택 표시는 `layoutId` 없이 CSS만(모션 최소, 150ms).
4. **우측**: 글자 크기 컨트롤은 **아이콘 버튼 1개**로 접기(`Aa` 텍스트 버튼, 클릭 시 팝오버로 −/가/+ 노출, `aria-haspopup="true"`, 바깥 클릭·Esc로 닫힘, cleanup). "신청하기"는 텍스트 링크 → **레인보우 아웃라인 pill 버튼**(`rainbow-outline` 기존 클래스 재사용, 높이 36, `px-4`, 13px/700). `/apply`에서는 숨김 유지.
5. **모바일(<640)**: 로고+"코웨이 파트너스"(1줄) / 탭 2개 / 신청하기 pill. 글자 크기 컨트롤은 숨김(현행 유지). 가로 375에서 넘침 없음(스크립트로 검사).
6. **파비콘/터치 아이콘**: `client/index.html`에 `<link rel="icon" href="/brand/coway-logo-circle-64.webp" type="image/webp">`, `apple-touch-icon`은 128. 기존 favicon 링크가 있으면 교체, 없으면 추가.
7. 접근성: 로고 img alt, 탭 `aria-current`, 포커스 링 `outline: 2px solid #26c0ff; outline-offset: 2px`(제거 금지), 모든 클릭 요소 `cursor-pointer`.
8. 테스트(`SiteHeader.test.tsx` 갱신): 로고 img src·alt, 스크롤 40px 후 클래스 토글, 글자 크기 팝오버 열기/Esc 닫기, `/apply`에서 신청 버튼 없음.

## 실측 게이트 `_prod_batches/HOTFIX16-D/check_header.py`(Playwright `channel="chrome"`, `vite preview --port 4181` 자체 기동·종료)
375×812·768×1024·1280×800에서: 헤더 `nav` 높이 56~60, 자식 요소가 `nav` rect 밖으로 넘치지 않음(`scrollWidth <= clientWidth`), 로고 `naturalWidth > 0`, 탭 비선택 텍스트 색 대비 ≥ 4.5(색 계산 스크립트 내장), 신청하기 버튼 높이 ≥ 36. 스크린샷 3장 → `_prod_batches/HOTFIX16-D/shots/`. 실패 시 exit 1.

## 규칙
재해석 금지. push 금지. 세컨드브레인 접근 금지. 대화형 명령 금지. 테스트 삭제·약화 금지. 목업 스크린샷 금지. 라우팅·트래킹 로직 변경 금지. 커밋 1개 `HOTFIX16-D: 파트너스 헤더 브랜드 리디자인(코웨이 CI 로고·글래스 컨테이너·탭·CTA pill·파비콘)`. REPORT 원문(check_header.py 출력 포함).
