# 플랜 요약 다이얼로그 하단 버튼 잘림 수정 (모바일)

## 배경
사용자가 모바일에서 "플랜 검토"(`.summary-dialog`, `PlanSummaryDialog.tsx`)
다이얼로그를 열었을 때, 맨 아래 "통화 시간 선택하기" 버튼이 화면 끝에 거의
붙어서 잘려 보인다고 지적. 원인 후보:
1. `client/src/index.css`의 모바일 `.summary-dialog { max-height: min(760px,
   calc(100dvh - 28px)); overflow-y: auto; ... }`가 상하 여백을 28px로만
   잡아서 여유가 부족함.
2. 노치/제스처 바가 있는 기기의 `env(safe-area-inset-bottom)`을 전혀
   고려하지 않음(다른 일부 다이얼로그는 이미 이걸 쓰고 있는데
   `.summary-dialog`/`.consult-dialog`엔 없음).

## 작업 (`client/src/index.css`, 모바일 `@media (max-width: 700px)` 블록 안)
`.summary-dialog { max-height: min(760px, calc(100dvh - 28px)); overflow-y:
auto; touch-action: pan-y; }` 규칙을 아래로 교체:
```css
.summary-dialog { max-height: min(760px, calc(100dvh - 28px - env(safe-area-inset-bottom))); padding-bottom: calc(16px + env(safe-area-inset-bottom)); overflow-y: auto; touch-action: pan-y; }
```
(최대 높이 계산에 안전영역을 빼주고, 스크롤 가능한 콘텐츠 맨 아래에
안전영역+16px 여백을 추가해서 마지막 버튼이 항상 화면 안에 여유있게 보이게
할 것.)

같은 방식으로 `.consult-dialog`(요약 다이얼로그의 부모 컨테이너, 42번째 줄
근처)도 모바일에서 `padding-bottom`에 `env(safe-area-inset-bottom)`이
반영되는지 확인하고, 없으면 모바일 미디어쿼리 안에 `.consult-dialog {
padding-bottom: calc(29px + env(safe-area-inset-bottom)) !important; }` 추가
(기존 `padding: 29px !important;`는 그대로 두고 모바일에서만 하단 패딩을
덮어쓰는 식으로).

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
