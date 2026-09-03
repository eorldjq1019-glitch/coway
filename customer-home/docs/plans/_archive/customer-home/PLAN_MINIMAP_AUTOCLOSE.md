# 미니맵 팝오버: 방 클릭 시 자동 닫힘 처리

## 배경
`client/src/components/home/HomeMinimap.tsx`의 `<Popover>`가 비제어(uncontrolled)
상태라, 팝오버 안의 방 버튼(`.home-minimap-room`)을 클릭해서 다른 방으로
이동해도 Radix Popover는 "콘텐츠 내부 클릭"으로 간주해 팝오버를 닫지 않는다
(트리거를 다시 클릭하거나 바깥을 클릭해야만 닫힘). 방을 골라 이동했는데
패널이 계속 열려 있는 상태로 남는 건 UX상 부자연스럽다.

## 작업 (`client/src/components/home/HomeMinimap.tsx`)
`Popover`를 제어 컴포넌트로 바꿀 것:
1. `useState`를 react에서 import 추가.
2. 컴포넌트 안에 `const [open, setOpen] = useState(false);` 추가.
3. `<Popover>`에 `open={open} onOpenChange={setOpen}` props 추가.
4. 방 버튼의 `onClick`을 `onClick={() => { onSelectScene(index); setOpen(false); }}`로
   바꿔서, 방을 선택하면 이동과 동시에 팝오버가 닫히도록 할 것.

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 팝오버를 열고 방을 클릭하면 이동과 동시에 팝오버가
  닫히는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
