import React, { useState, useEffect } from "react";
import { Search, Check, Loader2, Info } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/useI18n";
import { SITE_VERIFICATION_KEY, extractVerificationCode, VERIFICATION_CODE_REGEX } from "@shared/homeBenefits";

export function AdminSiteVerificationCard({ isPresident = true }: { isPresident?: boolean }) {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMut = trpc.systemConfigs.save.useMutation();

  const [google, setGoogle] = useState("");
  const [naver, setNaver] = useState("");
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!configsQuery.data) return;
    const found = configsQuery.data.find((c: any) => c.key === SITE_VERIFICATION_KEY);
    if (found?.valueJson && typeof found.valueJson === "object") {
      const v = found.valueJson as Record<string, unknown>;
      if (typeof v.google === "string") setGoogle(v.google);
      if (typeof v.naver === "string") setNaver(v.naver);
    }
  }, [configsQuery.data]);

  const handleGoogleBlur = () => {
    const extracted = extractVerificationCode(google);
    if (extracted !== google) setGoogle(extracted);
  };

  const handleNaverBlur = () => {
    const extracted = extractVerificationCode(naver);
    if (extracted !== naver) setNaver(extracted);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPresident || saveMut.isPending) return;

    const cleanGoogle = extractVerificationCode(google);
    const cleanNaver = extractVerificationCode(naver);

    if (cleanGoogle && !VERIFICATION_CODE_REGEX.test(cleanGoogle)) {
      toast.error(t("admin.siteVerification.invalidCode"));
      return;
    }
    if (cleanNaver && !VERIFICATION_CODE_REGEX.test(cleanNaver)) {
      toast.error(t("admin.siteVerification.invalidCode"));
      return;
    }

    try {
      await saveMut.mutateAsync({
        key: SITE_VERIFICATION_KEY,
        valueJson: { google: cleanGoogle, naver: cleanNaver },
        isSecret: 0,
      });
      setGoogle(cleanGoogle);
      setNaver(cleanNaver);
      utils.systemConfigs.invalidate();
      if ((utils.systemConfigs as any).public?.invalidate) {
        (utils.systemConfigs as any).public.invalidate();
      }
      setSavedSuccess(true);
      toast.success(t("admin.siteVerification.saved"));
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      toast.error(err?.message || t("admin.siteVerification.saveFail"));
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4 sm:p-6">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--admin-text-main)]">
            <Search className="h-4 w-4 text-[var(--admin-accent-text)]" />
            <span>{t("admin.siteVerification.title")}</span>
          </h3>
          <p className="text-xs text-[var(--admin-text-muted)]">{t("admin.siteVerification.subtitle")}</p>
        </div>
        <button
          type="submit"
          disabled={saveMut.isPending || configsQuery.isLoading || !isPresident}
          className="flex items-center gap-1.5 rounded-xl bg-[var(--admin-accent)] px-4 py-1.5 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-50"
        >
          {saveMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : savedSuccess ? <Check className="h-3.5 w-3.5 text-[var(--admin-success)]" /> : null}
          <span>{savedSuccess ? t("systemConfig.saved") : saveMut.isPending ? t("admin.siteVerification.saving") : t("admin.siteVerification.saveBtn")}</span>
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 p-3 text-xs text-blue-600 dark:text-blue-400">
        <Info className="h-4 w-4 shrink-0" />
        <span>{t("admin.siteVerification.guide")}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("admin.siteVerification.googleLabel")}</label>
          <input
            type="text"
            value={google}
            placeholder={t("admin.siteVerification.googlePlaceholder")}
            onChange={(e) => setGoogle(e.target.value)}
            onBlur={handleGoogleBlur}
            className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none font-mono"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--admin-text-muted)]">{t("admin.siteVerification.naverLabel")}</label>
          <input
            type="text"
            value={naver}
            placeholder={t("admin.siteVerification.naverPlaceholder")}
            onChange={(e) => setNaver(e.target.value)}
            onBlur={handleNaverBlur}
            className="w-full rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_70%,transparent)] p-2 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none font-mono"
          />
        </div>
      </div>
    </form>
  );
}

export default AdminSiteVerificationCard;
