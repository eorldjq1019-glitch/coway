# 헤더 로고를 새 이미지로 교체 + "홈페이지 방문하기" 링크를 실제 고객용 배포 URL로 변경

## 배경
사용자가 지정한 새 브랜드 로고 파일:
`C:\Users\cs376\OneDrive\바탕 화면\사업\코빌 사업자\코딩 웹앱\코웨이 특판앱\rental-home-images\03-brand\rental-guide-logo.png`
(확장자는 .png지만 실제 내용은 WebP, 1920x1920 정사각형, 알파 채널 있는 투명
배경 로고 — `file` 명령으로 확인됨).

같은 로고를 자매 프로젝트 `customer-home`에도 이미 적용 중이며(별도 작업),
그쪽은 `customer-home/client/public/manus-storage/rental-guide-logo.webp`
경로로 저장했다. **이 프로젝트(partners-recruiting)에도 동일한 파일을 같은
파일명으로 복사**해서 두 앱의 로고 에셋 경로를 통일할 것.

현재 이 프로젝트의 헤더 로고는 이미지가 아니라 **텍스트**다
(`.coway-logo` 클래스, "coway" + "파트너스" 두 글자 조합, 파란색
`#22a9df`). 아래 3개 파일에 완전히 동일한 마크업이 중복되어 있다(공용 Header
컴포넌트 없음, grep으로 확인됨):
- `client/src/pages/Home.tsx` 96번째 줄:
  `<a className="coway-logo" href="#top" aria-label="코웨이 파트너스 홈"><span>coway</span><small>파트너스</small></a>`
- `client/src/pages/Strength.tsx` 82번째 줄: 위와 동일(단, `href="/"`)
- `client/src/pages/Apply.tsx` 90번째 줄:
  `<span className="coway-logo"><span>coway</span><small>파트너스</small></span>`
  (이쪽은 `<a>`가 아니라 `<span>`이고 뒤로가기 버튼과 같이 있음 — 링크 기능
  없음, 구조 그대로 유지)

또한 `client/src/pages/Home.tsx` 170번째 줄의 "홈페이지 방문하기" 배너
버튼이 지금은 `href="https://www.coway.com/"`(코웨이 공식 홈페이지)로 걸려
있는데, 실제 배포된 고객용 렌탈 홈투어 앱
(`https://eorldjq1019-glitch-coway-4dsk.vercel.app/`)으로 바꿔야 한다.

## 작업

### 1. 로고 이미지 파일 복사
새 로고 파일을 `client/public/manus-storage/rental-guide-logo.webp`로
복사할 것(바이너리 그대로, 변환/리사이즈 없이 — 원본 경로는 위 배경 섹션
참고).

### 2. 헤더 로고를 이미지로 교체 (3개 파일 모두 동일하게)
`.coway-logo` 안의 `<span>coway</span>`를
`<img src="/manus-storage/rental-guide-logo.webp" alt="코웨이" className="coway-logo-mark" />`로
바꾸고, `<small>파트너스</small>`는 그대로 유지할 것 (즉 로고 이미지 +
"파트너스" 텍스트 라벨 조합이 됨). 3개 파일 각각의 기존 `href`/`aria-label`/
바깥 태그(`<a>` vs `<span>`) 구조는 절대 바꾸지 말고 안쪽의 `<span>coway</span>`
부분만 `<img>`로 교체할 것.

### 3. CSS 추가 (`client/src/index.css`, `.coway-logo` 규칙 근처, 28번째 줄 다음)
```css
.coway-logo-mark { height: 24px; width: auto; object-fit: contain; }
```
(헤더 높이 72px, 기존 텍스트 로고 font-size가 16px였던 것과 균형 맞춘 크기 —
`.coway-logo`의 `display: inline-flex; align-items: baseline;`은 이미지와는
어울리지 않으므로, `.coway-logo`에 `align-items: center;`를 추가해서
이미지와 "파트너스" 텍스트가 수직 중앙 정렬되게 할 것. 기존
`font-size`/`color` 등 다른 속성은 `<small>파트너스</small>`에 계속 적용되니
그대로 둘 것.)

### 4. "홈페이지 방문하기" 링크 변경
`client/src/pages/Home.tsx` 170번째 줄의
`<a href="https://www.coway.com/" target="_blank" rel="noreferrer" className="banner-button">`를
`<a href="https://eorldjq1019-glitch-coway-4dsk.vercel.app/" target="_blank" rel="noreferrer" className="banner-button">`로
변경. 나머지(문구, 아이콘 등)는 그대로 유지.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 소개(`/`), 특장점(`/strength`), 지원(`/apply`) 3개
  페이지 모두 헤더에 새 로고 이미지가 깨지지 않고 나오는지, "홈페이지
  방문하기" 버튼이 새 URL로 열리는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
