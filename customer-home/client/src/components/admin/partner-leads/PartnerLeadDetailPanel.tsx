import React, { useState, useEffect } from "react";
import { MessageSquarePlus, X, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ExperienceState } from "@/components/ExperienceState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { PiiWatermark } from "@/components/admin/PiiWatermark";
import { priorities, getStatusLabel } from "./leadFilterUtils";
import { partnerStageOf, PARTNER_STAGE_LABELS } from "../../../../../shared/partnerStage";
import { MaskingReasonModal } from "./MaskingReasonModal";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { PartnerLeadHistory } from "./PartnerLeadHistory";
import {
  PartnerLeadContactSection,
  PartnerLeadInfoSection,
  PartnerLeadApprovalSection,
  PartnerLeadControlsSection,
} from "./PartnerLeadDetailSections";
import { PartnerBankAccountAdminCard } from "./PartnerBankAccountAdminCard";
import { PartnerContractAdminCard } from "./PartnerContractAdminCard";
import { PartnerDocsAdminCard } from "./PartnerDocsAdminCard";
import { LeadJunkDeleteDialog } from "../LeadJunkDeleteDialog";
import { PARTNER_LEAD_TEXTS, PARTNER_MASKING_REASONS } from "./partnerLeadTexts";
import "./PartnerLeadDetail.css";

export type DetailData = {
  lead: {
    id: string; name: string; phone: string; status: string;
    priority: keyof typeof priorities; resultType?: string | null;
    partnerApprovalStatus?: "pending" | "approved" | "rejected";
    issuedReferralCode?: string | null; assignedToUserId?: string | null;
    email?: string | null; preferredContactMethod?: string | null;
    preferredTime?: string | null; preferredTimeSlot?: string | null;
    region?: string | null; utmSource?: string | null;
    utmMedium?: string | null; utmCampaign?: string | null; utmContent?: string | null;
    referralCode?: string | null; duplicateCount?: number;
    createdAt?: Date | string; portalLinkSentAt?: Date | string | null;
  };
  notes: Array<{ id: string; body: string; createdAt: Date | string; authorName?: string | null }>;
  events: Array<{ id: string; eventType: string; detail?: string | null; createdAt: Date | string }>;
};

type StaffItem = { id: string; name: string; email?: string | null; role: string; openId?: string };

type PartnerLeadDetailPanelProps = {
  selectedId: string | null; detailData?: DetailData | null; isLoading: boolean; isError: boolean;
  onRefetch: () => void; staffList?: StaffItem[]; staffError?: boolean; note: string;
  setNote: (note: string) => void; onAddNote: () => void; isAddingNote: boolean;
  onUpdateLead: (params: { id: string; assignedToUserId?: string | null; priority?: keyof typeof priorities; resultType?: any }) => void;
  onApprovePartner: (id: string) => void; isApproving: boolean;
  onRejectPartner: (id: string) => void; isRejecting: boolean;
  onCreateSurvey?: (id: string) => void; isCreatingSurvey?: boolean;
  isManagerOrAbove?: boolean; onClose?: () => void; children?: React.ReactNode;
};

