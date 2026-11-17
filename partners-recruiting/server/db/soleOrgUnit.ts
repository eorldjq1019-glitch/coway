import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";

const ORG_UNITS_COLLECTION = "organizationUnits" as const;

// 지점 미지정 신청은 본사(하나일 때)로, 본사가 없으면 조직이 하나일 때 그 조직으로(고객 앱 customer-home/server/db/soleOrgUnit.ts 와 같은 규칙, 앱 간 import 금지라 따로 둔다).
export async function resolveSoleOrgUnitId(): Promise<string | null> {
  try {
    const snap = await firestore.collection(ORG_UNITS_COLLECTION).get();
    const activeDocs = snap.docs.filter((d) => (d.data()?.active ?? 1) === 1);
    const hqDocs = activeDocs.filter((d) => (d.data()?.unitType ?? "headquarters") === "headquarters");
    if (hqDocs.length === 1) return hqDocs[0].id;
    if (activeDocs.length === 1) return activeDocs[0].id;
    return null;
  } catch (err) {
    captureServerError(err, { stage: "org.resolveSoleOrgUnitId" });
    return null;
  }
}
