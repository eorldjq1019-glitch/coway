import React from "react";
import { Link } from "wouter";
import { UserPlus, AlertCircle, PhoneCall, Users, CheckCircle, Wallet } from "lucide-react";
import { adminPath } from "@/lib/adminPath";

export interface OverviewCardsProps {
  liveMetrics?: {
    todayNewLeads?: number;
    goldenTimeViolations?: number;
    inProgress?: number;
    onDutyAgents?: number;
  } | null;
  monthSummary?: {
    contractCount?: number;
    contractMonthlyFee?: number;
    fromQuote?: number;
    fromPlan?: number;
    missing?: number;
  } | null;
}

export function OverviewCards({ liveMetrics, monthSummary }: OverviewCardsProps) {
  const newLeads = liveMetrics?.todayNewLeads ?? 0;
  const unanswered = liveMetrics?.goldenTimeViolations ?? 0;
  const inProgress = liveMetrics?.inProgress ?? 0;
  const onDuty = liveMetrics?.onDutyAgents ?? 0;

  const contractCount = monthSummary?.contractCount ?? 0;
  const monthlyFee = monthSummary?.contractMonthlyFee ?? 0;
  const missingCount = monthSummary?.missing ?? 0;

  const cards = [
    {
      id: "today-new",
      title: "오늘 신규 상담",
      value: `${newLeads.toLocaleString()}건`,
      icon: UserPlus,
      href: adminPath("/customers"),
      color: "var(--admin-accent-text)",
    },
    {
      id: "unanswered",
      title: "30분 미응답",
      value: `${unanswered.toLocaleString()}건`,
      icon: AlertCircle,
      href: adminPath("/inbox"),
      color: unanswered > 0 ? "var(--admin-danger-text)" : "var(--admin-text-muted)",
      alert: unanswered > 0,
    },
    {
      id: "in-progress",
      title: "현재 진행",
      value: `${inProgress.toLocaleString()}건`,
      icon: PhoneCall,
      href: adminPath("/customers"),
      color: "var(--admin-warning-text)",
    },
    {
      id: "on-duty",
      title: "현재 근무",
      value: `${onDuty.toLocaleString()}명`,
      icon: Users,
      href: adminPath("/approvals"),
      color: "var(--admin-text-main)",
    },
    {
      id: "month-contracts",
      title: "이번 달 계약",
      value: `${contractCount.toLocaleString()}건`,
      icon: CheckCircle,
      href: adminPath("/insights"),
      color: "var(--admin-success-text)",
      notice: "기간 선택과 무관한 이번 달 누적",
    },
    {
      id: "month-fee",
      title: "이번 달 계약 월 렌탈료",
      value: `${monthlyFee.toLocaleString()}원`,
      icon: Wallet,
      href: adminPath("/partner-referrals"),
      color: "var(--admin-accent-text)",
      notice: missingCount > 0 ? `최신 견적 기준 (근거 없는 건수: ${missingCount}건)` : "최신 견적/플랜 기준",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Link
            key={c.id}
            href={c.href}
            className="group block rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-3.5 transition-shadow hover:shadow-md"
          >
            <div className="flex items-center justify-between gap-1 mb-2">
              <span className="text-[12px] font-medium text-[var(--admin-text-muted)] truncate">
                {c.title}
              </span>
              <Icon size={16} style={{ color: c.color }} className="flex-shrink-0" />
            </div>
            <div
              className="text-lg font-bold truncate"
              style={{ color: c.color }}
            >
              {c.value}
            </div>
            {c.notice && (
              <p className="mt-1 text-[11px] text-[var(--admin-text-muted)] line-clamp-2" title={c.notice}>
                {c.notice}
              </p>
            )}
          </Link>
        );
      })}
    </div>
  );
}
export default OverviewCards;
