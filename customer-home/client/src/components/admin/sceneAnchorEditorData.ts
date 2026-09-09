import { useMemo } from "react";
import { HOUSING_IDS } from "@shared/sceneAnchorTypes";
import { ROOM_ANCHORS } from "@/components/home/1an/roomAnchors";

export const HOUSING_LABELS: Record<string, string> = {
  studio: "원룸",
  tworoom: "투룸",
  apt84: "다가구 (84m²)",
};

export const SLUG_LABELS: Record<string, string> = {
  purifier: "정수기",
  "purifier-stand": "스탠드 정수기",
  air: "공기청정기",
  bidet: "비데",
  softener: "연수기",
  mattress: "매트리스",
  style: "의류관리기",
  induction: "인덕션",
  massage: "안마의자",
  dehumidifier: "제습기",
  aircon: "에어컨",
  "food-waste": "음식물처리기",
  humidifier: "가습기",
  "bed-frame": "침대프레임",
  "massage-bed": "안마베드",
  onebody: "원바디 매트리스",
};

/**
 * 편집 가능한 카테고리 목록을 앵커 상수에서 뽑는다.
 * 목록을 따로 손으로 적으면 앵커가 늘어날 때 조용히 빠진다.
 */
export function useSceneAnchorSlugs(): string[] {
  return useMemo(() => {
    const prefixes = HOUSING_IDS.map((h) => `${h}-`);
    const found = new Set<string>();
    for (const key of Object.keys(ROOM_ANCHORS)) {
      const prefix = prefixes.find((p) => key.startsWith(p));
      if (prefix) found.add(key.slice(prefix.length));
    }
    return Array.from(found).sort((a, b) => (SLUG_LABELS[a] ?? a).localeCompare(SLUG_LABELS[b] ?? b, "ko"));
  }, []);
}
