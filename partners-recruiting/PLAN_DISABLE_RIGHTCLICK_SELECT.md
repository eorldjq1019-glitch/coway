# 우클릭 메뉴 차단 + 텍스트 드래그/선택 차단 (partners-recruiting)

## 배경
customer-home과 동일한 요청 — 페이지 전체에서 우클릭(컨텍스트 메뉴)과
텍스트 드래그 선택을 막는다. 폼 입력 필드(`input`/`textarea`/
`[contenteditable]`)는 예외로 계속 허용할 것(상담 신청 폼 등에서 복사/
붙여넣기 필요).

## 작업

### 1. `client/src/main.tsx` 수정
파일 상단, `createRoot(...)` 호출 이전에 추가:
```ts
document.addEventListener("contextmenu", (event) => {
  const target = event.target as HTMLElement;
  if (target.closest("input, textarea, [contenteditable]")) return;
  event.preventDefault();
});
```

### 2. `client/src/index.css` 수정
`@layer base` 블록의 `body` 규칙 근처에 추가:
```css
body { user-select: none; -webkit-user-select: none; }
input, textarea, [contenteditable] { user-select: text; -webkit-user-select: text; }
```
(기존 `body` 규칙의 다른 속성은 그대로 두고 이 두 속성만 추가.)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 소개/특장점/지원 페이지 아무 데서나 우클릭했을 때
  브라우저 기본 메뉴가 안 뜨는지, (2) 텍스트 드래그 선택이 안 되는지,
  (3) 상담 신청 폼 입력 필드 안에서는 여전히 정상 작동하는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
