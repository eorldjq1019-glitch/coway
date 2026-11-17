import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";

const ORG_UNITS_COLLECTION = "organizationUnits" as const;

// 조직이 하나뿐인 동안 지원 신청을 그 조직에 붙인다(고객 앱 customer-home/server/db/soleOrgUnit.ts 와 같은 규칙, 앱 간 import 금지라 따로 둔다).
export async function resolveSoleOrgUnitId(): Promise<string | null> {
  try {
    const snap = await firestore.collection(ORG_UNITS_COLLECTION).get();
    const ids = snap.docs.filter((d) => (d.data()?.active ?? 1) === 1).map((d) => d.id);
    return ids.length === 1 ? ids[0] : null;
  } catch (err) {
    captureServerError(err, { stage: "org.resolveSoleOrgUnitId" });
    return null;
  }
}
