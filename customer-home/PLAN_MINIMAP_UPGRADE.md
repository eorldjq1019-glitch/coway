# 미니맵 고도화: 헤더 배지 클릭 팝오버 + 평면도 스타일

## 배경
현재 `HomeMinimap`(`client/src/components/home/HomeMinimap.tsx`)이
`position: fixed; top: 50%; right: 24px;`로 화면 중앙 우측에 항상 떠 있어서
그 위치에 렌더링되는 제품 마커/라벨과 겹친다(스크린샷 확인). 또한 네모 칸만
덩그러니 떠 있는 형태라 사용자가 "성의없다"고 지적함.

**결정된 방향**: 상단 헤더의 "TOUR 03/06 · 확장 거실" 배지
(`client/src/pages/Home.tsx` 210번째 줄 근처
`<span className="visit-label"><MapPin size={14} /> TOUR {...} · {...}</span>`)
옆에 작은 평면도 아이콘 트리거 버튼을 추가하고, **클릭하면 그 자리에서
팝오버로 미니맵이 펼쳐지는 방식**으로 바꾼다(호버 아님 — 모바일 호환을 위해
클릭 방식으로 통일, 데스크톱에서도 클릭). 평소엔 화면을 전혀 가리지 않고,
열었을 때만 평면도가 보인다.

기존 `client/src/components/ui/popover.tsx`(Radix 기반 shadcn Popover,
이미 프로젝트에 있음)를 그대로 재사용할 것 — 직접 열림/닫힘/바깥클릭 로직을
새로 만들지 말 것.

## 작업

### 1. `client/src/components/home/HomeMinimap.tsx` 전면 재작성

```tsx
import { Bath, BedDouble, ChefHat, DoorOpen, Home as HomeIcon, Map, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Scene, Product } from "./types";

const MINIMAP_POSITIONS: Record<Scene["id"], { row: number; col: number }> = {
  exterior: { row: 1, col: 3 },
  entry: { row: 3, col: 3 },
  bedroom: { row: 5, col: 1 },
  living: { row: 5, col: 3 },
  bathroom: { row: 5, col: 5 },
  kitchen: { row: 7, col: 5 },
};

const ROOM_ICONS: Record<Scene["id"], React.ComponentType<{ size?: number }>> = {
  exterior: Building2,
  entry: DoorOpen,
  living: HomeIcon,
  bedroom: BedDouble,
  bathroom: Bath,
  kitchen: ChefHat,
};

const CONNECTORS: Array<{ row: number; col: number; orientation: "vertical" | "horizontal" }> = [
  { row: 2, col: 3, orientation: "vertical" },   // exterior - entry
  { row: 4, col: 3, orientation: "vertical" },   // entry - living
  { row: 5, col: 2, orientation: "horizontal" }, // bedroom - living
  { row: 5, col: 4, orientation: "horizontal" }, // living - bathroom
  { row: 6, col: 5, orientation: "vertical" },   // bathroom - kitchen
];

interface HomeMinimapProps {
  scenes: Scene[];
  currentSceneId: Scene["id"];
  roomSelectionCounts: Record<Product["room"], number>;
  onSelectScene: (index: number) => void;
}

export function HomeMinimap({ scenes, currentSceneId, roomSelectionCounts, onSelectScene }: HomeMinimapProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="minimap-trigger" aria-label="집 평면도 미니맵 열기">
          <Map size={15} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="minimap-popover" align="end" sideOffset={10}>
        <p className="minimap-popover-title">공간 이동</p>
        <nav className="home-minimap" aria-label="집 평면도 미니맵">
          {CONNECTORS.map((connector, index) => (
            <i
              key={index}
              className={cn("home-minimap-connector", `is-${connector.orientation}`)}
              style={{ gridRow: connector.row, gridColumn: connector.col }}
              aria-hidden="true"
            />
          ))}
          {scenes.map((scene, index) => {
            const position = MINIMAP_POSITIONS[scene.id];
            const Icon = ROOM_ICONS[scene.id];
            const count = scene.id in roomSelectionCounts ? roomSelectionCounts[scene.id as Product["room"]] : 0;
            return (
              <button
                key={scene.id}
                type="button"
                className={cn("home-minimap-room", scene.id === currentSceneId && "is-active")}
                style={{ gridRow: position.row, gridColumn: position.col }}
                onClick={() => onSelectScene(index)}
                aria-current={scene.id === currentSceneId ? "true" : undefined}
                aria-label={`${scene.label}로 이동`}
              >
                <Icon size={14} />
                <span>{scene.label}</span>
                {count > 0 && <i className="home-minimap-badge">{count}</i>}
              </button>
            );
          })}
        </nav>
      </PopoverContent>
    </Popover>
  );
}
```

**주의**: `lucide-react`에서 `Building2`, `DoorOpen`, `BedDouble`, `Bath`,
`ChefHat`, `Map`, `Home`(as HomeIcon) 아이콘이 실제로 export되는지
`node_modules/lucide-react`에서 확인할 것. 혹시 특정 이름이 설치된 버전에
없으면(가능성 낮음) 의미상 가장 비슷한 다른 lucide 아이콘으로 대체 — 아이콘
선택 자체가 이 작업의 핵심은 아니므로 존재하는 아이콘으로 유연하게 대응할 것.

