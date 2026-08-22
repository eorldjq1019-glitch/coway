export type SpatialSceneId = "exterior" | "entry" | "living" | "bedroom" | "bathroom" | "kitchen";
export type SpatialDirection = "left" | "right" | "up" | "down";

const spatialRoutes: Record<SpatialSceneId, Partial<Record<SpatialDirection, SpatialSceneId>>> = {
  exterior: { down: "entry" },
  entry: { up: "exterior", down: "living" },
  living: { left: "bedroom", right: "bathroom", down: "kitchen" },
  bedroom: { right: "living" },
  bathroom: { left: "living", right: "kitchen" },
  kitchen: { left: "bathroom", up: "living" },
};

export function getSpatialTarget(scene: SpatialSceneId, direction: SpatialDirection) {
  return spatialRoutes[scene][direction];
}

export function getSpatialDirections(scene: SpatialSceneId) {
  return Object.keys(spatialRoutes[scene]) as SpatialDirection[];
}

const keyDirections: Record<string, SpatialDirection> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

export function getSpatialDirectionForKey(key: string) {
  return keyDirections[key];
}

export function isTourShortcut(key: string) {
  return key === "Home" || key === "Escape" || Boolean(getSpatialDirectionForKey(key));
}
