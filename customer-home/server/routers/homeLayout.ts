import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, hqEditorProcedure, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import {
  getEditorState,
  saveDraft,
  publish,
  rollback,
} from "../db/homeLayoutStore.js";
import { checkHomeLayout } from "../db/homeLayoutCheck.js";

const MAX_LAYOUT_BYTES = 64 * 1024;

const layoutSchema = z.unknown().refine(
  (val) => {
    if (val === undefined || val === null) return true;
    try {
      return JSON.stringify(val).length <= MAX_LAYOUT_BYTES;
    } catch {
      return false;
    }
  },
  { message: "LAYOUT_TOO_LARGE" }
);

// Note: createAuditLog is performed atomically inside homeLayoutStore.publish/rollback

export const homeLayoutRouter = router({
  editorState: hqEditorProcedure.query(async () => {
    // 본사 전용 홈 편집 상태 조회 (지점 branchId 스코프 없음)
    const state = await getEditorState();
    return {
      pointer: state.pointer,
      draft: state.draft,
      published: state.published,
      draftRevisionId: state.pointer.draftRevisionId,
      publishedRevisionId: state.pointer.publishedRevisionId,
      history: state.history,
    };
  }),

  saveDraft: hqEditorProcedure
    .input(
      z.object({
        layout: layoutSchema,
        baseRevisionId: z.string().nullable().optional(),
        note: z.string().nullable().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actor = {
        id: ctx.user?.id || ctx.user?.openId || "anonymous",
        email: ctx.user?.email ?? null,
      };
      try {
        const res = await saveDraft({
          layout: input.layout,
          baseRevisionId: input.baseRevisionId ?? null,
          actor,
          note: input.note ?? null,
        });
        return { draftRevisionId: res.revisionId, revisionId: res.revisionId };
      } catch (err: any) {
        if (err instanceof TRPCError && err.code === "CONFLICT") throw err;
        if (err?.message === "DRAFT_CONFLICT" || err?.message?.includes("CONFLICT")) {
          throw new TRPCError({ code: "CONFLICT", message: "DRAFT_CONFLICT" });
        }
        throw err;
      }
    }),

  check: hqEditorProcedure
    .input(z.object({ layout: layoutSchema }))
    .mutation(async ({ input }) => {
      return await checkHomeLayout(input.layout);
    }),

  publish: presidentProcedure
    .input(
      z.object({
        draftRevisionId: z.string().min(1),
        expectedPublishedRevisionId: z.string().nullable().optional(),
        ignoreIssues: z.boolean().optional(),
        note: z.string().nullable().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const draftSnap = await firestore
        .collection("homeLayoutRevisions")
        .doc(input.draftRevisionId)
        .get();
      if (!draftSnap.exists || draftSnap.data()?.kind !== "draft") {
        throw new TRPCError({ code: "NOT_FOUND", message: "NOT_FOUND" });
      }
      const layout = draftSnap.data()?.layout;

      const { issues } = await checkHomeLayout(layout);
      if (issues.length > 0 && !input.ignoreIssues) {
        throw new TRPCError({
          code: "PRECONDITION_FAILED",
          message: `PRECONDITION_FAILED: ${issues.map((i) => i.code).join(", ")}`,
          cause: issues,
        });
      }

      const actor = {
        id: ctx.user?.id || ctx.user?.openId || "anonymous",
        email: ctx.user?.email ?? null,
      };
      const ignoredIssueCodes = input.ignoreIssues ? Array.from(new Set(issues.map((i) => i.code))) : [];

      try {
        const res = await publish({
          draftRevisionId: input.draftRevisionId,
          expectedPublishedRevisionId: input.expectedPublishedRevisionId ?? null,
          actor,
          ignoredIssueCodes,
          note: input.note ?? null,
        });
        return { publishedRevisionId: res.publishedRevisionId };
      } catch (err: any) {
        if (err instanceof TRPCError && err.code === "CONFLICT") throw err;
        if (err?.message === "PUBLISH_CONFLICT" || err?.message?.includes("CONFLICT")) {
          throw new TRPCError({ code: "CONFLICT", message: "PUBLISH_CONFLICT" });
        }
        throw err;
      }
    }),

  rollback: presidentProcedure
    .input(
      z.object({
        revisionId: z.string().min(1),
        expectedPublishedRevisionId: z.string().nullable().optional(),
        note: z.string().nullable().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actor = {
        id: ctx.user?.id || ctx.user?.openId || "anonymous",
        email: ctx.user?.email ?? null,
      };
      try {
        const res = await rollback({
          revisionId: input.revisionId,
          expectedPublishedRevisionId: input.expectedPublishedRevisionId ?? null,
          actor,
          note: input.note ?? null,
        });
        return { publishedRevisionId: res.publishedRevisionId };
      } catch (err: any) {
        if (err instanceof TRPCError && err.code === "CONFLICT") throw err;
        if (err?.message === "PUBLISH_CONFLICT" || err?.message?.includes("CONFLICT")) {
          throw new TRPCError({ code: "CONFLICT", message: "PUBLISH_CONFLICT" });
        }
        throw err;
      }
    }),
});
