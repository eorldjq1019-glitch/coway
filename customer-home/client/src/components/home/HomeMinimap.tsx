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
