import { useState } from "react";
import { Link } from "wouter";
import { Layers, RefreshCw, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n/useI18n";
import { DEVELOPER_SECTIONS, DEVELOPER_SECTION_META } from "@/lib/developerSections";
import { DeveloperKillswitchCard, DeveloperFeaturesControl } from "./AdminDeveloperConsole";
import { SystemOperationsForm } from "./AdminSystem";
import { AdminApiKeyPanel } from "@/components/admin/AdminApiKeyPanel";
import { AdminSmsIntegrationPanel } from "@/components/admin/AdminSmsIntegrationPanel";
import { AdminAligoPanel } from "@/components/admin/AdminAligoPanel";
import { AdminSiteVerificationCard } from "@/components/admin/AdminSiteVerificationCard";
import { AdminSeoPanel } from "@/components/admin/AdminSeoPanel";
import { AdminRetentionCard } from "@/components/admin/AdminRetentionCard";
import { ScaleThresholdsCard } from "@/components/admin/ScaleThresholdsCard";
import { CatalogSeedButton } from "@/components/admin/CatalogSeedButton";
import { AdminHomeVideoPanel } from "@/components/admin/AdminHomeVideoPanel";
import { SettlementPolicyCard } from "@/components/admin/SettlementPolicyCard";
import { CapacityPanel } from "@/components/admin/CapacityPanel";
import { AdminLlmUsagePanel } from "@/components/admin/AdminLlmUsagePanel";
import { SecurityAlerts } from "@/components/admin/SecurityAlerts";
import { SystemStatusWidget } from "@/components/admin/SystemStatusWidget";
import { ClientErrorsPanel } from "@/components/admin/ClientErrorsPanel";

export function HomeSection() {
  return (
    <div className="space-y-6">
      <DeveloperKillswitchCard />
      <div>
        <h3 className="text-sm font-bold text-[var(--admin-text-main)] mb-3">개발자 제어 영역 안내</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {DEVELOPER_SECTIONS.filter((s) => s !== "home").map((sec) => {
            const meta = DEVELOPER_SECTION_META[sec];
            return (
              <Link key={sec} href={meta.href} className="group rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4 hover:border-[var(--admin-accent)] transition-all">
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-sm font-bold text-[var(--admin-text-main)] group-hover:text-[var(--admin-accent-text)]">{meta.title}</h4>
                  <ArrowRight size={14} className="text-[var(--admin-text-muted)] group-hover:translate-x-0.5 transition-transform" />
                </div>
                <p className="text-xs text-[var(--admin-text-muted)] line-clamp-2">{meta.description}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function IntegrationsSection() {
  return (
    <div className="space-y-6">
      <AdminApiKeyPanel />
      <AdminSmsIntegrationPanel />
      <AdminAligoPanel />
    </div>
  );
}

function StaticShellCard() {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const exportMut = trpc.systemConfigs.exportStaticSnapshot.useMutation();

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await exportMut.mutateAsync();
      toast.success(t("systemConfig.staticShellRefreshed", { defaultValue: "정적 셸 스냅샷이 갱신되었습니다." }));
    } catch (err: any) {
      toast.error(err?.message || "정적 셸 스냅샷 갱신 실패");
    } finally { setLoading(false); }
  };

  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4">
      <div>
        <h3 className="text-sm font-bold text-[var(--admin-text-main)] flex items-center gap-1.5">
          <Layers className="h-4 w-4 text-[var(--admin-accent-text)]" /><span>{t("systemConfig.staticShellTitle", { defaultValue: "SEO 정적 셸 스냅샷" })}</span>
        </h3>
        <p className="text-xs text-[var(--admin-text-muted)] mt-1">{t("systemConfig.staticShellDesc", { defaultValue: "카테고리별 요금 및 FAQ 정보를 정적 HTML 셸로 내보냅니다." })}</p>
      </div>
      <button type="button" onClick={handleRefresh} disabled={loading} className="flex items-center gap-1.5 rounded-lg bg-[var(--admin-accent)] hover:opacity-90 px-3.5 py-2 text-xs font-semibold text-[var(--admin-on-accent)] disabled:opacity-50 transition-colors">
        <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        <span>{t("systemConfig.refreshStaticShellButton", { defaultValue: "정적 셸 스냅샷 갱신" })}</span>
      </button>
    </div>
  );
}

export function SeoSection() {
  return (
    <div className="space-y-6">
      <AdminSiteVerificationCard isPresident={true} />
      <StaticShellCard />
      <AdminSeoPanel />
    </div>
  );
}

export function SafetySection() {
  const utils = trpc.useUtils();
  return (
    <div className="space-y-6">
      <SettlementPolicyCard />
      <AdminRetentionCard isPresident={true} />
      <ScaleThresholdsCard isPresident={true} />
      <SystemOperationsForm />
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-4">
        <div>
          <h4 className="text-sm font-bold text-[var(--admin-text-main)]">제품 카탈로그 전량 동기화</h4>
          <p className="text-xs text-[var(--admin-text-muted)] mt-1">카탈로그 매니페스트 데이터를 Firestore 원장으로 강제 시드합니다.</p>
        </div>
        <CatalogSeedButton onComplete={() => utils.products.adminList.invalidate()} />
      </div>
    </div>
  );
}

export function FeaturesSection() {
  return (
    <div className="space-y-6">
      <AdminHomeVideoPanel />
      <DeveloperFeaturesControl />
    </div>
  );
}

export function MonitoringSection() {
  return (
    <div className="space-y-6">
      <CapacityPanel />
      <AdminLlmUsagePanel />
      <SecurityAlerts />
      <SystemStatusWidget />
      <ClientErrorsPanel />
    </div>
  );
}
