import React from "react";
import { PhoneCall, Eye, EyeOff, Copy, Phone, CheckCircle2, XCircle, Check, X, UserRoundCheck } from "lucide-react";
import { toast } from "sonner";
import { resolveStaffSelectValue } from "./staffSelect";
import { getRoleLabel } from "@shared/roleLabels";
import { priorities } from "./leadFilterUtils";
import { PARTNER_LEAD_TEXTS, CONSULTATION_RESULT_OPTIONS, PARTNER_RESULT_LABELS } from "./partnerLeadTexts";

type LeadData = {
  id: string; name: string; phone: string; status: string;
  priority: keyof typeof priorities; resultType?: string | null;
  partnerApprovalStatus?: "pending" | "approved" | "rejected";
  issuedReferralCode?: string | null; assignedToUserId?: string | null;
  email?: string | null; preferredContactMethod?: string | null;
  preferredTime?: string | null; preferredTimeSlot?: string | null;
  region?: string | null; utmSource?: string | null;
  utmMedium?: string | null; utmCampaign?: string | null; utmContent?: string | null;
  referralCode?: string | null; duplicateCount?: number;
};

type StaffItem = { id: string; name: string; role: string; openId?: string };

export const PartnerLeadContactSection: React.FC<{
  lead: LeadData; isUnmasked: boolean; unmaskedPhone: string | null;
  onOpenMaskingModal: () => void; onToggleMask: () => void;
}> = ({ lead, isUnmasked, unmaskedPhone, onOpenMaskingModal, onToggleMask }) => {
  const displayedPhone = isUnmasked && unmaskedPhone ? unmaskedPhone : lead.phone;
  const rawTel = displayedPhone.replace(/[^0-9+]/g, "");

  const handleCopyPhone = () => {
    navigator.clipboard.writeText(displayedPhone);
    toast.success(PARTNER_LEAD_TEXTS.phoneCopied);
  };

  return (
    <section className="admin-drawer-section">
      <h4>{PARTNER_LEAD_TEXTS.contactInfoTitle}</h4>
      <div className="partner-phone-row">
        <div className="partner-phone-display">
          <PhoneCall size={15} style={{ color: "var(--admin-accent-text)" }} />
          <span>{displayedPhone}</span>
        </div>
        <div className="partner-phone-actions">
          {isUnmasked ? (
            <>
              <a href={`tel:${rawTel}`} className="partner-btn-action partner-btn-call">
                <Phone size={13} /> {PARTNER_LEAD_TEXTS.callPhone}
              </a>
              <button type="button" className="partner-btn-action" onClick={handleCopyPhone}>
                <Copy size={13} /> {PARTNER_LEAD_TEXTS.copyPhone}
              </button>
              <button type="button" className="partner-btn-action" onClick={onToggleMask}>
                <EyeOff size={13} /> {PARTNER_LEAD_TEXTS.remaskPhone}
              </button>
            </>
          ) : (
            <button type="button" className="partner-btn-action" onClick={onOpenMaskingModal}>
              <Eye size={13} /> {PARTNER_LEAD_TEXTS.viewPhone}
            </button>
          )}
        </div>
      </div>
      <div className="admin-info-grid">
        <div><small>{PARTNER_LEAD_TEXTS.email}</small><strong>{lead.email || PARTNER_LEAD_TEXTS.none}</strong></div>
        <div><small>{PARTNER_LEAD_TEXTS.contactMethod}</small><strong>{lead.preferredContactMethod || PARTNER_LEAD_TEXTS.none}</strong></div>
        <div><small>{PARTNER_LEAD_TEXTS.preferredTime}</small><strong>{[lead.preferredTime, lead.preferredTimeSlot].filter(Boolean).join(" ") || PARTNER_LEAD_TEXTS.unspecifiedTime}</strong></div>
      </div>
    </section>
  );
};

export const PartnerLeadInfoSection: React.FC<{ lead: LeadData }> = ({ lead }) => {
  const utmText = [lead.utmSource, lead.utmMedium, lead.utmCampaign, lead.utmContent].filter(Boolean).join(" / ") || PARTNER_LEAD_TEXTS.noUtm;
  return (
    <section className="admin-drawer-section">
      <h4>{PARTNER_LEAD_TEXTS.applyInfoTitle}</h4>
      <div className="admin-info-grid">
        <div><small>{PARTNER_LEAD_TEXTS.region}</small><strong>{lead.region || PARTNER_LEAD_TEXTS.none}</strong></div>
        <div><small>{PARTNER_LEAD_TEXTS.inflowRoute}</small><strong>{utmText}</strong></div>
        <div><small>{PARTNER_LEAD_TEXTS.recommenderCode}</small><strong>{lead.referralCode || PARTNER_LEAD_TEXTS.directInflow}</strong></div>
        <div><small>{PARTNER_LEAD_TEXTS.duplicateCount}</small><strong>{`${lead.duplicateCount ?? 1}건`}</strong></div>
      </div>
    </section>
  );
};

