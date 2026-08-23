# 씬 마커 aria-label/aria-pressed가 실제 동작과 안 맞는 문제 수정

## 배경
직전 작업(`PLAN_MARKER_CLICK_OPENS_NOT_ADDS.md`)에서 씬 마커
(`client/src/components/home/HomeTourStage.tsx` 135~143번째 줄)의
`onClick`을 "플랜 토글"에서 "상세 패널 열기"로 바꿨는데,
`aria-pressed={isSelected}`와
`aria-label={\`${product.name}: ${isSelected ? "선택 해제" : "렌탈 플랜에 담기"}\`}`는
그대로 남아있다. 이제 이 버튼을 눌러도 즉시 선택/해제되는 게 아니라 상세
패널이 열릴 뿐이므로, 스크린리더 사용자에게 "선택 해제"/"렌탈 플랜에
담기"라고 안내하는 건 실제 동작과 어긋난다.

## 작업 (`client/src/components/home/HomeTourStage.tsx`)
141~142번째 줄을 아래로 교체:
```tsx
aria-label={`${product.name} 상세 정보 보기${isSelected ? " (플랜에 담긴 제품)" : ""}`}
```
(`aria-pressed` 속성은 토글 버튼에만 쓰는 것이므로 완전히 제거할 것 — 이
버튼은 더 이상 토글 버튼이 아니라 "열기" 버튼이다.)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 스크린리더 없이도 되는 확인: 개발자 도구로 마커
  버튼의 접근성 트리(Accessibility 탭)를 열어서 `aria-pressed`가 더 이상
  없고 `aria-label`이 새 문구로 나오는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
