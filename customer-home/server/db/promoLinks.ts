import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";
import { cachedRead, invalidateRead } from "./readCache.js";

export const SLUG_RE = /^[a-z0-9]{6,12}$/;
export const UTM_RE = /^[a-z0-9_.-]{1,40}$/;

export interface PromoLink {
  slug: string;
  name: string;
  nameKey: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  branchId: string | null;
  createdById: string;
  createdByName: string;
  createdAt: Date;
}

export interface PromoLinkWithCount extends PromoLink {
  consultationCount: number;
}

export interface CreatePromoLinkInput {
  name: string;
  slug: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  branchId: string | null;
  createdById: string;
  createdByName: string;
}

export function sanitizePromoLinkName(raw: string): string {
  return raw.replace(/[\r\n\t\x00-\x1f\x7f-\x9f]/g, "").trim();
}

export function normalizeNameKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function validateAndCleanUtm(utm: string | undefined | null): string {
  if (!utm) return "";
  const trimmed = utm.trim().toLowerCase();
  if (trimmed === "") return "";
  if (!UTM_RE.test(trimmed)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "UTM 파라미터는 1~40자 영소문자, 숫자, '-', '_', '.'만 사용할 수 있습니다.",
    });
  }
  return trimmed;
}

export async function createPromoLink(input: CreatePromoLinkInput): Promise<void> {
  const name = sanitizePromoLinkName(input.name || "");
  if (name.length < 1 || name.length > 40) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "링크 이름은 1~40자여야 합니다." });
  }

  if (!SLUG_RE.test(input.slug)) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "올바르지 않은 링크 코드 규격입니다." });
  }

  const utmSource = validateAndCleanUtm(input.utmSource);
  const utmMedium = validateAndCleanUtm(input.utmMedium);
  const utmCampaign = validateAndCleanUtm(input.utmCampaign);
  const nameKey = normalizeNameKey(name);

  // ponytail: 동시 생성 시 이름 중복 가능 — 데이터 손상 없음, 필요하면 트랜잭션
  let dupQuery: any = firestore.collection("promoLinks").where("nameKey", "==", nameKey);
  dupQuery = input.branchId === null ? dupQuery.where("branchId", "==", null) : dupQuery.where("branchId", "==", input.branchId);
  const dupSnap = await dupQuery.limit(1).get();
  if (!dupSnap.empty) {
    throw new TRPCError({ code: "CONFLICT", message: "같은 이름의 링크가 이미 있습니다" });
  }

  const docData = {
    slug: input.slug,
    name,
    nameKey,
    utmSource,
    utmMedium,
    utmCampaign,
    branchId: input.branchId,
    createdById: input.createdById,
    createdByName: input.createdByName,
    createdAt: new Date(),
  };

  try {
    await firestore.collection("promoLinks").doc(input.slug).create(toFirestoreDoc(docData));
    invalidateRead("promoLinks");
  } catch (err: any) {
    if (err?.code === 6 || err?.code === "ALREADY_EXISTS" || String(err?.message || "").includes("ALREADY_EXISTS") || String(err?.message || "").includes("already exists")) {
      throw new TRPCError({ code: "CONFLICT", message: "이미 사용 중인 링크 주소입니다. 다시 시도해 주세요." });
    }
    throw err;
  }
}

export async function listPromoLinks(
  branchScope: { kind: "all" } | { kind: "subset" | "only"; ids: string[] } | any,
  userRole?: string,
  userBranchId?: string | null
): Promise<PromoLinkWithCount[]> {
  if (userRole === "manager" && !userBranchId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "소속 지점이 없습니다." });
  }

  const cacheKey = `promoLinks:${branchScope?.kind === "all" ? "all" : (branchScope?.ids || []).slice().sort().join(",")}`;
  return cachedRead(cacheKey, 60_000, async () => {
    let rawLinks: PromoLink[] = [];
    if (branchScope?.kind === "all") {
      const snap = await firestore.collection("promoLinks").limit(2000).get();
      rawLinks = snap.docs.map((d: any) => fromFirestoreDoc<PromoLink>(d));
    } else {
      const ids: string[] = branchScope?.ids || [];
      if (ids.length === 0) return [];
      const chunks = Array.from({ length: Math.ceil(ids.length / 10) }, (_, i) => ids.slice(i * 10, (i + 1) * 10));
      const snaps = await Promise.all(chunks.map((c) => firestore.collection("promoLinks").where("branchId", "in", c).limit(2000).get()));
      const docMap = new Map(snaps.flatMap((s: any) => s.docs).map((d: any) => [d.id, fromFirestoreDoc<PromoLink>(d)]));
      rawLinks = Array.from(docMap.values());
    }

    rawLinks.sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));

    return Promise.all(
      rawLinks.map(async (link) => {
        let count = 0;
        try {
          const snap = await firestore.collection("consultationRequests").where("source.landingSlug", "==", link.slug).count().get();
          count = (typeof snap.data === "function" ? snap.data()?.count : (snap as any)?.data?.count) ?? 0;
        } catch {
          count = 0;
        }
        return { ...link, consultationCount: count };
      })
    );
  });
}

export function clearPromoLinksCache(): void {
  invalidateRead("promoLinks");
}
