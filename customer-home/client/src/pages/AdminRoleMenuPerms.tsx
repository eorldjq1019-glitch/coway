import React, { useState, useEffect } from "react";
import { AlertCircle, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useI18n } from "@/lib/i18n/useI18n";
import { trpc } from "@/lib/trpc";
import {
  defaultGrants,
  normalizeGrants,
  PRESIDENT_ONLY_MENUS,
  type RoleMenuGrants,
  type MenuId,
  FIELD_STAFF_MENU_ROLES,
  type FieldStaffMenuRole,
} from "@shared/roleMenuPerms";
import { ROLE_LABEL_KEYS, MENU_META_LIST } from "@/lib/roleMenuPermsTexts";
import AdminShell from "./AdminShell";

export default function AdminRoleMenuPerms() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const permsQuery = trpc.roleMenuPerms.get.useQuery();
  const saveMutation = trpc.roleMenuPerms.save.useMutation();

  const [grants, setGrants] = useState<RoleMenuGrants | null>(null);
  const [expectedVersion, setExpectedVersion] = useState<number | null>(null);
  const [conflictMsg, setConflictMsg] = useState<string | null>(null);

  const isLocked = (id: MenuId) => PRESIDENT_ONLY_MENUS.includes(id);

  useEffect(() => {
    if (permsQuery.data) {
      setGrants(permsQuery.data.grants);
      setExpectedVersion(permsQuery.data.version ?? 0);
    }
  }, [permsQuery.data]);

  const isDegraded = Boolean(permsQuery.data?.degraded || permsQuery.data?.version === null);
  const isSaving = saveMutation.isPending;

  const handleToggle = (menuId: MenuId, role: FieldStaffMenuRole) => {
    if (isDegraded || !grants || isLocked(menuId)) return;
    setGrants((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [menuId]: {
          ...prev[menuId],
          [role]: !prev[menuId]?.[role],
        },
      };
    });
  };

  const handleReset = () => {
    if (isDegraded) return;
    setGrants(defaultGrants());
  };

  const handleSave = async () => {
    if (isDegraded || !grants || expectedVersion === null) return;
    setConflictMsg(null);
    try {
      const res = await saveMutation.mutateAsync({
        grants: normalizeGrants(grants),
        expectedVersion,
      });
      setExpectedVersion(res.version);
      toast.success(t("roleMenuPerms.saveSuccess", { defaultValue: "권한 설정이 저장되었습니다." }));
      utils.roleMenuPerms.get.invalidate();
    } catch (err: any) {
      if (err?.message?.includes("CONFLICT") || err?.data?.code === "CONFLICT") {
        setConflictMsg(t("roleMenuPerms.conflictNotice", { defaultValue: "다른 관리자가 먼저 바꿨습니다 — 새로고침" }));
      } else {
        toast.error(t("roleMenuPerms.saveError", { defaultValue: "저장에 실패했습니다." }));
      }
    }
  };

  const activeGrants = grants ?? defaultGrants();

  return (
    <AdminShell title={t("roleMenuPerms.title", { defaultValue: "직급별 메뉴 권한" })}>
      <div className="space-y-4 p-4 max-w-5xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
          <div>
            <h1 className="text-xl font-bold">{t("roleMenuPerms.title", { defaultValue: "직급별 메뉴 권한" })}</h1>
            <p className="text-sm text-muted-foreground">{t("roleMenuPerms.subtitle", { defaultValue: "운영 메뉴 열람 권한을 직급별로 세세하게 설정합니다." })}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleReset} disabled={isDegraded || isSaving}>
              <RotateCcw className="w-4 h-4 mr-1" />
              {t("roleMenuPerms.resetToDefaults", { defaultValue: "기본값으로 되돌리기" })}
            </Button>
            <Button size="sm" onClick={handleSave} disabled={isDegraded || isSaving || !grants}>
              <Save className="w-4 h-4 mr-1" />
              {isSaving ? t("roleMenuPerms.saving", { defaultValue: "저장 중..." }) : t("roleMenuPerms.save", { defaultValue: "저장" })}
            </Button>
          </div>
        </div>

        <div className="p-3 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 rounded text-sm text-blue-900 dark:text-blue-200">
          <div>{t("roleMenuPerms.superAdminNotice", { defaultValue: "대표·개발자는 항상 모든 메뉴를 봅니다" })}</div>
          <div className="mt-1 text-xs">{t("roleMenuPerms.presidentOnlyNotice", { defaultValue: "운영 설정 8개 메뉴는 대표 전용이라 상담원·팀장·지점장에게 켤 수 없습니다." })}</div>
        </div>

        {isDegraded && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded text-sm text-red-900 dark:text-red-200 flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{t("roleMenuPerms.degradedNotice", { defaultValue: "권한표를 불러오지 못했습니다 — 저장할 수 없습니다" })}</span>
          </div>
        )}

        {conflictMsg && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded text-sm text-amber-900 dark:text-amber-200" role="alert">
            {conflictMsg}
          </div>
        )}

        <div className="border rounded-md overflow-hidden bg-card">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="py-2.5 px-4 font-semibold">{t("roleMenuPerms.tableHeaderMenu", { defaultValue: "메뉴" })}</th>
                {FIELD_STAFF_MENU_ROLES.map((role) => (
                  <th key={role} className="py-2.5 px-4 font-semibold text-center w-28">
                    {t(ROLE_LABEL_KEYS[role], { defaultValue: role })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MENU_META_LIST.map((meta, idx) => {
                const prevMeta = idx > 0 ? MENU_META_LIST[idx - 1] : null;
                const isNewGroup = !prevMeta || prevMeta.groupKey !== meta.groupKey;
                return (
                  <React.Fragment key={meta.id}>
                    {isNewGroup && (
                      <tr className="bg-muted/30 border-t border-b">
                        <td colSpan={4} className="py-1.5 px-4 font-semibold text-xs text-muted-foreground">
                          {t(meta.groupKey, { defaultValue: meta.groupKey })}
                        </td>
                      </tr>
                    )}
                    <tr className="border-b hover:bg-muted/20">
                      <td className="py-2.5 px-4">
                        {t(meta.labelKey, { defaultValue: meta.id })}
                        {isLocked(meta.id) && <span className="ml-2 text-xs text-muted-foreground">{t("roleMenuPerms.presidentOnly", { defaultValue: "대표 전용" })}</span>}
                      </td>
                      {FIELD_STAFF_MENU_ROLES.map((role) => (
                        <td key={role} className="py-2.5 px-4 text-center">
                          <Switch
                            checked={!isLocked(meta.id) && activeGrants[meta.id]?.[role] === true}
                            onCheckedChange={() => handleToggle(meta.id, role)}
                            disabled={isDegraded || isSaving || isLocked(meta.id)}
                            aria-label={`${t(meta.labelKey, { defaultValue: meta.id })} ${t(ROLE_LABEL_KEYS[role], { defaultValue: role })}`}
                          />
                        </td>
                      ))}
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
