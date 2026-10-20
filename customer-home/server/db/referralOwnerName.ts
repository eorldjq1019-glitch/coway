import { firestore } from "../_core/firestore.js";
import { consultationDoc } from "./collections.js";
import { decryptLeadField } from "./leadCrypto.js";
import { cachedRead } from "./readCache.js";

export interface ReferralOwnerResolvable {
  code: string;
  label?: string;
  ownerName?: string | null;
  ownerConsultationId?: string | null;
  partnerId?: string | null;
  consultationId?: string | null;
  [key: string]: unknown;
}

function isMasked(name: unknown): boolean {
  return typeof name === "string" && name.includes("*");
}

function getConsultationId(item: ReferralOwnerResolvable): string | null {
  const id = item.ownerConsultationId || item.partnerId || item.consultationId;
  return typeof id === "string" && id.trim().length > 0 ? id.trim() : null;
}

export async function resolveOwnerNames<T extends ReferralOwnerResolvable>(
  codes: T[]
): Promise<T[]> {
  if (!Array.isArray(codes) || codes.length === 0) return codes ?? [];

  const targets = codes.filter((c) => {
    const masked = isMasked(c.ownerName) || (!c.ownerName && isMasked(c.label));
    return Boolean(masked && getConsultationId(c));
  });

  if (targets.length === 0) return codes.slice();

  const uniqueConsultationIds = Array.from(
    new Set(targets.map((c) => getConsultationId(c) as string))
  ).sort();

  const cacheKey = `referralOwnerNames:${uniqueConsultationIds.join(",")}`;
  const nameMap = await cachedRead(cacheKey, 60_000, async () => {
    const refs = uniqueConsultationIds.map((id) => consultationDoc(id));
    const snaps = await firestore.getAll(...refs);

    const map: Record<string, string> = {};
    for (const snap of snaps) {
      if (!snap || !snap.exists) continue;
      const data = (typeof snap.data === "function" ? snap.data() : {}) as Record<string, unknown>;
      const rawName = typeof data.name === "string" && data.name
        ? data.name
        : (typeof data.customerName === "string" ? data.customerName : "");
      if (!rawName) continue;
      try {
        const decrypted = decryptLeadField(rawName, false);
        if (decrypted && decrypted !== "[복호화 오류]" && decrypted.trim().length > 0) {
          map[snap.id] = decrypted.trim();
        }
      } catch {
        // 복호화 오류 시 콘솔/오류 로그에 이름 남기지 않음
      }
    }
    return map;
  });

  return codes.map((item) => {
    const consultId = getConsultationId(item);
    if (!consultId) return item;
    const realName = nameMap[consultId];
    if (!realName) return item;

    let newLabel = item.label ?? "";
    if (item.ownerName && typeof item.label === "string" && item.label.includes(item.ownerName)) {
      newLabel = item.label.replaceAll(item.ownerName, realName);
    } else if (isMasked(item.label)) {
      newLabel = realName;
    }

    const updated: any = {
      ...item,
      ownerName: realName,
      label: newLabel,
    };
    if (typeof (item as any).partnerName === "string" && (isMasked((item as any).partnerName) || (item as any).partnerName === item.ownerName)) {
      updated.partnerName = realName;
    }
    return updated;
  });
}
