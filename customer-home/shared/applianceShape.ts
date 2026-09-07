export type ApplianceShape = "wide" | "tall";

export const APPLIANCE_SHAPES: Record<string, ApplianceShape> = {
  induction: "wide",
  mattress: "wide",
  "bed-frame": "wide",
  "massage-bed": "wide",
  purifier: "tall",
  air: "tall",
  softener: "tall",
  style: "tall",
  bidet: "tall",
  massage: "tall",
  "food-waste": "tall",
  humidifier: "tall",
  dehumidifier: "tall",
  aircon: "tall",
  onebody: "wide",
};

export function getApplianceShape(categoryOrId: string): ApplianceShape {
  return APPLIANCE_SHAPES[categoryOrId] ?? "tall";
}
