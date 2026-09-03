# 우측 세로 목록형 tour-map을 실제 평면도 미니맵으로 교체

## 배경
`client/src/pages/Home.tsx` 221~228번째 줄의 `<nav className="tour-map">`가
현재 화면 우측에 세로로 방 목록을 나열하는 텍스트 네비게이션이다. 사용자가
이걸 실제 집 평면도처럼 방 배치가 보이는 미니맵으로 바꾸고 싶어 함 —
기존 tour-map을 완전히 대체(제거하지 않고 같은 자리, 같은 역할이지만 다른
시각적 형태로 교체).

**참고**: `client/src/index.css` 134~172번째 줄 근처에
`.scene-is-exterior .tour-map`, `.scene-is-entry .tour-map`,
`.scene-is-living .tour-map`, `.scene-is-bedroom .tour-map,
.scene-is-kitchen .tour-map, .scene-is-bathroom .tour-map` 등 사실상
존재하는 모든 장면(scene) id에 대해 `.tour-map { opacity: 0; pointer-events:
none; }`을 거는 규칙이 걸려 있어서, 실제로는 **어떤 장면에서도 tour-map이
보이지 않는 상태**였다(버그로 추정 — 이번 작업으로 자연히 바로잡음, 별도
원인 규명은 범위 밖). 새 미니맵은 "외관(exterior)·현관(entry)" 진입 연출
장면에서는 숨기고(아직 집 안에 들어가지 않았으므로), 실제 방(거실/큰방/욕실/주방)
장면에서는 항상 보이도록 한다.

방 사이 상하좌우 연결 관계는 이미 `client/src/lib/spatialNavigation.ts`
4~11번째 줄 `spatialRoutes`에 정의돼 있음(그래프 형태라 완벽한 격자 좌표로
자동 변환은 안 되므로 — 아래처럼 6개 방 개수가 고정이니 좌표를 직접
하드코딩하는 게 과설계 없이 가장 간단하고 확실함):
```
       [exterior]
           │
        [entry]
           │
[bedroom]-[living]-[bathroom]
                        │
                    [kitchen]
```

## 작업

### 1. 새 컴포넌트 `client/src/components/home/HomeMinimap.tsx` 생성
```tsx
import { cn } from "@/lib/utils";
import { Scene, Product } from "./types";

const MINIMAP_POSITIONS: Record<Scene["id"], { row: number; col: number }> = {
  exterior: { row: 1, col: 2 },
  entry: { row: 2, col: 2 },
  bedroom: { row: 3, col: 1 },
  living: { row: 3, col: 2 },
  bathroom: { row: 3, col: 3 },
  kitchen: { row: 4, col: 3 },
};

interface HomeMinimapProps {
  scenes: Scene[];
  currentSceneId: Scene["id"];
  roomSelectionCounts: Record<Product["room"], number>;
  onSelectScene: (index: number) => void;
}

export function HomeMinimap({ scenes, currentSceneId, roomSelectionCounts, onSelectScene }: HomeMinimapProps) {
  return (
    <nav className="home-minimap" aria-label="집 평면도 미니맵">
      {scenes.map((scene, index) => {
        const position = MINIMAP_POSITIONS[scene.id];
        const count = scene.id in roomSelectionCounts ? roomSelectionCounts[scene.id as Product["room"]] : 0;
        return (
          <button
            key={scene.id}
            className={cn("home-minimap-room", scene.id === currentSceneId && "is-active")}
            style={{ gridRow: position.row, gridColumn: position.col }}
            onClick={() => onSelectScene(index)}
            aria-current={scene.id === currentSceneId ? "true" : undefined}
            aria-label={`${scene.label}로 이동`}
          >
            <span>{scene.label}</span>
            {count > 0 && <i>{count}</i>}
          </button>
        );
      })}
    </nav>
  );
}
```
(`Scene`/`Product` 타입은 `./types`에 이미 존재 — import 경로 확인 후 실제
export된 이름과 정확히 맞출 것. `roomSelectionCounts`는 이미
`plan.roomSelectionCounts`로 `Home.tsx`에 존재하는 데이터를 그대로 재사용
— 새 계산 로직 만들지 말 것.)

### 2. `client/src/pages/Home.tsx` 교체
221~228번째 줄의 기존 `<nav className="tour-map">...</nav>` 블록 전체를
삭제하고 그 자리에:
```tsx
<HomeMinimap
  scenes={scenes}
  currentSceneId={nav.currentScene.id}
  roomSelectionCounts={plan.roomSelectionCounts}
  onSelectScene={(index) => nav.changeScene(index, "fade", index >= nav.sceneIndex ? "down" : "up")}
/>
```
(기존 tour-map의 onClick 로직 `index >= nav.sceneIndex ? "down" : "up"`을
그대로 유지 — 새로 판단하지 말 것.) 상단 `import` 목록에
`import { HomeMinimap } from "@/components/home/HomeMinimap";` 추가.

