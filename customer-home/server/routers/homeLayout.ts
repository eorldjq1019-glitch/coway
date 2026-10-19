import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, hqEditorProcedure, presidentProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { captureServerError } from "../_core/monitoring.js";
import { ALL_SECTION_IDS, DEFAULT_HOME_LAYOUT, normalizeHomeLayout } from "../../shared/homeLayout.js";
import { getEditorState, saveDraft, publish, rollback, loadPublishedHomeLayout } from "../db/homeLayoutStore.js";
import { checkHomeLayout } from "../db/homeLayoutCheck.js";
import { cachedPublicRead } from "../db/publicReadCache.js";
import { refreshPublicKey } from "../db/publicRefresh.js";

const MAX_BYTES = 65536;
const isWithinBytes = (val: unknown) => {
  try { return Buffer.byteLength(JSON.stringify(val ?? null), "utf8") <= MAX_BYTES; }
  catch { return false; }
};
const safeStr = (min: number, max: number) =>
  z.string().min(min).max(max).refine((s) => !/[<>]/.test(s), { message: "TAG_CHARS_FORBIDDEN" });

export const layoutSchema = z.object({
  version: z.number().int().optional(),
  sections: z.array(z.object({
    id: z.enum(ALL_SECTION_IDS as [string, ...string[]]),
    visible: z.boolean(),
  })).max(9),
  categoryShortcuts: z.array(z.object({
    name: safeStr(1, 20),
    subCategories: z.array(safeStr(1, 20)).max(10),
    fallbackQuery: safeStr(1, 30),
  })).max(8),
  recommendProductIds: z.array(z.string().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/)).max(8),
  productFinder: z.object({
    needs: z.record(safeStr(1, 20), z.array(safeStr(1, 30)).max(20)),
    spaces: z.record(safeStr(1, 20), z.array(safeStr(1, 30)).max(20)),
  }),
}).refine(isWithinBytes, { message: "LAYOUT_TOO_LARGE" });

const saveDraftInputSchema = z.object({
  layout: layoutSchema,
  baseRevisionId: z.string().nullable().optional(),
  note: z.string().max(200).refine((s) => !/[<>]/.test(s), "TAG_CHARS_FORBIDDEN").nullable().optional(),
}).refine(isWithinBytes, { message: "PAYLOAD_TOO_LARGE" });

const checkInputSchema = z.object({
  layout: layoutSchema,
}).refine(isWithinBytes, { message: "PAYLOAD_TOO_LARGE" });

async function handleLayoutErr(err: unknown, stage: string): Promise<never> {
  if (err instanceof TRPCError && ["CONFLICT", "NOT_FOUND", "PRECONDITION_FAILED", "FORBIDDEN", "BAD_REQUEST"].includes(err.code)) throw err;
  const msg = (err as any)?.message;
  if (msg === "DRAFT_CONFLICT" || msg === "PUBLISH_CONFLICT" || msg === "NOT_FOUND") throw new TRPCError({ code: msg === "NOT_FOUND" ? "NOT_FOUND" : "CONFLICT", message: msg });
  if (typeof msg === "string" && msg.includes("CONFLICT")) throw new TRPCError({ code: "CONFLICT", message: stage.includes("saveDraft") ? "DRAFT_CONFLICT" : "PUBLISH_CONFLICT" });
  await captureServerError(err, { stage });
  throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "잠시 후 다시 시도해 주세요." });
}

export const homeLayoutRouter = router({
  published: publicProcedure.query(async () => {
    // branchScope 무관 (전사 공통 공개 홈 레이아웃)
    try {
      return await cachedPublicRead("homeLayout", loadPublishedHomeLayout, { memoryMs: 5_000 });
    } catch {
      return { layout: normalizeHomeLayout(DEFAULT_HOME_LAYOUT), revisionId: null };
    }
  }),

  editorState: hqEditorProcedure.query(async () => {
    try {
      const state = await getEditorState();
      return {
        pointer: state.pointer,
        draft: state.draft,
        published: state.published,
        draftRevisionId: state.pointer.draftRevisionId,
        publishedRevisionId: state.pointer.publishedRevisionId,
        history: state.history,
      };
    } catch (err: any) {
      await handleLayoutErr(err, "homeLayout.editorState");
    }
  }),

  saveDraft: hqEditorProcedure
    .input(saveDraftInputSchema)
    .mutation(async ({ input, ctx }) => {
      const actor = {
        id: ctx.user?.id || ctx.user?.openId || "anonymous",
        email: ctx.user?.email ?? null,
      };
      try {
        const res = await saveDraft({
          layout: input.layout as any,
          baseRevisionId: input.baseRevisionId ?? null,
          actor,
          note: input.note ?? null,
        });
        return { draftRevisionId: res.revisionId, revisionId: res.revisionId };
      } catch (err: any) {
        await handleLayoutErr(err, "homeLayout.saveDraft");
      }
    }),

  check: hqEditorProcedure
    .input(checkInputSchema)
    .mutation(async ({ input }) => {
      try {
        return await checkHomeLayout(input.layout);
      } catch (err: any) {
        await handleLayoutErr(err, "homeLayout.check");
      }
    }),

  publish: presidentProcedure
    .input(
      z.object({
        draftRevisionId: z.string().min(1),
        expectedPublishedRevisionId: z.string().nullable().optional(),
        ignoreIssues: z.boolean().optional(),
        note: z.string().max(200).refine((s) => !/[<>]/.test(s), "TAG_CHARS_FORBIDDEN").nullable().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        const draftSnap = await firestore
          .collection("homeLayoutRevisions")
          .doc(input.draftRevisionId)
          .get();
        if (!draftSnap.exists || draftSnap.data()?.kind !== "draft") {
          throw new TRPCError({ code: "NOT_FOUND", message: "NOT_FOUND" });
        }
        const layout = draftSnap.data()?.layout;

        const { issues } = await checkHomeLayout(layout);
        const hasUnavailable = issues.some((i) => i.code === "CHECK_UNAVAILABLE");
        if (hasUnavailable) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "PRECONDITION_FAILED: CHECK_UNAVAILABLE (데이터 없이 게시할 수 없습니다.)",
            cause: issues,
          });
        }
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

        const res = await publish({
          draftRevisionId: input.draftRevisionId,
          expectedPublishedRevisionId: input.expectedPublishedRevisionId ?? null,
          actor,
          ignoredIssueCodes,
          note: input.note ?? null,
        });
        const refRes = await refreshPublicKey("homeLayout").catch((e) => ({ ok: false, reason: String(e) }));
        if (!refRes.ok) console.error("[homeLayout.publish] refreshPublicKey failed:", refRes.reason);
        return { publishedRevisionId: res.publishedRevisionId };
      } catch (err: any) {
        await handleLayoutErr(err, "homeLayout.publish");
      }
    }),

  rollback: presidentProcedure
    .input(
      z.object({
        revisionId: z.string().min(1),
        expectedPublishedRevisionId: z.string().nullable().optional(),
        note: z.string().max(200).refine((s) => !/[<>]/.test(s), "TAG_CHARS_FORBIDDEN").nullable().optional(),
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
        const refRes = await refreshPublicKey("homeLayout").catch((e) => ({ ok: false, reason: String(e) }));
        if (!refRes.ok) console.error("[homeLayout.rollback] refreshPublicKey failed:", refRes.reason);
        return { publishedRevisionId: res.publishedRevisionId };
      } catch (err: any) {
        await handleLayoutErr(err, "homeLayout.rollback");
      }
    }),
});
