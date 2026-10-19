import React from "react";
import { CalendarClock, PhoneCall, Zap } from "lucide-react";
import { statuses, priorities, type LeadFilterInput } from "./leadFilterUtils";
import { PARTNER_LEAD_TEXTS } from "./partnerLeadTexts";

export type PartnerLeadItem = LeadFilterInput & {
  id: string;
  name: string;
  phone: string;
  status: keyof typeof statuses;
  priority: keyof typeof priorities;
  resultType?: string | null;
  preferredTime: string;
  preferredTimeSlot?: string | null;
  preferredContactMethod: string;
  preferredDays?: string | null;
  assignedToUserId?: string | null;
  assigneeName?: string | null;
  partnerApprovalStatus: "pending" | "approved" | "rejected";
  issuedReferralCode?: string | null;
  referralCode?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  nextFollowUpAt?: Date | string | null;
  noResponseCount: number;
  createdAt: Date | string;
  duplicateCount: number;
};

type PartnerLeadRowProps = {
  lead: PartnerLeadItem;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStatusChange: (id: string, status: keyof typeof statuses) => void;
  disabled?: boolean;
};

export const PartnerLeadRow: React.FC<PartnerLeadRowProps> = ({
  lead,
  isSelected,
  onSelect,
  onStatusChange,
  disabled = false,
}) => {
  const isEveningPreferred = lead.preferredTime?.includes("저녁") || lead.preferredTime?.includes("18") || lead.preferredTimeSlot?.includes("18");
  const goldenTimeBadge = isEveningPreferred ? "직장인 골든 (17:30~18:30)" : "주부 골든 (14:00~15:30)";

  return (
    <article
      className={`lead-row lead-row-advanced ${isSelected ? "selected" : ""}`}
      onClick={() => onSelect(lead.id)}
    >
      <div>
        <strong>{lead.name}</strong>
        <a
          href={`tel:${lead.phone.replace(/[^0-9+]/g, "")}`}
          onClick={(e) => e.stopPropagation()}
        >
          <PhoneCall size={13} /> {lead.phone}
        </a>
        {lead.partnerApprovalStatus === "approved" ? (
          <small className="partner-tag approved">파트너 승인</small>
        ) : lead.partnerApprovalStatus === "rejected" ? (
          <small className="partner-tag rejected">파트너 거절</small>
        ) : null}
        {lead.duplicateCount > 1 ? (
          <small className="duplicate-lead">중복 {lead.duplicateCount}건</small>
        ) : null}
      </div>
      <div className="lead-preferred-time">
        <CalendarClock size={14} />
        <span>
          {lead.preferredTime}
          <small style={{ fontSize: "12px", color: "var(--admin-text-main)" }}>
            {lead.preferredTimeSlot || PARTNER_LEAD_TEXTS.unspecifiedTime}
          </small>
        </span>
        <span
          style={{
            fontSize: "12px",
            color: "var(--admin-warning-text)",
            background: "var(--admin-warning-soft)",
            padding: "1px 6px",
            borderRadius: "4px",
            fontWeight: 700,
            display: "inline-flex",
            alignItems: "center",
            gap: "3px",
            marginTop: "2px",
          }}
        >
          <Zap size={12} style={{ color: "var(--admin-warning-text)" }} /> {goldenTimeBadge}
        </span>
      </div>
      <div className="lead-contact-method">{lead.preferredContactMethod}</div>
      <div>
        <span className={`priority-pill ${lead.priority}`}>{priorities[lead.priority] ?? lead.priority}</span>
        <small style={{ fontSize: "12px", color: "var(--admin-text-main)" }}>
          {lead.assigneeName || PARTNER_LEAD_TEXTS.unassigned}
        </small>
      </div>
      <div>
        <span className="code-pill">{lead.referralCode || PARTNER_LEAD_TEXTS.directInflow}</span>
        <small style={{ fontSize: "12px", color: "var(--admin-text-main)" }}>
          {[lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(" / ") || PARTNER_LEAD_TEXTS.noUtm}
        </small>
      </div>
      <select
        value={lead.status}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onStatusChange(lead.id, e.target.value as keyof typeof statuses)}
        disabled={disabled}
        aria-label={`${lead.name} 신청 상태`}
      >
        {Object.entries(statuses).map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    </article>
  );
};
