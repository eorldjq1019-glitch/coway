# 투어 화면의 글자크기(돋보기) 기능 롤백 — CSS zoom이 포인터 좌표를 깨뜨림

## 배경 (근본 원인 재확인)
직전 커�드(`c833af6`)에서 `.home-tour { zoom: 1; }`을 추가해서 포인터 좌표
버그를 고치려 했으나, 오히려 상황이 나빠졌다. 크로미움에서는 요소에 `zoom`
값을 지정하면(1이어도) 그 요소가 `position: fixed` 자식 요소들의 컨테이닝
블록(기준점)을 바꿔버린다 — 즉 `.tour-header`/`.rental-panel`/`.rental-planner`
같은 `position: fixed` 요소들이 원래 "브라우저 실제 뷰포트" 기준이어야
하는데 `.home-tour` 박스 기준으로 재계산되면서 위치가 완전히 어긋난다.
사용자 스크린샷에서 확인된 증상: 미니맵/마커/패널이 뷰포트 밖으로 튀거나
겹치거나 엉뚱한 곳에 렌더링됨.

**결론**: 이 투어 화면(`Home.tsx`)은 장면 마커, 패널 드래그/리사이즈,
장면 팬(pan), 미니맵 트리거·팝오버까지 포인터 좌표 계산이 여러 겹으로
얽혀 있어서, 전역 CSS `zoom` 기반 글자크기 조절 방식 자체가 이 화면과
근본적으로 호환되지 않는다(어떤 형태로 손봐도 유사한 부작용이 재발할
위험이 큼). 이번 작업은 이 화면에서 글자크기 기능을 **완전히 제거**하고
원래 상태로 되돌린다.

`partners-recruiting`은 `clientX`/`clientY`/`getBoundingClientRect` 같은
포인터 좌표 계산이 전혀 없는 것으로 이미 확인됐으므로(코드 전체 검색
결과 0건) 그쪽 글자크기 기능은 그대로 안전하게 유지한다 — 이 작업에서
`partners-recruiting`은 손대지 말 것.

## 작업 (customer-home만 해당)

### 1. `client/src/index.css`
- `.home-tour { position: relative; min-height: 100dvh; overflow: hidden; background: #27251f; color: #fff; isolation: isolate; zoom: 1; }`에서
  `zoom: 1;`만 제거해서 원래대로 되돌릴 것(나머지 속성은 그대로 유지).
- `.minimap-trigger` 규칙 근처에 있는 `.text-size-control` 관련 CSS 규칙
  4줄(`.text-size-control { ... }`, `.text-size-control span { ... }`,
  `.text-size-control button { ... }`, `.text-size-control button:disabled
  { ... }`, `.text-size-control button:not(:disabled):hover { ... }`)을
  전부 삭제할 것.

### 2. `client/src/pages/Home.tsx`
- `import { TextSizeControl } from "@/components/home/TextSizeControl";`
  줄 삭제.
- `.header-actions` 안의 `<TextSizeControl />` 렌더링 줄 삭제(미니맵과
  도움말 버튼 사이에 있음).

### 3. 더 이상 쓰이지 않는 파일 삭제
- `client/src/components/home/TextSizeControl.tsx` 삭제.
- `client/src/hooks/useTextScale.ts` 삭제.
  (grep으로 `TextSizeControl`/`useTextScale`가 customer-home 안 다른
  곳에서 더 참조되지 않는지 확인 후 삭제할 것 — 위 2번 작업 이후엔 아무
  데서도 안 쓰여야 정상.)

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과(삭제한 파일을
  참조하는 곳이 남아있으면 빌드가 실패하므로 이것으로 누락 여부 확인 가능)
- 로컬 dev 서버에서 투어 화면 헤더에 글자크기 버튼이 사라졌는지, 장면
  마커 클릭/드래그/미니맵이 예전처럼(이번 세션의 다른 수정사항들은 그대로
  유지된 채) 정상 작동하는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
