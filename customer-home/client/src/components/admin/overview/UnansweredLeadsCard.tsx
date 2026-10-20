import React from "react";
import { Link } from "wouter";
import { AlertTriangle, ChevronRight, Clock } from "lucide-react";
import { adminPath } from "@/lib/adminPath";

export interface UnansweredLeadItem {
  id: string;
  name?: string;
  phone?: string;
  createdAt?: string | Date;
  preferredTime?: string;
  branchName?: string;
}

export interface UnansweredLeadsCardProps {
  leads: UnansweredLeadItem[];
}

export function UnansweredLeadsCard({ leads }: UnansweredLeadsCardProps) {
  if (!leads || leads.length === 0) return null;

  return (
    <div className="rounded-xl border border-[var(--admin-warning-border,var(--admin-card-border))] bg-[var(--admin-card)] p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle size={16} className="text-[var(--admin-danger-text)]" />
          <h3 className="text-sm font-bold text-[var(--admin-text-main)]">
            30분 이상 미응대 상담 ({leads.length}건)
          </h3>
        </div>
        <Link
          href={adminPath("/inbox")}
          className="text-xs text-[var(--admin-accent-text)] hover:underline flex items-center gap-0.5"
        >
          내 상담 목록 가기 <ChevronRight size={14} />
        </Link>
      </div>

      <div className="divide-y divide-[var(--admin-card-border)]">
        {leads.slice(0, 5).map((lead) => {
          const name = lead.name || "고객";
          const branch = lead.branchName ? `[${lead.branchName}] ` : "";
          const time = lead.createdAt ? new Date(lead.createdAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" }) : "";

          return (
            <div
              key={lead.id}
              className="py-2.5 flex items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-[var(--admin-text-main)] truncate">
                  {branch}{name}
                </span>
                {lead.phone && (
                  <span className="text-[var(--admin-text-muted)] truncate">
                    {lead.phone}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 flex-shrink-0 text-[var(--admin-text-muted)]">
                {time && (
                  <span className="flex items-center gap-1">
                    <Clock size={12} /> {time} 접수
                  </span>
                )}
                <Link
                  href={adminPath(`/customers?selected=${lead.id}`)}
                  className="rounded px-2 py-0.5 border border-[var(--admin-card-border)] bg-[var(--admin-bg)] hover:bg-[var(--admin-card-hover,var(--admin-card-border))] text-[var(--admin-text-main)] transition-colors"
                >
                  상세
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
export default UnansweredLeadsCard;