### 3. CSS 추가 (`client/src/index.css`, 기존 `.tour-map` 관련 규칙들이 있던
자리 근처에 추가하고, 기존 `.tour-map` 규칙들은 완전히 제거)
```css
.home-minimap { position: fixed; z-index: 18; top: 50%; right: 24px; display: grid; grid-template-columns: repeat(3, 34px); grid-template-rows: repeat(4, 34px); gap: 4px; transform: translateY(-50%); }
.home-minimap-room { display: grid; place-items: center; position: relative; border: 1px solid rgba(255,255,255,.35); background: rgba(246,238,223,.14); color: rgba(255,255,255,.7); font-size: 8px; font-weight: 700; letter-spacing: -.02em; text-align: center; padding: 2px; transition: background .18s ease, border-color .18s ease, color .18s ease; }
.home-minimap-room:hover { background: rgba(246,238,223,.28); color: #fff; }
.home-minimap-room.is-active { background: #d46f3a; border-color: #d46f3a; color: #fff; }
.home-minimap-room i { position: absolute; top: -5px; right: -5px; display: grid; place-items: center; min-width: 14px; height: 14px; border-radius: 50%; background: #2d4b3d; color: #fff; font-size: 8px; font-style: normal; font-weight: 700; }
@media (max-width: 1000px) { .home-minimap { display: none; } }
```
(기존 `.tour-map`이 `@media (max-width: 1000px)`/`(max-width: 700px)`에서
`display: none;`이었던 것과 동일하게 모바일/태블릿에서는 숨김 — 데스크톱
전용 기능 유지. 방 칸 크기 34px는 6개 방이 3열×4행 안에 촘촘히 들어가는
작은 미니맵 크기 — 필요하면 clamp()로 살짝 키워도 되지만 과하게 크게 만들지
말 것, 화면 우측 여백 안에 들어가야 함.)

`client/src/index.css` 134, 141, 159, 170, 172번째 줄 근처의
`.tour-map`을 언급하는 모든 opacity:0 규칙(`.scene-is-exterior .tour-map`,
`.scene-is-entry .tour-map`, `.scene-is-hall .tour-map`,
`.scene-is-living .tour-map`, `.scene-is-bedroom .tour-map,
.scene-is-kitchen .tour-map, .scene-is-bathroom .tour-map`)을 아래처럼
`.home-minimap` 기준으로 다시 작성할 것:
- exterior/entry(아직 집에 들어가기 전 연출 장면)에서만 숨김:
  `.scene-is-exterior .home-minimap, .scene-is-entry .home-minimap { opacity: 0; pointer-events: none; }`
- living/bedroom/kitchen/bathroom(실내 장면)에서는 **숨기지 말 것** — 기존에
  있던 `.scene-is-living .tour-map`, `.scene-is-bedroom .tour-map,
  .scene-is-kitchen .tour-map, .scene-is-bathroom .tour-map` 숨김 규칙은
  완전히 삭제(이식하지 말 것). `.scene-is-hall`은 실제 사용되는 SceneId가
  아니므로(타입에 없음) 그 규칙도 그냥 삭제.
- `HomeUx.css`에도 `.tour-map { display: none; }` 관련 미디어쿼리 규칙이
  있으면(`@media (max-width: 1000px)`, `@media (max-width: 700px)` 근처)
  `.home-minimap`으로 셀렉터만 이름 바꿔서 유지할 것(모바일 숨김 동작은
  보존).

`client/src/pages/HomeUx.css`에서 `.tour-map`을 셀렉터로 쓰는 규칙(예:
`.tour-map { display: none; }`, `.tour-map { top: 50%; right: 20px; gap: 4px;
opacity: .72; }...` 등)도 전부 grep으로 찾아서 `.home-minimap` 기준으로
새로 옮기거나(레이아웃 관련 미디어쿼리 오버라이드가 있다면), 더 이상
쓰이지 않는 `.tour-map button`류 세부 스타일(`.tour-map button span`,
`.tour-map button b`, `.tour-map button.active` 등)은 새 컴포넌트가 다른
마크업 구조(`.home-minimap-room`)를 쓰므로 삭제할 것.

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 거실/큰방/욕실/주방 장면에서 우측에 평면도 미니맵이
  보이는지, (2) 외관/현관 장면에서는 숨겨지는지, (3) 미니맵의 각 방 칸을
  클릭하면 그 방으로 실제 이동하는지, (4) 제품을 담은 방에 뱃지 숫자가
  뜨는지, (5) 1000px 이하 화면에서는 미니맵이 숨겨지는지 확인
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
