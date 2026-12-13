/**
 * 구글시트 업로드로 유입 인원 일괄 추가 (장팀장렌탈 유입 채널 통합).
 * 메타 광고 시트(A)·카톡 상담 시트(B)를 CSV 로 받아 미리보기 → 확정.
 * 팀장 이상만. 지점 판정은 수기 등록(manualConsultation)과 같다. 연락처 기준 중복은 건너뛴다.
 * 고객에게 문자·알림톡은 보내지 않는다(일괄 등록이라 발송 폭탄 방지).
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure } from "../_core/trpc.js";
import { createAuditLog } from "../db.js";
import { computePhoneHash } from "../db/leadCrypto.js";
import { normalizeRole } from "../_core/roles.js";
import { getOrganizationUnitFresh } from "../db/business.org.js";
import { getSlaMinutes } from "../db/slaConfig.js";
import { LEAD_IMPORT_MAX_ROWS, LEAD_IMPORT_SOURCES } from "../../shared/leadImport.js";
import { findExistingPhoneHashes, leadImportDoc, writeImportedLeads } from "../db/leadImportStore.js";

const opt = (max: number) => z.string().trim().max(max).optional();
export const leadImportRowSchema = z.object({
  rowNo: z.number().int().min(2).max(100000),
  name: z.string().trim().min(1).max(80),
  phone: z.string().regex(/^0\d{8,10}$/),
  note: opt(2000),
  receivedAt: z.string().datetime().optional(),
  product: opt(120),
  region: opt(120),
  campaign: opt(120),
});

const rowsInput = z.object({
  source: z.enum(LEAD_IMPORT_SOURCES),
  rows: z.array(leadImportRowSchema).min(1).max(LEAD_IMPORT_MAX_ROWS),
});

export const commitLeadImportInput = rowsInput.extend({
  branchId: z.string().min(1).max(64).nullable().optional(),
  requestId: z.string().uuid(),
});

type Actor = { openId?: string; role?: string | null; branchId?: string | null } | null | undefined;

async function resolveBranch(user: Actor, requested: string | null | undefined): Promise<string | null> {
  const role = normalizeRole(user?.role);
  if (role === "president" || role === "super_admin") {
    if (typeof requested !== "string" || requested.trim().length === 0) return null;
    const found = await getOrganizationUnitFresh(requested);
    if (!found || found.active !== 1 || found.unitType !== "branch") {
      throw new TRPCError({ code: "BAD_REQUEST", message: "존재하지 않는 지점입니다." });
    }
    return found.id;
  }
  if (!user?.branchId) throw new TRPCError({ code: "FORBIDDEN", message: "소속 지점이 지정되지 않은 계정입니다." });
  return user.branchId;
}

function withHashes<T extends { phone: string }>(rows: T[]): Array<T & { phoneHash: string }> {
  return rows.map((r) => ({ ...r, phoneHash: computePhoneHash(r.phone) }));
}

/** 미리보기: DB 에 이미 있는 연락처를 표시한다. 아무것도 쓰지 않는다. */
export const previewLeadImport = managerProcedure.input(rowsInput).mutation(async ({ input }) => {
  const hashed = withHashes(input.rows);
  const existing = await findExistingPhoneHashes(hashed.map((r) => r.phoneHash));
  const existingRowNos = hashed.filter((r) => existing.has(r.phoneHash)).map((r) => r.rowNo);
  return { total: hashed.length, newCount: hashed.length - existingRowNos.length, existingRowNos };
});

export const commitLeadImport = managerProcedure.input(commitLeadImportInput).mutation(async ({ input, ctx }) => {
  const actorId = ctx.user?.openId ?? "manager";
  const actorName = ctx.user?.name ?? ctx.user?.email ?? "관리자";
  const branchId = await resolveBranch(ctx.user, input.branchId);
  const importRef = leadImportDoc(input.requestId);

  const prior = await importRef.get();
  if (prior.exists) {
    const data = prior.data();
    if (data?.createdBy !== actorId) throw new TRPCError({ code: "CONFLICT", message: "CONFLICT: 이미 다른 계정이 쓴 업로드 번호입니다." });
    if (data?.status === "done") return { ...(data.summary as object), duplicate: true };
  } else {
    await importRef.create({ createdBy: actorId, source: input.source, branchId, status: "running", rowCount: input.rows.length, createdAt: new Date() });
  }

  const hashed = withHashes(input.rows);
  const existing = await findExistingPhoneHashes(hashed.map((r) => r.phoneHash));
  const toWrite = hashed.filter((r) => !existing.has(r.phoneHash));
  const now = new Date();
  const slaDueAt = new Date(now.getTime() + (await getSlaMinutes("normal")) * 60000);

  const createdIds = await writeImportedLeads(toWrite, { source: input.source, requestId: input.requestId, branchId, actorId, actorName, now, slaDueAt });
  const summary = {
    success: true,
    total: hashed.length,
    created: createdIds.length,
    skippedExisting: hashed.length - toWrite.length,
    skippedRowNos: hashed.filter((r) => existing.has(r.phoneHash)).map((r) => r.rowNo),
  };

  await createAuditLog({
    actorId,
    actorEmail: ctx.user?.email ?? null,
    action: "consultation.sheet_import",
    entityType: "consultation",
    entityId: input.requestId,
    afterJson: { source: input.source, branchId, total: summary.total, created: summary.created, skippedExisting: summary.skippedExisting, consultationIds: createdIds },
  });
  await importRef.set({ status: "done", summary, finishedAt: new Date() }, { merge: true });
  return summary;
});

export const leadImportProcedures = { previewLeadImport, commitLeadImport };
