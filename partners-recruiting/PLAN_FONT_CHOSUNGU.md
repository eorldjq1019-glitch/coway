> `status:` 폐기 — 2026-10-05 클로드·코덱스·안티 합의로 현행 Pretendard Variable + Plus Jakarta Sans 유지(사장님이 준 Portrait DESIGN.md 규격, 50~60대 모바일 가독성, 추가 비용 0). 이 계획은 Portrait 규격 이전에 작성됐다.

# 파트너스 앱 전체 폰트를 COBIL-ONE의 ChosunGu로 교체

## 배경
customer-home 관리자 페이지에 이미 적용 중인 것과 동일한 작업을 이
partners-recruiting 프로젝트 전체에도 적용한다. 코빌원(COBIL-ONE)의 `MY-DB`
프로젝트가 쓰는 폰트는 **ChosunGu**
(원본 파일: `C:\Users\cs376\안티그래비티\코빌원\MY-DB\public\fonts\ChosunGu\ChosunGu.ttf`).

이 프로젝트는 현재 `client/src/index.css` 19번째 줄
`body { margin: 0; min-width: 320px; background: #eeeeee; color: #151515;
font-family: "Noto Sans KR", sans-serif; word-break: keep-all; }`로 전체 앱의
기본 폰트를 지정하고, `client/index.html` 13~15번째 줄에서 구글 폰트 "Noto
Sans KR"을 `<link>`로 불러온다. Georgia나 다른 하드코딩 헤딩 폰트는 grep
결과 이 프로젝트엔 없음(확인됨) — customer-home과 달리 헤딩 폰트 별도 교체
작업은 필요 없다.

## 작업

### 1. 폰트 파일 복사
`C:\Users\cs376\안티그래비티\코빌원\MY-DB\public\fonts\ChosunGu\ChosunGu.ttf`를
`partners-recruiting/client/public/fonts/ChosunGu/ChosunGu.ttf`로 복사(바이너리
그대로).

### 2. `@font-face` 선언 추가 (`client/src/index.css` 최상단, 기존 `body`
규칙보다 앞)
```css
@font-face {
  font-family: 'ChosunGu';
  src: url('/fonts/ChosunGu/ChosunGu.ttf') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}
```

### 3. `body` font-family 교체 (`client/src/index.css` 19번째 줄)
`font-family: "Noto Sans KR", sans-serif;`를
`font-family: 'ChosunGu', "Noto Sans KR", sans-serif;`로 바꿀 것 (ChosunGu를
1순위로, 기존 Noto Sans KR은 ChosunGu가 커버 못 하는 글자를 위한 폴백으로
그대로 남겨둠 — `margin`/`min-width`/`background`/`color`/`word-break` 등
나머지 속성은 그대로 유지).

### 4. Google Fonts `<link>` 정리 여부
`client/index.html`의 Noto Sans KR `<link>` 태그(13~15번째 줄)는 폴백으로
계속 쓰이므로 **삭제하지 말고 그대로 둘 것** — 과도한 범위 확장 금지.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 소개(`/`), 특장점(`/strength`), 지원(`/apply`) 페이지
  모두에서 폰트가 ChosunGu로 바뀌어 보이는지, 개발자 도구 Computed 탭에서
  `font-family` 첫 값이 ChosunGu인지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
