import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { getCoverFrame } from "@/lib/coverMarkerPosition";
import { getSpatialTarget, type SpatialDirection } from "@/lib/spatialNavigation";
import { scenes, SceneId, TransitionDirection, TransitionMode, verticalScenes } from "@/components/home/types";
import { useIsMobile } from "@/hooks/useMobile";

export function useHomeNavigation() {
  const [sceneIndex, setSceneIndex] = useState(() => {
    const requestedScene = new URLSearchParams(window.location.search).get("scene");
    const requestedIndex = scenes.findIndex((s) => s.id === requestedScene);
    return requestedIndex >= 0 ? requestedIndex : 0;
  });

  const [transitionMode, setTransitionMode] = useState<TransitionMode>("fade");
  const [transitionDirection, setTransitionDirection] = useState<TransitionDirection>("none");
  const [visitedSceneIds, setVisitedSceneIds] = useState<Set<SceneId>>(() => new Set([scenes[sceneIndex].id]));
  const prefersReducedMotion = useReducedMotion();
  const isMobileViewport = useIsMobile();

  const [sceneImageReady, setSceneImageReady] = useState(false);
  const [sceneImageSize, setSceneImageSize] = useState({ width: 0, height: 0 });
  const [sceneViewport, setSceneViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const [scenePan, setScenePan] = useState({ x: 0, y: 0 });
  const [isScenePanning, setIsScenePanning] = useState(false);
  const scenePanRef = useRef<{ startX: number; startY: number; originX: number; originY: number; lastX: number; lastY: number } | null>(null);

  const currentScene = scenes[sceneIndex];

  const markerFrame = useMemo(
    () => getCoverFrame(sceneImageSize.width, sceneImageSize.height, sceneViewport.width, sceneViewport.height),
    [sceneImageSize.height, sceneImageSize.width, sceneViewport.height, sceneViewport.width]
  );

  const scenePanLimits = useMemo(
    () => ({
      x: Math.max(0, (markerFrame.width - sceneViewport.width) / 2),
      y: Math.max(0, (markerFrame.height - sceneViewport.height) / 2),
    }),
    [markerFrame.height, markerFrame.width, sceneViewport.height, sceneViewport.width]
  );

  useEffect(() => {
    let cancelled = false;
    setSceneImageReady(false);
    const img = new Image();
    const markReady = () => {
      if (cancelled) return;
      setSceneImageSize({ width: img.naturalWidth, height: img.naturalHeight });
      setSceneImageReady(true);
    };
    img.onload = markReady;
    img.onerror = markReady;
    img.src = currentScene.image;
    if (img.complete) markReady();
    return () => { cancelled = true; };
  }, [currentScene.image]);

  useEffect(() => {
    const updateViewport = () => setSceneViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => { setScenePan({ x: 0, y: 0 }); }, [currentScene.id]);

  const changeScene = (nextIndex: number, mode: TransitionMode = "fade", direction: TransitionDirection = "none") => {
    setTransitionMode(mode);
    setTransitionDirection(direction);
    setSceneIndex(nextIndex);
    setVisitedSceneIds((current) => new Set(current).add(scenes[nextIndex].id));
  };

  const moveRoom = (target: "bedroom" | "bathroom" | "kitchen" | "living") => {
    const nextIndex = scenes.findIndex((s) => s.id === target);
    if (nextIndex >= 0) changeScene(nextIndex, "fade", nextIndex >= sceneIndex ? "right" : "left");
  };

  const moveSpatially = (direction: SpatialDirection) => {
    const target = getSpatialTarget(currentScene.id, direction);
    if (!target) return;
    const targetIndex = scenes.findIndex((s) => s.id === target);
    if (targetIndex >= 0) changeScene(targetIndex, "fade", direction);
  };

  const progress = `${(Math.min(sceneIndex + 1, verticalScenes) / verticalScenes) * 100}%`;
  const nextConnection = currentScene.id === "living" ? "큰방 · 주방 · 욕실" : scenes[Math.min(sceneIndex + 1, scenes.length - 1)].label;

  const transitionDuration = prefersReducedMotion ? 0 : isMobileViewport ? 0.36 : 0.56;
  const motionOffset = prefersReducedMotion ? { x: 0, y: 0 } : {
    x: transitionDirection === "left" ? -26 : transitionDirection === "right" ? 26 : 0,
    y: transitionDirection === "up" ? -20 : transitionDirection === "down" ? 20 : 0,
  };
  const sceneMotion = {
    initial: { opacity: 0, x: motionOffset.x, y: motionOffset.y },
    animate: { opacity: 1, x: 0, y: 0 },
    exit: { opacity: 0, x: -motionOffset.x * 0.55, y: -motionOffset.y * 0.55 },
    transition: { duration: transitionDuration, ease: [0.23, 1, 0.32, 1] as const },
  };

  return {
    sceneIndex,
    currentScene,
    visitedSceneIds,
    progress,
    nextConnection,
    sceneMotion,
    markerFrame,
    isMobileViewport,
    scenePan,
    setScenePan,
    scenePanLimits,
    sceneImageReady,
    isScenePanning,
    setIsScenePanning,
    scenePanRef,
    changeScene,
    moveRoom,
    moveSpatially,
  };
}
