import { TRPCError } from "@trpc/server";
import { firestore } from "../_core/firestore.js";
import { txAuditLog } from "./txAudit.js";
import {
  MENU_IDS,
  FIELD_STAFF_MENU_ROLES,
  defaultGrants,
  fillLateMenuDefaults,
  normalizeGrants,
  canAccessMenu,
  type MenuId,
  type RoleMenuGrants,
} from "../../shared/roleMenuPerms.js";

const COLLECTION_NAME = "systemConfigs";
const DOC_ID = "roleMenuPermissions";

interface RoleMenuPermsDoc {
  grants: RoleMenuGrants;
  updatedAt: Date;
  updatedBy: string;
  version: number;
}

export interface RoleMenuGrantsResult {
  grants: RoleMenuGrants;
  version: number | null;
  degraded: boolean;
}

let cache: { at: number; grants: RoleMenuGrants; version: number } | null = null;

export function __resetRoleMenuCache(): void {
  cache = null;
}

export async function getRoleMenuGrants(opts?: { bypassCache?: boolean }): Promise<RoleMenuGrantsResult> {
  if (!opts?.bypassCache && cache && Date.now() - cache.at < 60_000) {
    return { grants: cache.grants, version: cache.version, degraded: false };
  }

  try {
    const docRef = firestore.collection(COLLECTION_NAME).doc(DOC_ID);
    const snap = await Promise.race([
      docRef.get(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("ROLE_MENU_PERMS_READ_TIMEOUT")), 1500)),
    ]);

    if (!snap.exists) {
      const dflt = defaultGrants();
      cache = { at: Date.now(), grants: dflt, version: 0 };
      return { grants: dflt, version: 0, degraded: false };
    }

    const data = snap.data() as Partial<RoleMenuPermsDoc> | undefined;
    const version = typeof data?.version === "number" && Number.isInteger(data.version) && data.version >= 0
      ? data.version
      : 0;
    const grants = normalizeGrants(fillLateMenuDefaults(data?.grants));
    cache = { at: Date.now(), grants, version };
    return { grants, version, degraded: false };
  } catch {
    // Fail-closed: 현장 3직급 전부 false, version: null, degraded: true. 캐시하지 않음.
    return {
      grants: normalizeGrants(null),
      version: null,
      degraded: true,
    };
  }
}

export interface SaveRoleMenuGrantsInput {
  grants: unknown;
  expectedVersion: number;
  actorId: string;
  actorEmail?: string | null;
}

export async function saveRoleMenuGrants(input: SaveRoleMenuGrantsInput): Promise<{ success: boolean; version: number }> {
  const result = await firestore.runTransaction(async (tx) => {
    const docRef = firestore.collection(COLLECTION_NAME).doc(DOC_ID);
    const snap = await tx.get(docRef);

    let curVersion = 0;
    let beforeGrants: RoleMenuGrants;
    if (snap.exists) {
      const d = snap.data() as Partial<RoleMenuPermsDoc> | undefined;
      curVersion = typeof d?.version === "number" ? d.version : 0;
      beforeGrants = normalizeGrants(fillLateMenuDefaults(d?.grants));
    } else {
      curVersion = 0;
      beforeGrants = defaultGrants();
    }

    if (curVersion !== input.expectedVersion) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "다른 관리자가 먼저 바꿨습니다 — 새로고침 후 다시 시도해주세요.",
      });
    }

    const nextVersion = curVersion + 1;
    const normalizedGrants = normalizeGrants(input.grants);

    const changedKeys: string[] = [];
    for (const menuId of MENU_IDS) {
      for (const role of FIELD_STAFF_MENU_ROLES) {
        const beforeVal = beforeGrants[menuId]?.[role] === true;
        const afterVal = normalizedGrants[menuId]?.[role] === true;
        if (beforeVal !== afterVal) {
          changedKeys.push(`${menuId}.${role}:${beforeVal}->${afterVal}`);
        }
      }
    }

    tx.set(docRef, {
      grants: normalizedGrants,
      version: nextVersion,
      updatedAt: new Date(),
      updatedBy: input.actorId,
    });

    const auditActionUpdate = "roleMenuPerms.update";
    const auditId = `roleMenu_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    txAuditLog(tx, auditId, {
      actorId: input.actorId,
      actorEmail: input.actorEmail ?? null,
      action: auditActionUpdate,
      entityType: "systemConfigs",
      entityId: "roleMenuPermissions",
      beforeJson: { version: curVersion, grants: beforeGrants },
      afterJson: { version: nextVersion, grants: normalizedGrants, changedKeys },
      createdAt: new Date(),
    });

    return { success: true, version: nextVersion };
  });

  __resetRoleMenuCache();
  return result;
}

export async function menuGrantsForRole(role: unknown): Promise<Record<MenuId, boolean>> {
  const { grants } = await getRoleMenuGrants();
  const res = {} as Record<MenuId, boolean>;
  for (const id of MENU_IDS) {
    res[id] = canAccessMenu(role, id, grants);
  }
  return res;
}
