import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { toFirestoreDoc, fromFirestoreDoc } from "./admin.shared.js";
import { cachedRead, invalidateRead } from "./readCache.js";

export const SLUG_RE = /^[a-z0-9]{6,12}$/;
export const UTM_RE = /^[a-z0-9_.-]{1,40}$/;
const PHONE_LIKE_RE = /^[0-9-]{9,}$/;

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
  if (PHONE_LIKE_RE.test(trimmed)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "UTM 파라미터에 전화번호 형태(숫자·하이픈 9자 이상)는 입력할 수 없습니다.",
    });
  }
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

  const branchPart = input.branchId ? input.branchId : "hq";
  const nameDocId = `${branchPart}__${nameKey}`;
  const nameRef = firestore.collection("promoLinkNames").doc(nameDocId);
  const linkRef = firestore.collection("promoLinks").doc(input.slug);

  const now = new Date();
  const nameData = {
    nameKey,
    slug: input.slug,
    branchId: input.branchId,
    createdAt: now,
  };

  const linkData = {
    slug: input.slug,
    name,
    nameKey,
    utmSource,
    utmMedium,
    utmCampaign,
    branchId: input.branchId,
    createdById: input.createdById,
    createdByName: input.createdByName,
    createdAt: now,
  };

  try {
    await firestore.runTransaction(async (tx) => {
      const [nameSnap, linkSnap] = await Promise.all([
        tx.get(nameRef),
        tx.get(linkRef),
      ]);

      if (nameSnap.exists) {
        throw new TRPCError({ code: "CONFLICT", message: "같은 이름의 링크가 이미 있습니다" });
      }

      if (linkSnap.exists) {
        throw new TRPCError({ code: "CONFLICT", message: "이미 사용 중인 링크 주소입니다. 다시 시도해 주세요." });
      }

      tx.create(nameRef, toFirestoreDoc(nameData));
      tx.create(linkRef, toFirestoreDoc(linkData));
    });
    invalidateRead("promoLinks");
  } catch (err: any) {
    if (err instanceof TRPCError) throw err;
    const msg = String(err?.message || "");
    if (err?.code === 6 || err?.code === "ALREADY_EXISTS" || msg.includes("ALREADY_EXISTS") || msg.includes("already exists")) {
      throw new TRPCError({ code: "CONFLICT", message: "이미 사용 중인 링크 주소입니다. 다시 시도해 주세요." });
    }
    throw err;
  }
}

export async function listPromoLinks(
  branchScope: { kind: "all" } | { kind: "subset" | "only"; ids: string[] } | any,
  userRole?: string,
  userBranchId?: string | null
): Promise<PromoLink[]> {
  if (userRole === "manager" && !userBranchId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "소속 지점이 없습니다." });
  }

  const cacheKey = `promoLinks:${branchScope?.kind === "all" ? "all" : (branchScope?.ids || []).slice().sort().join(",")}`;
  return cachedRead(cacheKey, 60_000, async () => {
    let rawLinks: PromoLink[] = [];
    if (branchScope?.kind === "all") {
      const snap = await firestore.collection("promoLinks").limit(1000).get();
      rawLinks = snap.docs.map((d: any) => fromFirestoreDoc<PromoLink>(d));
    } else {
      const ids: string[] = branchScope?.ids || [];
      if (ids.length === 0) return [];
      const chunks = Array.from({ length: Math.ceil(ids.length / 10) }, (_, i) => ids.slice(i * 10, (i + 1) * 10));
      const snaps = await Promise.all(chunks.map((c) => firestore.collection("promoLinks").where("branchId", "in", c).limit(1000).get()));
      const docMap = new Map(snaps.flatMap((s: any) => s.docs).map((d: any) => [d.id, fromFirestoreDoc<PromoLink>(d)]));
      rawLinks = Array.from(docMap.values());
    }

    rawLinks.sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));
    return rawLinks.slice(0, 100);
  });
}

export function clearPromoLinksCache(): void {
  invalidateRead("promoLinks");
}
