import React, { useState } from "react";
import { Link } from "wouter";
import { Layers3, Sparkles, Tag, ArrowUpRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { adminPath } from "@/lib/adminPath";
import AdminShell from "./AdminShell";
import "./AdminGrowthStudio.css";
import { GROWTH_TEXTS } from "@/components/admin/growth/growthTexts";
import { PromotionRulePanel } from "@/components/admin/growth/PromotionRulePanel";
import { CompatibilityRulePanel } from "@/components/admin/growth/CompatibilityRulePanel";

export default function AdminGrowthStudio() {
  const [active, setActive] = useState<"promotion" | "compatibility">("promotion");
  const promotions = trpc.adminOps.promotionRules.useQuery(undefined, { retry: false });
  const rules = trpc.adminOps.adminCompatibilityRules.useQuery(undefined, { retry: false });
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const canDelete = meQuery.data?.role === "president" || meQuery.data?.role === "super_admin";

  return (
    <AdminShell eyebrow={GROWTH_TEXTS.headerEyebrow} title={GROWTH_TEXTS.headerTitle}>
      <main className="growth-page">
        <header className="growth-hero">
          <div>
            <h1>{GROWTH_TEXTS.headerTitle}</h1>
            <p>{GROWTH_TEXTS.headerDesc}</p>
          </div>
          <Sparkles size={28} color="var(--admin-accent-text)" />
        </header>

        <section className="growth-insights-banner">
          <span>{GROWTH_TEXTS.topNoticePrefix}</span>
          <Link href={adminPath("/insights")} className="growth-insights-link inline-flex items-center gap-1 font-semibold text-[var(--admin-accent-text)] underline">
            {GROWTH_TEXTS.topNoticeLink}
            <ArrowUpRight size={13} />
          </Link>
          <span>{GROWTH_TEXTS.topNoticeSuffix}</span>
        </section>

        <nav className="growth-tabs">
          <button
            type="button"
            className={active === "promotion" ? "is-active" : ""}
            onClick={() => setActive("promotion")}
          >
            <Tag size={15} /> {GROWTH_TEXTS.tabPromotion}
          </button>
          <button
            type="button"
            className={active === "compatibility" ? "is-active" : ""}
            onClick={() => setActive("compatibility")}
          >
            <Layers3 size={15} /> {GROWTH_TEXTS.tabCompatibility}
          </button>
        </nav>

        {active === "promotion" && (
          <PromotionRulePanel
            data={promotions.data ?? []}
            onRefetch={() => promotions.refetch()}
            canDelete={canDelete}
          />
        )}
        {active === "compatibility" && (
          <CompatibilityRulePanel
            data={rules.data ?? []}
            onRefetch={() => rules.refetch()}
            canDelete={canDelete}
          />
        )}
      </main>
    </AdminShell>
  );
}
