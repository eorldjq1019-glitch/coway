import React from "react";
import { PARTNER_DASHBOARD_TEXT as T } from "./partnerDashboardTexts";

const fmtNum = (n: number) => new Intl.NumberFormat("ko-KR").format(n);
const kstDateFmt = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "2-digit",
  day: "2-digit",
});

export function WeekdayCard({ thisWeek, lastWeek }: { thisWeek: number[]; lastWeek: number[] }) {
  const max = Math.max(1, ...thisWeek, ...lastWeek);
  return (
    <section className="pdash-card">
      <div className="pdash-card-head">
        <h2 className="pdash-card-title">{T.weekdayTitle}</h2>
        <span className="pdash-card-meta">{T.weekdayMeta}</span>
      </div>
      <div className="pdash-week-bars">
        {T.weekLabels.map((label, i) => {
          const lVal = lastWeek[i] ?? 0;
          const tVal = thisWeek[i] ?? 0;
          const lPct = lVal === 0 && tVal === 0 ? 0 : Math.round((lVal / max) * 100);
          const tPct = lVal === 0 && tVal === 0 ? 0 : Math.round((tVal / max) * 100);
          return (
            <div key={label} className="pdash-week-col">
              <div className="pdash-week-pair">
                <div className="pdash-week-last" style={{ height: `${lPct}%` }} />
                <div className="pdash-week-this" style={{ height: `${tPct}%` }} />
              </div>
              <span className="pdash-week-label">{label}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function SiteCheckCard({
  contentUpdatedAt,
  activeCampaigns,
  complianceOpen,
}: {
  contentUpdatedAt: string | null;
  activeCampaigns: number;
  complianceOpen: number | null;
}) {
  let contentText: string = T.contentNoRecord;
  if (contentUpdatedAt) {
    const ms = Date.parse(contentUpdatedAt);
    if (Number.isFinite(ms)) {
      const days = Math.max(0, Math.floor((Date.now() - ms) / 86_400_000));
      contentText = T.contentDaysAgo(kstDateFmt.format(new Date(ms)), days);
    }
  }
  return (
    <section className="pdash-card">
      <div className="pdash-card-head">
        <h2 className="pdash-card-title">{T.siteCheckTitle}</h2>
      </div>
      <div className="pdash-check-list">
        <div className="pdash-check-row">
          <span>{T.contentUpdatedLabel}</span>
          <span>{contentText}</span>
        </div>
        <div className="pdash-check-row">
          <span>{T.activeCampaignsLabel}</span>
          <span>{T.activeCampaignsCount(fmtNum(activeCampaigns))}</span>
        </div>
        <div className="pdash-check-row">
          <span>{T.complianceLabel}</span>
          {complianceOpen === null ? (
            <span>{T.allScopeOnly}</span>
          ) : complianceOpen >= 1 ? (
            <span className="pdash-badge pdash-badge-danger">{T.countUnit(fmtNum(complianceOpen))}</span>
          ) : (
            <span>{T.countUnit(fmtNum(complianceOpen))}</span>
          )}
        </div>
      </div>
    </section>
  );
}
