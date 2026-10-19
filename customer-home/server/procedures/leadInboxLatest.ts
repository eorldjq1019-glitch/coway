import { z } from "zod";
import { firebaseAgentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "../db/collections.js";
import { resolveBranchScope } from "../leadAccessHelpers.js";
import { isPartnerApplication, sourceMatches, leadSourceChannel } from "../leadSourceMatch.js";

export const latestChange = firebaseAgentProcedure
  .input(
    z
      .object({
        scope: z.enum(["branch", "all"]).optional(),
        source: z.string().optional(),
        status: z.string().optional(),
        marketingConsent: z.boolean().optional(),
      })
      .optional()
  )
  .query(async ({ input, ctx }) => {
    const scope = resolveBranchScope(ctx.user, { scope: input?.scope });
    let latestDoc: FirebaseFirestore.DocumentSnapshot | null = null;

    let query: FirebaseFirestore.Query = firestore.collection(CONSULTATIONS);
    if (scope.kind === "only") {
      query = query.where("branchId", "==", scope.branchId);
    }

    const snap = await query
      .orderBy("updatedAt", "desc")
      .limit(1)
      .get();

    const filtered = snap.docs.filter((d: any) => {
      if (input?.source === "partner") return isPartnerApplication(d);
      if (input?.source) return sourceMatches(leadSourceChannel(d.data()?.source), input.source);
      return !isPartnerApplication(d);
    });
    latestDoc = filtered[0] ?? null;

    let latestUpdatedAt: string | null = null;
    if (latestDoc && latestDoc.exists) {
      const data = latestDoc.data();
      const raw = data?.updatedAt;
      if (raw) {
        if (typeof raw?.toDate === "function") {
          latestUpdatedAt = raw.toDate().toISOString();
        } else if (raw instanceof Date) {
          latestUpdatedAt = raw.toISOString();
        } else if (typeof raw?.toMillis === "function") {
          latestUpdatedAt = new Date(raw.toMillis()).toISOString();
        } else if (typeof raw === "string") {
          latestUpdatedAt = raw;
        }
      }
    }

    return { latestUpdatedAt };
  });
