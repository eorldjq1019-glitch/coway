import { listOrganizationUnits } from "./business.org.js";
import { captureServerError } from "../_core/monitoring.js";

// 조직이 하나뿐인 동안 지점 미지정 신청을 그 조직에 붙인다. 둘 이상이면 null(대표가 배정).
export async function resolveSoleOrgUnitId(): Promise<string | null> {
  try {
    const units = (await listOrganizationUnits()).filter((u) => (u.active ?? 1) === 1);
    return units.length === 1 ? units[0].id : null;
  } catch (err) {
    captureServerError(err, { stage: "org.resolveSoleOrgUnitId" });
    return null;
  }
}