export const PartnerLeadApprovalSection: React.FC<{
  lead: LeadData; isManagerOrAbove: boolean; isApproving: boolean;
  isRejecting: boolean; onApprove: () => void; onReject: () => void;
  onCopyLink: () => void;
}> = ({ lead, isManagerOrAbove, isApproving, isRejecting, onApprove, onReject, onCopyLink }) => {
  const code = lead.issuedReferralCode || lead.referralCode;

  return (
    <section className="admin-drawer-section partner-approval-box">
      <h4><UserRoundCheck size={15} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />{PARTNER_LEAD_TEXTS.approvalTitle}</h4>
      {lead.partnerApprovalStatus === "approved" ? (
        <>
          <div className="partner-approval-status approved">
            <CheckCircle2 size={16} />
            <span>{PARTNER_LEAD_TEXTS.approvedStatus} · {PARTNER_LEAD_TEXTS.approvedCodePrefix}<strong>{code || "발급됨"}</strong></span>
          </div>
          <div className="lead-action-buttons">
            <button type="button" onClick={onCopyLink} disabled={!code}>
              <Copy size={13} /> {PARTNER_LEAD_TEXTS.copyShareLink}
            </button>
          </div>
        </>
      ) : lead.partnerApprovalStatus === "rejected" ? (
        <div className="partner-approval-status rejected">
          <XCircle size={16} />
          <span>{PARTNER_LEAD_TEXTS.rejectedStatus}</span>
        </div>
      ) : isManagerOrAbove ? (
        <div className="partner-approval-actions">
          <button type="button" className="btn-approve" onClick={onApprove} disabled={isApproving}>
            <Check size={14} /> {PARTNER_LEAD_TEXTS.approveBtn}
          </button>
          <button type="button" className="btn-reject" onClick={onReject} disabled={isRejecting}>
            <X size={14} /> {PARTNER_LEAD_TEXTS.rejectBtn}
          </button>
        </div>
      ) : null}
    </section>
  );
};

export const PartnerLeadControlsSection: React.FC<{
  lead: LeadData; staffList: StaffItem[];
  onUpdateLead: (params: { id: string; assignedToUserId?: string | null; priority?: keyof typeof priorities; resultType?: any }) => void;
}> = ({ lead, staffList, onUpdateLead }) => (
  <section className="admin-drawer-section">
    <h4>{PARTNER_LEAD_TEXTS.controlsTitle}</h4>
    <div className="partner-drawer-controls">
      <label className="partner-control-col">
        <span>{PARTNER_LEAD_TEXTS.assigneeLabel}</span>
        <select
          value={resolveStaffSelectValue(lead.assignedToUserId, staffList)}
          onChange={(e) => onUpdateLead({ id: lead.id, assignedToUserId: e.target.value || null })}
        >
          <option value="">{PARTNER_LEAD_TEXTS.unassigned}</option>
          {staffList.map((s) => (
            <option key={s.id} value={s.openId ?? s.id}>{`${s.name} (${getRoleLabel(s.role)})`}</option>
          ))}
        </select>
      </label>
      <label className="partner-control-col">
        <span>{PARTNER_LEAD_TEXTS.priorityLabel}</span>
        <select
          value={lead.priority}
          onChange={(e) => onUpdateLead({ id: lead.id, priority: e.target.value as keyof typeof priorities })}
        >
          {Object.entries(priorities).map(([v, label]) => (<option key={v} value={v}>{label}</option>))}
        </select>
      </label>
      <label className="partner-control-col">
        <span>{PARTNER_LEAD_TEXTS.resultLabel}</span>
        <select
          value={lead.resultType ?? ""}
          onChange={(e) => onUpdateLead({ id: lead.id, resultType: e.target.value || null })}
        >
          <option value="">{PARTNER_LEAD_TEXTS.resultUndecided}</option>
          {CONSULTATION_RESULT_OPTIONS.map((v) => (<option key={v} value={v}>{PARTNER_RESULT_LABELS[v] ?? v}</option>))}
        </select>
      </label>
    </div>
  </section>
);
