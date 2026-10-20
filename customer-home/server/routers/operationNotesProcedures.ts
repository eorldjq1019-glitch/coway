import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { firebaseAdminProcedure } from "../_core/trpc.js";
import { firestore } from "../_core/firestore.js";
import { createAuditLog } from "../db.js";
import {
  createOperationNote,
  listOperationNotesByDay,
  updateOperationNote,
  deleteOperationNote,
  type OperationNotePriority,
} from "../db/operationNotes.js";
import { ymdKst } from "../../shared/kst.js";

export const operationNotesProcedures = {
  operationNotes: firebaseAdminProcedure
    .input(
      z.object({
        entityType: z.string().max(64),
        entityId: z.string().max(128),
        dateKst: z.string().max(10).optional(),
        pageSize: z.number().int().min(1).max(100).optional(),
        cursor: z.string().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
      if (input.entityType === "branch" && !isMaster && (!ctx.user?.branchId || input.entityId !== ctx.user.branchId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 인수인계 메모는 조회할 수 없습니다." });
      }
      const dateKst = input.dateKst || ymdKst();
      return listOperationNotesByDay({
        entityType: input.entityType,
        entityId: input.entityId,
        dateKst,
        pageSize: input.pageSize ?? 10,
        cursor: input.cursor,
      });
    }),

  addOperationNote: firebaseAdminProcedure
    .input(
      z.object({
        entityType: z.string().max(64),
        entityId: z.string().max(128),
        body: z.string().min(1).max(2000),
        priority: z.enum(["urgent", "important", "normal"]).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
      if (input.entityType === "branch" && !isMaster && (!ctx.user?.branchId || input.entityId !== ctx.user.branchId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 인수인계 메모는 작성할 수 없습니다." });
      }
      const authorId = ctx.user?.openId ?? "firebase-admin";
      const priority: OperationNotePriority = input.priority ?? "normal";
      await createOperationNote({
        entityType: input.entityType,
        entityId: input.entityId,
        authorId,
        body: input.body,
        priority,
      });
      await createAuditLog({
        actorId: authorId,
        actorEmail: ctx.user?.email ?? null,
        action: "operation_note.create",
        entityType: input.entityType,
        entityId: input.entityId,
        afterJson: { bodyLength: input.body.length, priority },
      });
      return { success: true };
    }),

  acknowledgeOperationNote: firebaseAdminProcedure
    .input(z.object({ noteId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "firebase-admin";
      const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
      const snap = await firestore.collection("operationNotes").doc(input.noteId).get();
      if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "메모를 찾을 수 없습니다." });
      const data = snap.data();
      if (!isMaster && data?.entityType === "branch" && (!ctx.user?.branchId || data.entityId !== ctx.user.branchId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 인수인계 메모는 확인할 수 없습니다." });
      }
      await firestore.collection("operationNotes").doc(input.noteId).set(
        { acknowledgedBy: actorId, acknowledgedAt: new Date() },
        { merge: true }
      );
      return { success: true };
    }),

  updateOperationNote: firebaseAdminProcedure
    .input(
      z.object({
        noteId: z.string().min(1),
        body: z.string().min(1).max(2000),
        priority: z.enum(["urgent", "important", "normal"]).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "firebase-admin";
      const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
      const snap = await firestore.collection("operationNotes").doc(input.noteId).get();
      if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "메모를 찾을 수 없습니다." });
      const data = snap.data();

      if (!isMaster && data?.entityType === "branch" && (!ctx.user?.branchId || data.entityId !== ctx.user.branchId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 인수인계 메모는 수정할 수 없습니다." });
      }
      const isAuthor = Boolean(data?.authorId && data.authorId === actorId);
      if (!isAuthor && !isMaster) {
        throw new TRPCError({ code: "FORBIDDEN", message: "작성자 본인 또는 대표만 수정할 수 있습니다." });
      }

      await updateOperationNote(input.noteId, {
        body: input.body,
        priority: input.priority,
        editedBy: actorId,
      });

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "operation_note.update",
        entityType: data?.entityType || "branch",
        entityId: data?.entityId || "",
        afterJson: {
          noteId: input.noteId,
          bodyLength: input.body.length,
          ...(input.priority ? { priority: input.priority } : {}),
        },
      });
      return { success: true };
    }),

  deleteOperationNote: firebaseAdminProcedure
    .input(z.object({ noteId: z.string().min(1) }))
    .mutation(async ({ input, ctx }) => {
      const actorId = ctx.user?.openId ?? "firebase-admin";
      const isMaster = ctx.user?.role === "president" || ctx.user?.role === "super_admin";
      const snap = await firestore.collection("operationNotes").doc(input.noteId).get();
      if (!snap.exists) throw new TRPCError({ code: "NOT_FOUND", message: "메모를 찾을 수 없습니다." });
      const data = snap.data();

      if (!isMaster && data?.entityType === "branch" && (!ctx.user?.branchId || data.entityId !== ctx.user.branchId)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "타 지점 인수인계 메모는 삭제할 수 없습니다." });
      }
      const isAuthor = Boolean(data?.authorId && data.authorId === actorId);
      if (!isAuthor && !isMaster) {
        throw new TRPCError({ code: "FORBIDDEN", message: "작성자 본인 또는 대표만 삭제할 수 있습니다." });
      }

      await deleteOperationNote(input.noteId, actorId);

      await createAuditLog({
        actorId,
        actorEmail: ctx.user?.email ?? null,
        action: "operation_note.delete",
        entityType: data?.entityType || "branch",
        entityId: data?.entityId || "",
        afterJson: {
          noteId: input.noteId,
          bodyLength: typeof data?.body === "string" ? data.body.length : 0,
        },
      });
      return { success: true };
    }),
};
