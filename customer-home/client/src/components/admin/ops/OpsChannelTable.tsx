import React from "react";
import { Share2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface ChannelItem {
  channel: string;
  label: string;
  leads: number;
  won: number;
}

export interface OpsChannelTableProps {
  channels: ChannelItem[];
}

export const OpsChannelTable: React.FC<OpsChannelTableProps> = ({ channels }) => {
  const { t } = useI18n();

  const getLabel = (code: string) => {
    const key = `inbox.source.${code}`;
    const translated = t(key);
    if (translated && translated !== key) {
      return translated;
    }
    return `기타(${code})`;
  };

  const sorted = [...channels].sort((a, b) => b.leads - a.leads || b.won - a.won);
  const isEmpty = sorted.length === 0 || sorted.every((c) => c.leads === 0 && c.won === 0);

  return (
    <div className="rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-4 shadow-sm">
      <div className="flex items-center gap-2 border-b border-[var(--admin-card-border)] pb-3">
        <Share2 className="h-4 w-4 text-[var(--admin-accent-text)]" />
        <h3 className="text-sm font-bold text-[var(--admin-text-main)]">
          {t("opsDashboard.channelTableTitle")}
        </h3>
      </div>

      <div className="overflow-x-auto pt-2">
        <table className="w-full text-left text-xs text-[var(--admin-text-main)]">
          <thead className="border-b border-[var(--admin-card-border)] text-[11px] font-semibold text-[var(--admin-text-muted)]">
            <tr>
              <th className="py-2.5 pl-2 pr-3">{t("opsDashboard.channelCol")}</th>
              <th className="py-2.5 px-3 text-right">{t("opsDashboard.kpiLeads")}</th>
              <th className="py-2.5 px-3 text-right">{t("opsDashboard.kpiWon")}</th>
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
              sorted.map((item) => {
                const convRate = item.leads > 0 ? Math.round((item.won / item.leads) * 100) : 0;
                return (
                  <tr key={item.channel} className="hover:bg-[var(--admin-accent-glow)]">
                    <td className="py-2.5 pl-2 pr-3 font-medium text-[var(--admin-text-main)]">
                      {getLabel(item.channel)}
                      <span className="ml-1 text-[11px] text-[var(--admin-text-muted)]">({item.channel})</span>
                    </td>
                    <td className="py-2.5 px-3 text-right text-[var(--admin-text-muted)]">
                      {item.leads.toLocaleString()}{t("opsDashboard.cases")}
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
export default OpsChannelTable;
