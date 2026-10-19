import React from "react";
import { Package } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface ProductItem {
  productId: string;
  name: string;
  interested: number;
  won: number;
}

export interface OpsProductTableProps {
  products: ProductItem[];
}

export const OpsProductTable: React.FC<OpsProductTableProps> = ({ products }) => {
  const { t } = useI18n();

  const isEmpty = products.length === 0 || products.every((p) => p.interested === 0 && p.won === 0);

  return (
    <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm">
      <div className="flex items-center gap-2 border-b border-[var(--admin-card-border)] pb-3">
        <Package className="h-4 w-4 text-[var(--admin-accent-text)]" />
        <h3 className="text-sm font-bold text-[var(--admin-text-main)]">
          {t("opsDashboard.productTableTitle")}
        </h3>
      </div>

      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs text-[var(--admin-text-main)]">
          <thead className="border-b border-[var(--admin-card-border)] text-[11px] font-semibold text-[var(--admin-text-muted)]">
            <tr>
              <th className="py-2.5 pl-2 pr-3">{t("opsDashboard.productCol")}</th>
              <th className="py-2.5 px-3 text-right">{t("opsDashboard.productInterested")}</th>
              <th className="py-2.5 px-3 text-right">{t("opsDashboard.productWon")}</th>
              <th className="py-2.5 pr-2 pl-3 text-right">{t("opsDashboard.kpiConversion")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--admin-card-border)]">
            {isEmpty ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-xs text-[var(--admin-text-muted)]">
                  {t("opsDashboard.emptySection")}
                </td>
              </tr>
            ) : (
              products.map((item) => {
                const convRate = item.interested > 0 ? Math.round((item.won / item.interested) * 100) : 0;
                return (
                  <tr key={item.productId} className="hover:bg-[var(--admin-accent-glow)]">
                    <td className="py-2.5 pl-2 pr-3 font-medium text-[var(--admin-text-main)]">
                      {item.name || item.productId}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--admin-text-muted)]">
                      {item.interested.toLocaleString()}{t("opsDashboard.cases")}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-[var(--admin-success-text)]">
                      {item.won.toLocaleString()}{t("opsDashboard.cases")}
                    </td>
                    <td className="py-2.5 pr-2 pl-3 text-right font-semibold text-[var(--admin-accent-text)]">
                      {convRate}%
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
export default OpsProductTable;