### 2. `client/src/pages/Home.tsx` 수정
`<HomeMinimap ... />` 호출 위치를 현재 자리(`<div className="scene-meter">`
다음)에서 **제거**하고, `.header-actions` 안(210~211번째 줄 근처
`<span className="visit-label">...</span>` 바로 다음, `<button
className="help-button">` 이전)으로 옮길 것:
```tsx
<div className="header-actions">
  <span className="visit-label"><MapPin size={14} /> TOUR {nav.currentScene.number} / {String(scenes.length).padStart(2, "0")} · {nav.currentScene.label}</span>
  <HomeMinimap
    scenes={scenes}
    currentSceneId={nav.currentScene.id}
    roomSelectionCounts={plan.roomSelectionCounts}
    onSelectScene={(index) => nav.changeScene(index, "fade", index >= nav.sceneIndex ? "down" : "up")}
  />
  <button className="help-button" onClick={() => nav.currentScene.id === "exterior" ? setShowExteriorHints((s) => !s) : nav.moveRoom("living")} aria-label="이동"><ArrowRight size={18} /></button>
</div>
```
(props는 기존과 동일 — 위치만 이동. import 문 위치는 그대로 유지.)

### 3. CSS 전면 교체 (`client/src/index.css`)
기존 `.home-minimap`/`.home-minimap-room` 관련 규칙(27번째 줄
`.header-actions, .visit-label { ... }` 근처가 아니라, 이전 작업에서 추가한
`.home-minimap { position: fixed; ...}` 블록 — `grep -n "\.home-minimap"
client/src/index.css`로 정확한 줄 찾을 것)을 아래로 전면 교체:

```css
.minimap-trigger { display: grid; width: 30px; height: 30px; place-items: center; border: 1px solid rgba(255,255,255,.28); border-radius: 50%; background: rgba(28,27,21,.16); color: #fff; backdrop-filter: blur(10px); transition: background .18s ease, transform .18s ease; }
.minimap-trigger:hover { background: rgba(255,255,255,.18); }
.minimap-trigger[data-state="open"] { background: #d46f3a; border-color: #d46f3a; }

.minimap-popover { width: auto; padding: 16px; border: 1px solid rgba(255,255,255,.4); border-radius: 4px; background: rgba(38,32,24,.86); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); box-shadow: 0 24px 60px rgba(0,0,0,.35); }
.minimap-popover-title { margin: 0 0 12px; color: #ffc09b; font-size: 9px; font-weight: 700; letter-spacing: .1em; text-align: center; }

.home-minimap { position: relative; display: grid; grid-template-columns: 30px 14px 30px 14px 30px; grid-template-rows: 30px 14px 30px 14px 30px 14px 30px; }
.home-minimap-connector { align-self: center; justify-self: center; background: rgba(255,255,255,.28); }
.home-minimap-connector.is-vertical { width: 2px; height: 100%; }
.home-minimap-connector.is-horizontal { width: 100%; height: 2px; }

.home-minimap-room { display: grid; place-items: center; position: relative; z-index: 1; gap: 2px; border: 1px solid rgba(255,255,255,.35); border-radius: 6px; background: rgba(255,255,255,.06); color: rgba(255,255,255,.75); font-size: 7px; font-weight: 700; letter-spacing: -.02em; text-align: center; padding: 2px; transition: background .18s ease, border-color .18s ease, color .18s ease, transform .18s ease; }
.home-minimap-room:hover { background: rgba(255,255,255,.14); color: #fff; }
.home-minimap-room.is-active { background: #d46f3a; border-color: #d46f3a; color: #fff; box-shadow: 0 0 0 4px rgba(212,111,58,.25); transform: scale(1.08); }
.home-minimap-badge { position: absolute; top: -6px; right: -6px; display: grid; place-items: center; min-width: 14px; height: 14px; padding: 0 2px; border-radius: 50%; background: #2d4b3d; color: #fff; font-size: 8px; font-style: normal; font-weight: 700; }
```

(`.minimap-trigger[data-state="open"]`은 Radix `PopoverTrigger`가 열림
상태일 때 자동으로 붙이는 `data-state` 속성을 활용한 것 — 별도 state 관리
불필요.)

### 4. 기존 반응형 규칙 정리
`client/src/pages/HomeUx.css`에서 이전 작업 때 `.tour-map`을
`.home-minimap`으로 바꿔 남겨둔 규칙들(`@media (max-width: 1000px) {
.home-minimap { display: none; } ...}`, `@media (max-width: 700px) {
.home-minimap { display: none; } ...}`, `.home-minimap { top: 50%; right:
20px; ...}` 등 — `grep -n "home-minimap" client/src/pages/HomeUx.css`로 전부
찾을 것)을 **전부 삭제**할 것. 이제 미니맵은 고정 위치 요소가 아니라 헤더
안의 트리거 버튼 + 팝오버이므로, 헤더 자체가 모바일에서 어떻게 반응형
처리되는지에 자연스럽게 따라가면 된다(헤더는 모바일에서도 계속 보이는
요소이므로 별도로 미니맵을 숨길 필요 없음 — 트리거 버튼 크기가 이미 30px로
`.help-button`과 비슷해서 모바일에서도 자연스럽게 들어감).

## 검증
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` 통과
- 로컬 dev 서버에서: (1) 헤더의 새 평면도 아이콘 버튼이 기존 제품
  마커/라벨과 안 겹치는지, (2) 클릭하면 팝오버로 평면도(연결선 포함)가
  펼쳐지는지, (3) 방 칸을 클릭하면 이동하면서 팝오버가 닫히는지(Radix
  Popover는 트리거 바깥 클릭 시 자동으로 닫히므로 방 이동 버튼 클릭도 그
  일부로 자연히 닫히는지 확인, 안 닫히면 `onSelectScene` 호출 후 명시적으로
  닫는 로직 추가), (4) 모바일 폭에서도 헤더가 안 깨지는지
- Git 상태 확인 후 커밋, **커밋 후 `git push origin main`까지 실행할 것**
