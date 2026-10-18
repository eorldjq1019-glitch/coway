import { z } from "zod";
import { firebaseAgentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { CONSULTATIONS } from "../db/collections.js";
import { resolveBranchScope } from "../leadAccessHelpers.js";

export const latestChange = firebaseAgentProcedure
  .input(
    z
      .object({
        scope: z.enum(["my", "branch", "all", "unassigned"]).optional(),
        source: z.string().optional(),
        status: z.string().optional(),
        marketingConsent: z.boolean().optional(),
      })
      .optional()
  )
  .query(async ({ input, ctx }) => {
    const scope = resolveBranchScope(ctx.user, { scope: input?.scope });
    let latestDoc: FirebaseFirestore.DocumentSnapshot | null = null;

    if (scope.kind === "unassigned") {
      const snap = await firestore
        .collection(CONSULTATIONS)
        .where("branchId", "==", null)
        .orderBy("updatedAt", "desc")
        .limit(1)
        .get();
      latestDoc = snap.docs[0] ?? null;
    } else if (input?.scope === "my" && ctx.user?.openId) {
      if (scope.kind === "only") {
        const snap = await firestore
          .collection(CONSULTATIONS)
          .where("branchId", "==", scope.branchId)
          .where("assignedToUserId", "==", ctx.user.openId)
          .orderBy("updatedAt", "desc")
          .limit(1)
          .get();
        latestDoc = snap.docs[0] ?? null;
      } else {
        const snap = await firestore
          .collection(CONSULTATIONS)
          .where("assignedToUserId", "==", ctx.user.openId)
          .orderBy("updatedAt", "desc")
          .limit(1)
          .get();
        latestDoc = snap.docs[0] ?? null;
      }
    } else {
      if (scope.kind === "only") {
        const snap = await firestore
          .collection(CONSULTATIONS)
          .where("branchId", "==", scope.branchId)
          .orderBy("updatedAt", "desc")
          .limit(1)
          .get();
        latestDoc = snap.docs[0] ?? null;
      } else {
        const snap = await firestore
          .collection(CONSULTATIONS)
          .orderBy("updatedAt", "desc")
          .limit(1)
          .get();
        latestDoc = snap.docs[0] ?? null;
      }
    }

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
