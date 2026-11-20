import React from "react";
import { CalendarClock, PhoneCall } from "lucide-react";
import { fmtKst } from "@/lib/adminDate";
import { priorities, getStatusLabel, getPartnerStatusLabel, type LeadFilterInput } from "./leadFilterUtils";
import { PARTNER_LEAD_TEXTS, PARTNER_RESULT_LABELS } from "./partnerLeadTexts";
import { resolveAssigneeDisplayName, type StaffLike } from "./leadAssignee";

export const ROW_LEAD_STATUSES = ["new", "contacted", "qualified", "closed", "archived"] as const;
export type RowLeadStatus = (typeof ROW_LEAD_STATUSES)[number];

export type PartnerLeadItem = LeadFilterInput & {
  id: string;
  name: string;
  phone: string;
  status: string;
  priority: keyof typeof priorities;
  resultType?: string | null;
  preferredTime: string;
  preferredTimeSlot?: string | null;
  preferredContactMethod: string;
  preferredDays?: string | null;
  assignedToUserId?: string | null;
  assigneeId?: string | null;
  assigneeName?: string | null;
  partnerApprovalStatus: "pending" | "approved" | "rejected";
  issuedReferralCode?: string | null;
  referralCode?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  utmContent?: string | null;
  nextFollowUpAt?: Date | string | null;
  noResponseCount: number;
  createdAt: Date | string;
  duplicateCount: number;
  portalReissueRequestedAt?: string | null;
};

type PartnerLeadRowProps = {
  lead: PartnerLeadItem;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onStatusChange: (id: string, status: string) => void;
  disabled?: boolean;
  staffList?: StaffLike[];
};

export const PartnerLeadRow: React.FC<PartnerLeadRowProps> = ({
  lead,
  isSelected,
  onSelect,
  onStatusChange,
  disabled = false,
  staffList = [],
}) => {
  const assigneeDisplayName = resolveAssigneeDisplayName(lead, staffList, PARTNER_LEAD_TEXTS.unassigned);
  const rawResult = (lead.resultType ?? "").trim();
  const resultDisplay = rawResult ? (PARTNER_RESULT_LABELS[rawResult] ?? rawResult) : "진행 미정";
  const isCustomStatus = !ROW_LEAD_STATUSES.includes(lead.status as RowLeadStatus);

  return (
    <article
      className={`lead-row lead-row-advanced ${isSelected ? "selected" : ""}`}
      onClick={() => onSelect(lead.id)}
    >
      <div>
        <strong>{lead.name}</strong>
        <a href={`tel:${lead.phone.replace(/[^0-9+]/g, "")}`} onClick={(e) => e.stopPropagation()}>
          <PhoneCall size={13} /> {lead.phone}
        </a>
        {lead.createdAt && fmtKst(lead.createdAt) !== "-" ? (
          <small className="lead-created-at">
            {PARTNER_LEAD_TEXTS.createdAtPrefix} {fmtKst(lead.createdAt, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })}
          </small>
        ) : null}
        {lead.partnerApprovalStatus === "approved" ? (
          <small className="partner-tag approved">파트너 승인</small>
        ) : lead.partnerApprovalStatus === "rejected" ? (
          <small className="partner-tag rejected">탈락(거절)</small>
        ) : null}
        {lead.portalReissueRequestedAt ? (
          <small className="partner-tag" style={{ background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d" }}>
            {PARTNER_LEAD_TEXTS.reissueRequested}
          </small>
        ) : null}
        {lead.duplicateCount > 1 ? (
          <small className="duplicate-lead">중복 {lead.duplicateCount}건</small>
        ) : null}
      </div>
      <div className="lead-preferred-time">
        <div className="lead-preferred-time-main">
          <CalendarClock size={14} />
          <span>{lead.preferredTime}</span>
        </div>
        <small>{lead.preferredTimeSlot || PARTNER_LEAD_TEXTS.unspecifiedTime}</small>
      </div>
      <div className="lead-contact-method">{lead.preferredContactMethod}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          <span className={`priority-pill ${lead.priority}`}>{priorities[lead.priority] ?? lead.priority}</span>
          <span className="result-type-chip" style={{ fontSize: "11px", padding: "2px 6px", borderRadius: "4px", background: "var(--admin-bg)", border: "1px solid var(--admin-card-border)" }}>
            {resultDisplay}
          </span>
        </div>
        <small style={{ fontSize: "12px", color: "var(--admin-text-main)" }}>
          {assigneeDisplayName}
        </small>
      </div>
      <div>
        <span className="code-pill">{lead.referralCode || PARTNER_LEAD_TEXTS.directInflow}</span>
        <small style={{ fontSize: "12px", color: "var(--admin-text-main)" }}>
          {[lead.utmSource, lead.utmMedium, lead.utmCampaign, lead.utmContent].filter(Boolean).join(" / ") || PARTNER_LEAD_TEXTS.noUtm}
        </small>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        {lead.partnerApprovalStatus === "approved" && (
          <span className="partner-tag approved" style={{ fontSize: "11px", padding: "2px 6px", borderRadius: "4px" }}>
            승인 완료
          </span>
        )}
        {lead.partnerApprovalStatus !== "approved" && (
          <select
            value={lead.status}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => onStatusChange(lead.id, e.target.value)}
            disabled={disabled}
            aria-label={`${lead.name} 신청 상태`}
          >
            {isCustomStatus && (
              <option value={lead.status} disabled>
                {getPartnerStatusLabel(lead.status)}
              </option>
            )}
            {ROW_LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {getPartnerStatusLabel(st)}
              </option>
            ))}
          </select>
        )}
      </div>
    </article>
  );
};
