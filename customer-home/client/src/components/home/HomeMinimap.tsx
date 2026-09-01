import { useState } from "react";
import { Bath, BedDouble, ChefHat, DoorOpen, Home as HomeIcon, Map, Building2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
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
  visitedSceneIds: Set<Scene["id"]>;
  roomSelectionCounts: Record<Product["room"], number>;
  onSelectScene: (index: number) => void;
}

export function HomeMinimap({ scenes, currentSceneId, visitedSceneIds, roomSelectionCounts, onSelectScene }: HomeMinimapProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="minimap-trigger" aria-label={t("a11y.minimap.open")}>
          <Map size={15} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="minimap-popover" align="end" sideOffset={10}>
        <p className="minimap-popover-title">{t("minimap.title")}</p>
        <nav className="home-minimap" aria-label={t("a11y.minimap.title")}>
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
            const isVisited = visitedSceneIds.has(scene.id) && scene.id !== currentSceneId;
            return (
              <button
                key={scene.id}
                type="button"
                className={cn("home-minimap-room", scene.id === currentSceneId && "is-active", isVisited && "is-visited")}
                style={{ gridRow: position.row, gridColumn: position.col }}
                onClick={() => {
                  onSelectScene(index);
                  setOpen(false);
                }}
                aria-current={scene.id === currentSceneId ? "true" : undefined}
                aria-label={t("a11y.minimap.moveTo", { scene: scene.label ?? "" })}
              >
                <Icon size={14} />
                <span>{scene.label}</span>
                {count > 0 && <i className="home-minimap-badge">{count}</i>}
                {isVisited && <span className="home-minimap-visited-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>
      </PopoverContent>
    </Popover>
  );
}
