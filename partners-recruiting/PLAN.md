---
intent: 하단 플로팅 상담 신청 바(ConsultBar)가 불투명 흰색(bg-card)이라, 스크롤 위치에 따라 바 바로 위/뒤에 걸치는 굵은 제목 텍스트(예 "함께 활동하는 세컨드잡 회원들의 생생한 후기")와 시각적으로 겹쳐 두 텍스트 다 안 읽히는 문제를 사장님이 스크린샷으로 지적함. 반투명 유리(backdrop-blur) 재질로 바꿔서 바 뒤 콘텐츠는 흐려지고 바 자체 텍스트는 또렷하게 남도록 한다.
risk: low (CSS 클래스만 변경, 로직 불변)
owns:
  - client/src/components/ConsultBar.tsx
owns_source: 클로드가 확인함 — ConsultBar.tsx:49의 바 컨테이너가 bg-card border border-border rounded-[28px] shadow-[var(--shadow-md)]로 불투명 배경만 씀(backdrop-blur 없음). 같은 저장소의 HeroDiagOverlay.tsx:95(backdrop-blur-sm), ManusDialog.tsx:54(backdrop-blur-2xl), WalletCard.tsx:159(bg-black/20 backdrop-blur-xs)에서 이미 같은 Tailwind backdrop-blur 유틸리티를 쓰고 있음을 확인 — 새 의존성 설치 불필요, 기존 패턴 재사용.
verify: npx tsc --noEmit && npx vitest run && npm run build && npm run harness
attempt: 1
prior_failure:
  - none
open:
  - none
---

# GLASS1 — ConsultBar 하단 플로팅 바 반투명 유리 재질 적용

## 할 일
`client/src/components/ConsultBar.tsx:49`의
```
<div className="h-14 px-5 bg-card border border-border rounded-[28px] shadow-[var(--shadow-md)] flex items-center justify-between gap-3">
```
를
```
<div className="h-14 px-5 bg-card/80 backdrop-blur-md border border-border/60 rounded-[28px] shadow-[var(--shadow-md)] flex items-center justify-between gap-3">
```
로 바꿔라(`bg-card` → `bg-card/80`, `border-border` → `border-border/60`, `backdrop-blur-md` 추가). 다른 클래스·구조·로직은 그대로 둔다.

## 검증
`npx tsc --noEmit && npx vitest run && npm run build && npm run harness` 전부 exit 0. 파이프로 감싸지 마라.

## 하지 말 것
- 컴포넌트 구조(IntersectionObserver 로직, `visible` state 등)는 건드리지 마라 — 순수 스타일 변경이다.
- 다른 플로팅 요소(SiteHeader 등)는 이 배치 범위 밖이다 — 건드리지 마라.
- `git push` 금지. 세컨드브레인 금고 접근 금지.
