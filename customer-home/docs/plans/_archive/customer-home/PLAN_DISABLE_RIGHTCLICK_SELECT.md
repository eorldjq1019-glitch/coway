# 우클릭 메뉴 차단 + 텍스트 드래그/선택 차단 (customer-home)

## 배경
사용자가 페이지 전체에서 우클릭(컨텍스트 메뉴)과 텍스트 드래그 선택을 막고
싶어 함. 단, 폼 입력 필드(`input`/`textarea`/`[contenteditable]`)는 사용자가
값을 복사/붙여넣기 해야 하므로 예외로 계속 허용할 것(전화번호, 이름 등
직접 타이핑하거나 붙여넣는 필드).

## 작업

### 1. `client/src/main.tsx` 수정
파일 상단, `createRoot(...)` 호출 이전 어딘가에 아래 코드를 추가:
```ts
document.addEventListener("contextmenu", (event) => {
  const target = event.target as HTMLElement;
  if (target.closest("input, textarea, [contenteditable]")) return;
  event.preventDefault();
});
```
(폼 필드 안에서는 우클릭 붙여넣기 등을 위해 예외 처리.)

### 2. `client/src/index.css` 수정
`@layer base` 블록의 `body` 규칙 근처(또는 그 바로 다음 줄)에 추가:
```css
body { user-select: none; -webkit-user-select: none; }
input, textarea, [contenteditable] { user-select: text; -webkit-user-select: text; }
```
(이미 `body` 셀렉터가 `@layer base { ... body { margin: 0; ... } ...}` 안에
있으므로, 새 규칙은 그 `@layer base` 블록 밖에 별도로 추가하거나 기존 body
규칙에 `user-select: none; -webkit-user-select: none;`을 이어 붙여도 됨 —
기존 스타일 값은 건드리지 말고 추가만 할 것.)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 페이지 아무 데서나 우클릭했을 때 브라우저 기본
  메뉴가 안 뜨는지, (2) 텍스트를 마우스로 드래그해도 선택이 안 되는지,
  (3) 상담 신청 폼 등 입력 필드 안에서는 여전히 우클릭 붙여넣기와 텍스트
  선택이 되는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
