import { FieldPath, Timestamp } from "firebase-admin/firestore";
import { FIELD_STAFF_ROLES } from "../../shared/roles.js";
import { firestore } from "../_core/firestore.js";
import { loadAnalyticsSummary } from "./analyticsSummary.js";

export interface LoadOpsDashboardParams {
  branchId?: string | null;
  fromStr: string;
  toStr: string;
  loadAnalytics: boolean;
}

const OPS_DASHBOARD_TTL_MS = 5 * 60 * 1000; // 5분 캐시

interface OpsCacheEntry {
  data: {
    leads: any[];
    users: any[];
    products: Map<string, string>;
    analytics: any;
    leadTruncated: boolean;
    analyticsTruncated: boolean;
  };
  expiresAt: number;
}

const opsDashboardCache = new Map<string, OpsCacheEntry>();

export function _resetOpsDashboardCacheForTests(): void {
  opsDashboardCache.clear();
}

export async function loadOpsDashboardData(params: {
  branchId?: string | null;
  fromStr: string;
  toStr: string;
  loadAnalytics: boolean;
}) {
  const cacheKey = `${params.fromStr}__${params.toStr}__${params.branchId ?? "all"}__${params.loadAnalytics}`;
  const now = Date.now();
  const cached = opsDashboardCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return {
      ...cached.data,
      products: new Map(cached.data.products),
    };
  }

  const fromKst = new Date(`${params.fromStr}T00:00:00+09:00`);
  const toNextKst = new Date(new Date(`${params.toStr}T00:00:00+09:00`).getTime() + 86400000);

  let leadQuery = firestore
    .collection("consultationRequests")
    .where("createdAt", ">=", Timestamp.fromDate(fromKst))
    .where("createdAt", "<", Timestamp.fromDate(toNextKst));

  if (params.branchId) {
    leadQuery = leadQuery.where("branchId", "==", params.branchId);
  }
  leadQuery = leadQuery.orderBy("createdAt", "desc").limit(5001);

  let usersQuery = firestore.collection("users").where("role", "in", FIELD_STAFF_ROLES);
  if (params.branchId) {
    usersQuery = usersQuery.where("branchId", "==", params.branchId);
  }

  const [leadSnap, usersSnap] = await Promise.all([
    leadQuery.get(),
    usersQuery.get(),
  ]);

  const leadTruncated = leadSnap.docs.length > 5000;
  const leadDocs = leadTruncated ? leadSnap.docs.slice(0, 5000) : leadSnap.docs;
  const leads = leadDocs.map((d) => ({ id: d.id, ...d.data() }));
  const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  const productIds = new Set<string>();
  for (const l of leads as any[]) {
    if (Array.isArray(l.planJson?.productIds)) {
      for (const id of l.planJson.productIds) if (typeof id === "string" && id.trim()) productIds.add(id.trim());
    }
    if (typeof l.planJson?.productId === "string" && l.planJson.productId.trim()) {
      productIds.add(l.planJson.productId.trim());
    }
  }

  const productsMap = new Map<string, string>();
  const idList = Array.from(productIds);
  for (let i = 0; i < idList.length; i += 30) {
    const chunk = idList.slice(i, i + 30);
    if (chunk.length === 0) continue;
    const pSnap = await firestore
      .collection("products")
      .where(FieldPath.documentId(), "in", chunk)
      .get();
    for (const doc of pSnap.docs) {
      const pData = doc.data();
      productsMap.set(doc.id, pData.name || pData.title || doc.id);
    }
  }

  let analytics = null;
  if (params.loadAnalytics) {
    analytics = await loadAnalyticsSummary({
      app: "customer",
      fromTs: fromKst.getTime(),
      toTs: toNextKst.getTime() - 1,
    });
  }

  const result = {
    leads,
    users,
    products: productsMap,
    analytics,
    leadTruncated,
    analyticsTruncated: Boolean(analytics?.truncated),
  };

  opsDashboardCache.set(cacheKey, {
    data: result,
    expiresAt: now + OPS_DASHBOARD_TTL_MS,
  });

  return {
    ...result,
    products: new Map(productsMap),
  };
}