export const PartnerLeadDetailPanel: React.FC<PartnerLeadDetailPanelProps> = (props) => {
  const { selectedId, detailData, isLoading, isError, onRefetch, staffList = [], note, setNote, onAddNote, isAddingNote, onUpdateLead, onApprovePartner, isApproving, onRejectPartner, isRejecting, isManagerOrAbove = false, onClose, children } = props;

  const [unmaskedPhone, setUnmaskedPhone] = useState<string | null>(null);
  const [isUnmasked, setIsUnmasked] = useState(false);
  const [isMaskingModalOpen, setIsMaskingModalOpen] = useState(false);
  const [isDevDeleteOpen, setIsDevDeleteOpen] = useState(false);

  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const isSuperAdmin = meQuery.data?.role === "super_admin";

  useEffect(() => {
    setIsUnmasked(false);
    setUnmaskedPhone(null);
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedId, onClose]);

  const unmaskMut = trpc.adminOps.unmaskConsultationPhone.useMutation({
    onSuccess: (data: any) => {
      if (data?.phone) setUnmaskedPhone(data.phone);
      setIsUnmasked(true);
    },
    onError: (err) => { toast.error(err.message || PARTNER_LEAD_TEXTS.unmaskFailed); },
  });

  if (!selectedId) return null;

  const handleCopyLink = (code: string) => {
    const shareUrl = `${window.location.origin}/m/${encodeURIComponent(code)}`;
    navigator.clipboard.writeText(`${shareUrl}${PARTNER_LEAD_TEXTS.ftcNotice}`);
    toast.success(PARTNER_LEAD_TEXTS.copyShareLinkSuccess);
  };

  return (
    <div className="admin-drawer-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <aside className="admin-drawer-panel" onClick={(e) => e.stopPropagation()}>
        <PiiWatermark />
        <header className="admin-drawer-header">
          <div className="partner-drawer-header-left">
            <h3>{detailData?.lead?.name || PARTNER_LEAD_TEXTS.titleSuffix}</h3>
            {detailData?.lead && (
              <div className="partner-drawer-header-meta">
                <span className={`status-badge status-${detailData.lead.status}`}>{PARTNER_STAGE_LABELS[partnerStageOf(detailData.lead)]}</span>
                {detailData.lead.createdAt && <span>{fmtKst(detailData.lead.createdAt)}</span>}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            {isSuperAdmin && (
              <Button
                variant="ghost"
                size="sm"
                data-testid="partner-lead-dev-delete"
                aria-label={PARTNER_LEAD_TEXTS.devDeleteAria}
                onClick={() => setIsDevDeleteOpen(true)}
              >
                <Trash2 size={16} /> {PARTNER_LEAD_TEXTS.devDelete}
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onClose} aria-label={PARTNER_LEAD_TEXTS.close}>
              <X size={18} />
            </Button>
          </div>
        </header>

        <div className="admin-drawer-body">
          {isLoading && <LoadingSkeleton lines={6} />}
          {!isLoading && (isError || !detailData) && (
            <ExperienceState kind="error" title={PARTNER_LEAD_TEXTS.loadErrorTitle} description={PARTNER_LEAD_TEXTS.loadErrorDesc} actionLabel={PARTNER_LEAD_TEXTS.retry} onAction={onRefetch} />
          )}
          {!isLoading && !isError && detailData && (
            <>
              <PartnerLeadContactSection
                lead={detailData.lead} isUnmasked={isUnmasked} unmaskedPhone={unmaskedPhone}
                onOpenMaskingModal={() => setIsMaskingModalOpen(true)}
                onToggleMask={() => { setIsUnmasked(false); setUnmaskedPhone(null); }}
              />
              <PartnerLeadInfoSection lead={detailData.lead} />
              <PartnerLeadApprovalSection
                lead={detailData.lead} isManagerOrAbove={isManagerOrAbove} isApproving={isApproving}
                isRejecting={isRejecting} onApprove={() => onApprovePartner(detailData.lead.id)}
                onReject={() => onRejectPartner(detailData.lead.id)}
                onCopyLink={() => handleCopyLink(detailData.lead.issuedReferralCode || detailData.lead.referralCode || "")}
              />
              {isManagerOrAbove && (
                <PartnerDocsAdminCard partnerId={detailData.lead.id} isManagerOrAbove={isManagerOrAbove} />
              )}
              {detailData.lead.partnerApprovalStatus === "approved" && isManagerOrAbove && (
                <>
                  <PartnerBankAccountAdminCard
                    partnerId={detailData.lead.id}
                    isManagerOrAbove={isManagerOrAbove}
                    approvalStatus={detailData.lead.partnerApprovalStatus}
                  />
                  <PartnerContractAdminCard
                    partnerId={detailData.lead.id}
                    isManagerOrAbove={isManagerOrAbove}
                    approvalStatus={detailData.lead.partnerApprovalStatus}
                  />
                </>
              )}
              {detailData.lead.partnerApprovalStatus !== "approved" && (
                <PartnerLeadControlsSection
                  lead={detailData.lead} staffList={staffList} onUpdateLead={onUpdateLead}
                />
              )}
              <section className="admin-drawer-section lead-note-box">
                <h4><MessageSquarePlus size={15} style={{ display: "inline", verticalAlign: "middle", marginRight: "4px" }} />{PARTNER_LEAD_TEXTS.noteTitle}</h4>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={PARTNER_LEAD_TEXTS.notePlaceholder} maxLength={4000} rows={3} />
                <button type="button" disabled={!note.trim() || isAddingNote} onClick={onAddNote}>{PARTNER_LEAD_TEXTS.saveNote}</button>
              </section>
              <PartnerLeadHistory notes={detailData.notes} events={detailData.events} />
              {children}
            </>
          )}
        </div>

        {detailData?.lead && (
          <MaskingReasonModal
            open={isMaskingModalOpen} onOpenChange={setIsMaskingModalOpen} customerName={detailData.lead.name}
            reasons={PARTNER_MASKING_REASONS} onConfirm={(reason) => unmaskMut.mutate({ consultationId: selectedId, reason })}
          />
        )}

        {isSuperAdmin && (
          <LeadJunkDeleteDialog
            open={isDevDeleteOpen} onOpenChange={setIsDevDeleteOpen} selectedIds={[selectedId]}
            onDeleted={() => { setIsDevDeleteOpen(false); onRefetch?.(); onClose?.(); }}
          />
        )}
      </aside>
    </div>
  );
};
