/**
 * 도면 핀 및 가전 라인업 단일 소스 정의 모듈 (M39)
 */

export interface AppliancePinConfig {
  id: string;
  name: string;
  category: string;
  x: number;
  y: number;
  room: "kitchen" | "living" | "bathroom" | "bedroom";
}

export interface ApplianceItem {
  id: string;
  name: string;
  category: string;
  icon: string;
  room: "kitchen" | "living" | "bathroom" | "bedroom";
}

export const APPLIANCE_LINEUP: ApplianceItem[] = [
  { id: "purifier", name: "정수기", category: "정수기", icon: "/products/coway_purifier.png", room: "kitchen" },
  { id: "air", name: "공기청정기", category: "공기청정기", icon: "/products/coway_air.png", room: "living" },
  { id: "bidet", name: "비데", category: "비데", icon: "/products/coway_bidet.png", room: "bathroom" },
  { id: "mattress", name: "매트리스", category: "매트리스", icon: "/products/coway_mattress.png", room: "bedroom" },
  { id: "induction", name: "인덕션", category: "전기레인지", icon: "/products/coway_induction.png", room: "kitchen" },
  { id: "softener", name: "연수기", category: "연수기", icon: "/products/coway_softener.png", room: "bathroom" },
  { id: "style", name: "의류청정", category: "의류관리기", icon: "/products/coway_style.png", room: "bedroom" },
  { id: "massage", name: "안마의자", category: "안마의자", icon: "/products/coway_massage.png", room: "living" },
];

export const FLOORPLAN_PINS: Record<string, AppliancePinConfig[]> = {
  studio: [
    { id: "purifier", name: "정수기", category: "정수기", x: 48, y: 35, room: "kitchen" },
    { id: "air", name: "공기청정기", category: "공기청정기", x: 62, y: 44, room: "living" },
    { id: "bidet", name: "비데", category: "비데", x: 29, y: 55, room: "bathroom" },
    { id: "mattress", name: "매트리스", category: "매트리스", x: 65, y: 54, room: "bedroom" },
    { id: "induction", name: "인덕션", category: "전기레인지", x: 56, y: 35, room: "kitchen" },
    { id: "softener", name: "연수기", category: "연수기", x: 32, y: 48, room: "bathroom" },
    { id: "massage", name: "안마의자", category: "안마의자", x: 50, y: 64, room: "living" },
  ],
  tworoom: [
    { id: "purifier", name: "정수기", category: "정수기", x: 52, y: 35, room: "kitchen" },
    { id: "air", name: "공기청정기", category: "공기청정기", x: 74, y: 45, room: "living" },
    { id: "bidet", name: "비데", category: "비데", x: 37, y: 41, room: "bathroom" },
    { id: "mattress", name: "매트리스", category: "매트리스", x: 35, y: 56, room: "bedroom" },
    { id: "induction", name: "인덕션", category: "전기레인지", x: 56, y: 34, room: "kitchen" },
    { id: "softener", name: "연수기", category: "연수기", x: 40, y: 36, room: "bathroom" },
    { id: "style", name: "의류청정기", category: "의류관리기", x: 29, y: 43, room: "bedroom" },
    { id: "massage", name: "안마의자", category: "안마의자", x: 62, y: 52, room: "living" },
  ],
  apt84: [
    { id: "purifier", name: "정수기", category: "정수기", x: 68, y: 39, room: "kitchen" },
    { id: "air", name: "공기청정기", category: "공기청정기", x: 46, y: 52, room: "living" },
    { id: "bidet", name: "비데", category: "비데", x: 33, y: 35, room: "bathroom" },
    { id: "mattress", name: "매트리스", category: "매트리스", x: 27, y: 50, room: "bedroom" },
    { id: "induction", name: "인덕션", category: "전기레인지", x: 62, y: 30, room: "kitchen" },
    { id: "softener", name: "연수기", category: "연수기", x: 38, y: 28, room: "bathroom" },
    { id: "style", name: "의류청정기", category: "의류관리기", x: 36, y: 40, room: "bedroom" },
    { id: "massage", name: "안마의자", category: "안마의자", x: 63, y: 57, room: "living" },
  ],
};

FLOORPLAN_PINS["84a"] = FLOORPLAN_PINS.apt84;

/**
 * 주거 타입별 핀 목록에 매핑되는 가전 번호(1~N)를 반환
 */
export function getPinIndexMap(housingTypeId: string): Map<string, number> {
  const key = housingTypeId === "84a" ? "apt84" : housingTypeId;
  const pins = FLOORPLAN_PINS[key] ?? FLOORPLAN_PINS.apt84 ?? [];
  const map = new Map<string, number>();
  pins.forEach((p, idx) => {
    map.set(p.id, idx + 1);
  });
  return map;
}
