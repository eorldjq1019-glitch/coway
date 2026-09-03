# 글자크기(돋보기) 기능 최종 제거 — CSS zoom이 폼 레이아웃까지 깨뜨림

## 배경
`client/src/index.css`의 `.consult-dialog > *, .panel-content-interactive {
zoom: var(--dialog-text-scale, 1); }`(안전하게 다이얼로그/패널 콘텐츠에만
스코프했던 재구현)이 이번엔 `ConsultDialog`의 상담 신청 폼("이름", "연락처",
"추천인 코드" 입력 필드)의 레이아웃을 깨뜨리는 것으로 확인됨(스크린샷
확인 — 라벨과 입력창이 뒤섞여 배치됨). `.consult-form`은 `<form>` 요소로
`.consult-dialog`의 직계 자식이라 `zoom`이 걸리는 대상이고, 이 안에
`display: grid`로 구성된 라벨/입력 구조가 `zoom`과 상호작용하며
레이아웃이 깨진 것으로 판단됨.

이걸로 이 기능이 총 3번(마커/미니맵 좌표, 다이얼로그 높이 제한, 이제 폼
레이아웃) 서로 다른 영역을 깨뜨렸다. CSS `zoom`이 이 코드베이스의 px
기반·그리드 중심 레이아웃과 근본적으로 안 맞는 것으로 결론 내리고, 계속
땜질하는 대신 **customer-home에서 완전히 제거**한다.

`partners-recruiting`은 이 기능을 계속 유지한다(그쪽은 폼/그리드 구조가
다르고, 지금까지 문제 보고가 없었음 — 다만 혹시 모르니 이번엔 손대지
않고 그대로 둔다).

## 작업 (customer-home만 해당)

### 1. `client/src/index.css`
`.consult-dialog > *, .panel-content-interactive { zoom: var(--dialog-text-scale, 1); }`
줄을 완전히 삭제.

`.minimap-trigger` 규칙 근처의 `.text-size-control` 관련 CSS 규칙 5줄
(`.text-size-control { ... }`, `.text-size-control span { ... }`,
`.text-size-control button { ... }`, `.text-size-control button:disabled
{ ... }`, `.text-size-control button:not(:disabled):hover { ... }`)을
전부 삭제.

### 2. `client/src/pages/Home.tsx`
- `import { TextSizeControl } from "@/components/home/TextSizeControl";`
  줄 삭제.
- `.header-actions` 안의 `<TextSizeControl />` 렌더링 줄 삭제.

### 3. 더 이상 쓰이지 않는 파일 삭제
- `client/src/components/home/TextSizeControl.tsx` 삭제.
- `client/src/hooks/useTextScale.ts` 삭제.
  (grep으로 `TextSizeControl`/`useTextScale`/`dialog-text-scale`가
  customer-home 안 다른 곳에서 더 참조되지 않는지 확인 후 삭제.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과(삭제한 파일을
  참조하는 곳이 남아있으면 빌드가 실패하므로 누락 여부 확인 가능)
- 로컬 dev 서버에서: (1) 헤더에 글자크기 버튼이 사라졌는지, (2) 상담 신청
  다이얼로그를 열어서 "이름"/"연락처"/"추천인 코드" 입력 필드가 각각
  라벨 아래 한 줄씩 정상적으로 세로로 배치되는지, (3) 플랜 검토 다이얼로그
  등 다른 다이얼로그도 정상인지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
