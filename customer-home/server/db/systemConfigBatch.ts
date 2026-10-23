import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { firestore } from "../_core/firestore.js";
import { isServerSecretKey } from "./admin.systemConfig.js";
import { toFirestoreDoc } from "./admin.shared.js";
import { invalidatePublicRead } from "./publicReadCache.js";
import { isDeveloperOnlyKey } from "../systemConfigKeys.js";
import { createAuditLog } from "./auditLogs.js";

export const slaConfigSchema = z
  .object({
    emergencySla: z.number().int().min(5).max(120),
    normalSla: z.number().int().min(30).max(1440),
  })
  .strict();

export const autoAssignConfigSchema = z
  .object({
    enabled: z.boolean(),
    onlyOnDuty: z.boolean(),
    workStart: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
    workEnd: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  })
  .strict()
  .refine((data) => data.workStart < data.workEnd, {
    message: "workStart must be before workEnd",
  });

export function validateSingleConfigValue(key: string, valueJson: unknown): unknown {
  if (key === "sla") {
    const parsed = slaConfigSchema.safeParse(valueJson);
    if (!parsed.success) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid sla config" });
    return parsed.data;
  }
  if (key === "autoAssign") {
    const parsed = autoAssignConfigSchema.safeParse(valueJson);
    if (!parsed.success) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid autoAssign config" });
    return parsed.data;
  }
  return valueJson;
}

export function validateBatchEntries(
  entries: { key: string; valueJson: unknown; isSecret?: number }[],
  isDeveloper: boolean
): { key: string; valueJson: unknown; isSecret: number }[] {
  const seenKeys = new Set<string>();
  const validated: { key: string; valueJson: unknown; isSecret: number }[] = [];

  for (const entry of entries) {
    const trimmedKey = entry.key.trim();
    if (!/^[A-Za-z0-9_.:-]{1,64}$/.test(trimmedKey)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "잘못된 설정 키 형식입니다." });
    }
    if (seenKeys.has(trimmedKey)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "중복된 설정 키입니다." });
    }
    seenKeys.add(trimmedKey);

    if (trimmedKey !== "sla" && trimmedKey !== "autoAssign") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "saveMany는 sla, autoAssign 키만 지원합니다.",
      });
    }

    if (isDeveloperOnlyKey(trimmedKey) && !isDeveloper) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "[보안 차단] 개발자 전용 설정 키는 개발자 권한이 필요합니다.",
      });
    }

    const finalValue = validateSingleConfigValue(trimmedKey, entry.valueJson);

    validated.push({
      key: trimmedKey,
      valueJson: finalValue,
      isSecret: entry.isSecret ?? 0,
    });
  }

  return validated;
}

export async function setSystemConfigs(
  entries: { key: string; valueJson: unknown; isSecret?: number }[],
  actor: { id: string; email?: string | null } | string
) {
  const actorId = typeof actor === "string" ? actor : actor.id;
  const batch = firestore.batch();

  for (const entry of entries) {
    const secretFlag = isServerSecretKey(entry.key, entry.isSecret) ? 1 : 0;
    const values = {
      key: entry.key,
      valueJson: entry.valueJson,
      isSecret: secretFlag,
      updatedBy: actorId,
      updatedAt: new Date(),
    };
    batch.set(
      firestore.collection("systemConfigurations").doc(entry.key),
      toFirestoreDoc(values as Record<string, unknown>),
      { merge: true }
    );
  }

  await batch.commit();
  await invalidatePublicRead("sysconf");
}

export async function saveManySystemConfigs(
  entries: { key: string; valueJson: unknown; isSecret?: number }[],
  actor: { id: string; email?: string | null },
  isDeveloper: boolean
) {
  const validEntries = validateBatchEntries(entries, isDeveloper);
  await setSystemConfigs(validEntries, actor);
  for (const entry of validEntries) {
    await createAuditLog({
      actorId: actor.id,
      actorEmail: actor.email ?? null,
      action: "system_config.save",
      entityType: "system_configuration",
      entityId: entry.key,
      afterJson: { isSecret: entry.isSecret, key: entry.key },
    });
  }
  return { success: true };
}
