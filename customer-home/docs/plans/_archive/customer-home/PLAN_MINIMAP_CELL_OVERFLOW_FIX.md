# 미니맵 방 칸 안 글자가 칸 밖으로 튀어나오는 문제 수정

## 배경
`client/src/index.css`의 `.home-minimap { ...; grid-template-columns: 30px
14px 30px 14px 30px; grid-template-rows: 30px 14px 30px 14px 30px 14px 30px;
}`(35번째 줄)에서 방 칸(30px×30px)이 아이콘(14px) + 2줄 라벨(예: "확장
거실") + `gap: 2px` + `padding: 2px`를 담기엔 너무 작아서, 실제 렌더링 시
버튼 안 텍스트가 칸 경계 밖으로 튀어나온다(스크린샷 확인 — "확장거실" 글자가
박스 아래로 삐져나옴). CSS Grid는 셀 안 콘텐츠가 넘치면 기본적으로 셀
경계를 넘어 그대로 흘러넘치기 때문.

## 작업 (`client/src/index.css`)

### 1. 방 칸 크기 확대 (35번째 줄)
```css
.home-minimap { position: relative; display: grid; grid-template-columns: 48px 14px 48px 14px 48px; grid-template-rows: 48px 14px 48px 14px 48px 14px 48px; }
```
(30px → 48px로 확대, 연결선용 14px 간격 트랙은 그대로 유지.)

### 2. 방 칸 안 콘텐츠가 넘치지 않도록 안전장치 추가 (40번째 줄
`.home-minimap-room`)
```css
.home-minimap-room { display: grid; place-items: center; position: relative; z-index: 1; gap: 2px; overflow: hidden; border: 1px solid rgba(255,255,255,.35); border-radius: 6px; background: rgba(255,255,255,.06); color: rgba(255,255,255,.75); font-size: 8px; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; text-align: center; padding: 3px; word-break: keep-all; transition: background .18s ease, border-color .18s ease, color .18s ease, transform .18s ease; }
```
(변경점: `overflow: hidden` 추가(만일을 대비한 안전장치), `font-size` 7px→8px,
`line-height: 1.2` 추가(2줄 라벨이 촘촘하게 붙지 않도록), `padding` 2px→3px,
`word-break: keep-all` 추가(단어 중간에서 안 꺾이게).)

## 검증
- `npx tsc --noEmit`, `npm run build` 통과
- 로컬 dev 서버에서 미니맵 팝오버를 열어 모든 방 칸(외관/현관/큰방/확장
  거실/욕실/주방)에서 아이콘+라벨 텍스트가 칸 경계 안에 완전히 들어오는지
  확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
