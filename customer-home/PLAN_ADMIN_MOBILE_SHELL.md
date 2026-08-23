# 관리자 모바일 반응형 고도화 — 1단계: AdminShell 오프캔버스 드로어

## 배경 (감사 결과)
`client/src/pages/AdminShell.tsx`/`AdminShell.css`가 모든 관리자 페이지의
공통 레이아웃(238px 고정 사이드바 + 메인 영역)인데, 반응형 처리가
`@media(max-width:470px)`에서 사이드바를 52px 아이콘 전용 레일로 줄이는
것뿐이다. 471~899px 구간(태블릿, 가로모드 폰, 좁은 창)에서는 238px 사이드바가
그대로 남아 콘텐츠 영역을 심하게 압박한다. 52px 레일도 19개 메뉴가 라벨 없이
세로로 쭉 나열되는 방식이라 사용성이 나쁘다.

이미 설치된 `ui-ux-pro-max` 스킬의 터치 타겟 최소 44×44px 가이드라인을
이번 작업에 적용한다(별도 재작업이 아니라 아래 CSS에 이미 반영해둠).

## 작업

### `client/src/pages/AdminShell.tsx` 수정
- `useState` import는 이미 있음. 컴포넌트 함수 안에
  `const [mobileNavOpen, setMobileNavOpen] = useState(false);` 추가.
- `lucide-react` import 목록에 `Menu`, `X` 추가.
- 사이드바 `<aside className="admin-shell-sidebar">`를
  `<aside className={cn("admin-shell-sidebar", mobileNavOpen && "is-open")}>`로 변경.
- 사이드바 바로 다음(또는 `.admin-shell-main` 앞)에 백드롭 추가:
  `{mobileNavOpen && <div className="admin-shell-backdrop" onClick={() => setMobileNavOpen(false)} aria-hidden="true" />}`
- `homeItems`/`partnerItems` 두 `.map()` 안의 메뉴 버튼 `onClick`을
  `onClick={() => { setLocation(item.href); setMobileNavOpen(false); }}`로
  수정(모바일에서 메뉴 클릭 시 이동과 동시에 드로어가 닫히도록).
- `.admin-shell-topbar` 안, `.admin-shell-mobile-brand` **바로 앞에** 햄버거
  토글 버튼 추가:
  ```tsx
  <button className="admin-shell-menu-toggle" aria-label={mobileNavOpen ? "메뉴 닫기" : "메뉴 열기"} onClick={() => setMobileNavOpen((v) => !v)}>
    {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
  </button>
  ```

### `client/src/pages/AdminShell.css` 수정
기존 `@media(max-width:470px){.admin-shell-sidebar{width:52px;flex-basis:52px}.admin-shell-topbar{gap:10px}.admin-shell-mobile-brand{font-size:8px}.admin-shell-search{justify-content:flex-end}.admin-shell-search svg{width:15px}}`
블록을 아래로 **완전히 교체**할 것(52px 아이콘 레일 방식 폐기, 900px 기준
오프캔버스 드로어로 전환):
```css
.admin-shell-menu-toggle { display: none; border: 0; background: transparent; color: inherit; }
.admin-shell-backdrop { position: fixed; inset: 0; z-index: 55; background: rgba(20,15,10,.45); }

@media (max-width: 900px) {
  .admin-shell-menu-toggle { display: grid; place-items: center; width: 44px; height: 44px; }
  .admin-shell-mobile-brand { display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 700; letter-spacing: .05em; }
  .admin-shell-sidebar { position: fixed; z-index: 60; top: 0; bottom: 0; left: 0; width: 84vw; max-width: 300px; transform: translateX(-100%); transition: transform .24s ease; box-shadow: 12px 0 40px rgba(0,0,0,.3); overflow-y: auto; }
  .admin-shell-sidebar.is-open { transform: translateX(0); }
  .admin-shell-nav-item { min-height: 44px; }
  .admin-shell-topbar { gap: 10px; padding: 0 14px; }
  .admin-shell-search { display: none; }
  .admin-shell-content { padding: 18px 14px 40px; }
}
```
(`.admin-shell-search`를 900px 이하에서 숨기는 이유: 검색창까지 좁은 화면에
다 넣으면 상단바가 과밀해지고, 검색은 부가 기능이라 모바일에서는 생략
가능한 것으로 판단 — 필요하면 추후 별도 검색 아이콘 버튼으로 복원 가능하지만
이번 범위 밖.)

`.admin-shell-mobile-brand{display:none}` 기본 규칙(파일 1번째 줄의 긴 한
줄 안에 있음)은 그대로 두되, 위 900px 미디어쿼리 안의 `display:flex`
오버라이드가 캐스케이드상 정상 적용되는지 확인할 것(미디어쿼리가 파일
뒤쪽에 오므로 문제 없어야 함).

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서 브라우저 창을 900px 이하로 줄여서: (1) 햄버거 버튼으로
  사이드바 드로어가 열리고 닫히는지, (2) 메뉴 클릭 시 이동과 동시에
  드로어가 닫히는지, (3) 백드롭 클릭으로 닫히는지, (4) 900px 이상에서는
  기존처럼 사이드바가 항상 보이는 데스크톱 레이아웃 그대로인지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
