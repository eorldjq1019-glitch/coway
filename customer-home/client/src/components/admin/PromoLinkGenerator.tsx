import React from "react";
import { Link2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";
import { trpc } from "@/lib/trpc";
import { PromoLinkForm } from "./PromoLinkForm";
import { PromoLinkList } from "./PromoLinkList";
import { PROMO_LINK_TEXTS } from "@/lib/promoLinkTexts";

export interface PromoLinkGeneratorProps {
  className?: string;
}

export const PromoLinkGenerator: React.FC<PromoLinkGeneratorProps> = ({
  className = "",
}) => {
  const { t } = useI18n();
  const utils = trpc.useUtils();

  const handleCreated = () => {
    utils.promoLink.list.invalidate();
  };

  return (
    <div className={`rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5 text-xs text-[var(--admin-text-main)] space-y-6 ${className}`}>
      <div className="flex items-center gap-2 border-b border-[var(--admin-card-border)] pb-3">
        <Link2 className="h-5 w-5 text-[var(--admin-accent-text)]" />
        <div>
          <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("adminPromoLink.title")}</h4>
          <p className="text-[11px] text-[var(--admin-text-muted)]">{t("adminPromoLink.hint")}</p>
        </div>
      </div>

      <PromoLinkForm onSuccess={handleCreated} />

      <div className="pt-2 border-t border-[var(--admin-card-border)]">
        <h5 className="text-xs font-bold text-[var(--admin-text-main)] mb-3">{PROMO_LINK_TEXTS.listTitle}</h5>
        <PromoLinkList />
      </div>
    </div>
  );
};

export default PromoLinkGenerator;
