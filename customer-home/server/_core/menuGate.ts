import { TRPCError } from "@trpc/server";
import { canAccessMenu, FIELD_STAFF_MENU_ROLES, type MenuId } from "../../shared/roleMenuPerms.js";
import { MENU_EXPAND_PROCEDURES, MENU_RESTRICT_PROCEDURES } from "../../shared/menuProcedureMap.js";
import { getRoleMenuGrants } from "../db/roleMenuPerms.js";
import { enforcePartnerFlag } from "./partnerFlagGate.js";

export const MENU_OFF_ERR_MSG = "직급별 메뉴 권한에서 꺼진 메뉴의 기능입니다. 대표에게 요청하세요.";
export const MENU_DEGRADED_ERR_MSG = "메뉴 권한표를 불러오지 못해 잠시 막았습니다. 잠시 후 다시 시도하세요.";

const FIELD_ROLES: readonly string[] = FIELD_STAFF_MENU_ROLES;
const NONE: readonly MenuId[] = [];

function menusOf(map: Readonly<Record<string, readonly MenuId[]>>, path: string): readonly MenuId[] {
  return Object.hasOwn(map, path) ? map[path] : NONE;
}

function deny(message: string): never {
  throw new TRPCError({ code: "FORBIDDEN", message });
}

// PL-RP2: 빌더(agent·manager·branchManager·president)의 직급 목록 판정을 대신한다.
export async function enforceRole(path: string, role: string | undefined, allowed: readonly string[], message: string): Promise<void> {
  await enforcePartnerFlag(path);
  const r = role ?? "";
  const inBuilder = allowed.includes(r);
  const expand = menusOf(MENU_EXPAND_PROCEDURES, path);
  const gated = [...expand, ...menusOf(MENU_RESTRICT_PROCEDURES, path)];
  // 0. 현장 3직급이 아니거나 지도에 없는 경로: 지금과 같다(권한표를 읽지 않는다).
  if (!FIELD_ROLES.includes(r) || gated.length === 0) {
    if (!inBuilder) deny(message);
    return;
  }
  // 1. 빌더 목록 밖 현장 직급: EXPAND 메뉴 중 하나라도 켜져 있으면 허용, 아니면 빌더 문구로 거부(RESTRICT 는 보지 않는다).
  if (!inBuilder) {
    if (expand.length === 0) deny(message);
    const { grants } = await getRoleMenuGrants();
    if (!expand.some((m) => canAccessMenu(r, m, grants))) deny(message);
    return;
  }
  // 2. 빌더 목록 안 현장 직급: EXPAND ∪ RESTRICT 메뉴가 전부 꺼져 있으면 거부, 하나라도 켜져 있으면 빌더 판정(허용).
  const { grants, degraded } = await getRoleMenuGrants();
  if (!gated.some((m) => canAccessMenu(r, m, grants))) deny(degraded ? MENU_DEGRADED_ERR_MSG : MENU_OFF_ERR_MSG);
}
