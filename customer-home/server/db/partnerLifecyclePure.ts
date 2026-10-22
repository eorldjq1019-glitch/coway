export type ReferralUsage = {
  id: string;
  referralCode: string;
  consultationId: string;
  customerName: string;
  monthlyTotal: number;
  productIds: string[];
  createdAt: Date;
};

export interface ApprovePartnerResult {
  success: boolean;
  referralCode: string;
  code: string;
  branchId?: string;
  partnerName?: string;
  newlyApproved: boolean;
  skippedReason?: string;
}

export interface AttributionDispute {
  id: string;
  phone: string;
  firstCode: string;
  lastCode: string;
  rule: "first" | "last";
  status: "open" | "resolved";
  resolvedCode?: string;
  resolvedBy?: string;
  resolvedAt?: Date;
  createdAt: Date;
  existingId?: string;
  samePhone: boolean;
}

export function checkAutoApprovalEligibility(
  curData: any,
  opts?: { mode?: "manual" | "auto"; enabledAt?: Date }
): { allowed: boolean; skippedReason?: string } {
  if (opts?.mode !== "auto") return { allowed: true };
  const isPending = curData.partnerApprovalStatus === "pending";
  const isSourcePartner = curData.source === "partner_application";
  const ca = curData.createdAt;
  const cd = ca?.toDate ? ca.toDate() : (ca instanceof Date ? ca : (ca ? new Date(ca) : null));
  const isAfterEnabled = opts.enabledAt ? (cd ? cd.getTime() >= opts.enabledAt.getTime() : false) : true;
  if (!isPending || !isSourcePartner || !isAfterEnabled) {
    return {
      allowed: false,
      skippedReason: !isPending ? "not_pending" : (!isSourcePartner ? "not_partner_application" : "before_enabled_at"),
    };
  }
  return { allowed: true };
}

export function toAttributionDispute(data: any, id: string): AttributionDispute {
  return {
    id,
    phone: data?.phone || "",
    firstCode: data?.firstCode || "",
    lastCode: data?.lastCode || "",
    rule: data?.rule || "first",
    status: data?.status || "open",
    resolvedCode: data?.resolvedCode,
    resolvedBy: data?.resolvedBy,
    existingId: data?.existingId || undefined,
    samePhone: Boolean(data?.phoneHash),
    resolvedAt: data?.resolvedAt?.toDate ? data.resolvedAt.toDate() : undefined,
    createdAt: data?.createdAt?.toDate ? data.createdAt.toDate() : new Date(),
  };
}

export function computePreviousCodes(
  existingPrev: unknown,
  oldCode: string,
  newCode: string
): string[] {
  const prevList = Array.isArray(existingPrev) ? existingPrev : [];
  const raw = [...prevList, oldCode].filter(
    (c): c is string => typeof c === "string" && c.trim().length > 0 && c !== newCode
  );
  const seen = new Set<string>();
  const reversedDedup: string[] = [];
  for (let i = raw.length - 1; i >= 0; i--) {
    const code = raw[i];
    if (!seen.has(code)) {
      seen.add(code);
      reversedDedup.push(code);
    }
  }
  return reversedDedup.reverse().slice(-9);
}

function getStatusPriority(status: string | undefined): number {
  if (status === "paid") return 3;
  if (status === "confirmed") return 2;
  return 1;
}

function getCodeRecencyIndex(
  partnerId: string | undefined,
  currentCode: string,
  previousCodes: string[]
): number {
  if (partnerId === currentCode) return 0;
  const idxFromBack = previousCodes.lastIndexOf(partnerId || "");
  if (idxFromBack >= 0) {
    return 1 + (previousCodes.length - 1 - idxFromBack);
  }
  return 999999;
}

export function compareSettlementDocs(
  docA: { id: string; data?: () => any; status?: string; partnerId?: string },
  docB: { id: string; data?: () => any; status?: string; partnerId?: string },
  currentCode: string,
  previousCodes: string[]
): number {
  const dataA = typeof docA.data === "function" ? docA.data() : docA;
  const dataB = typeof docB.data === "function" ? docB.data() : docB;

  const prioA = getStatusPriority(dataA?.status);
  const prioB = getStatusPriority(dataB?.status);
  if (prioA !== prioB) return prioB - prioA;

  const recA = getCodeRecencyIndex(dataA?.partnerId, currentCode, previousCodes);
  const recB = getCodeRecencyIndex(dataB?.partnerId, currentCode, previousCodes);
  if (recA !== recB) return recA - recB;

  return docA.id.localeCompare(docB.id);
}

export function deduplicateMonthlySettlements<
  T extends { id: string; data?: () => any; yearMonth?: string }
>(
  docs: T[],
  currentCode: string,
  previousCodes: string[]
): T[] {
  const byYm = new Map<string, T[]>();
  for (const doc of docs) {
    const data = typeof doc.data === "function" ? doc.data() : doc;
    const ym = data?.yearMonth || doc.id.split("_")[0];
    if (!byYm.has(ym)) byYm.set(ym, []);
    byYm.get(ym)!.push(doc);
  }

  const result: T[] = [];
  Array.from(byYm.values()).forEach((group: T[]) => {
    group.sort((a: T, b: T) => compareSettlementDocs(a, b, currentCode, previousCodes));
    if (group[0]) result.push(group[0]);
  });

  return result.sort((a, b) => {
    const ymA = (typeof a.data === "function" ? a.data() : a)?.yearMonth || a.id.split("_")[0];
    const ymB = (typeof b.data === "function" ? b.data() : b)?.yearMonth || b.id.split("_")[0];
    return ymB.localeCompare(ymA);
  });
}
