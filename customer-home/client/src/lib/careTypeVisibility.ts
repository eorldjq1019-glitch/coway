import { QUOTE_FLAG_TEXT } from "./quoteFlagText";

type CareKind = "visit" | "self";

export function visibleCareTypes<T extends { type: CareKind }>(list: T[], selfOn: boolean): T[] {
  if (selfOn || !list.some((c) => c.type === "visit")) return list;
  return list.filter((c) => c.type !== "self");
}

export function defaultCareType(list: { type: CareKind }[], selfOn: boolean): CareKind {
  const shown = visibleCareTypes(list, selfOn);
  if (shown.some((c) => c.type === "self")) return "self";
  return shown[0]?.type ?? "self";
}

export function careLabel(type: CareKind, original: string, selfOn: boolean): string {
  return selfOn && type === "self" ? QUOTE_FLAG_TEXT.selfCareLabel : original;
}
