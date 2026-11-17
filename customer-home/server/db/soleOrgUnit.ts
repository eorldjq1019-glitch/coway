import { listOrganizationUnits } from "./business.org.js";
import { captureServerError } from "../_core/monitoring.js";

// 지점 미지정 신청은 본사(하나일 때)로, 본사가 없으면 조직이 하나일 때 그 조직으로
export async function resolveSoleOrgUnitId(): Promise<string | null> {
  try {
    const activeUnits = (await listOrganizationUnits()).filter((u) => (u.active ?? 1) === 1);
    const hqUnits = activeUnits.filter((u) => (u.unitType ?? "headquarters") === "headquarters");
    if (hqUnits.length === 1) return hqUnits[0].id;
    if (activeUnits.length === 1) return activeUnits[0].id;
    return null;
  } catch (err) {
    captureServerError(err, { stage: "org.resolveSoleOrgUnitId" });
    return null;
  }
}
