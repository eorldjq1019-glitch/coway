import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldCheck, PhoneCall, Truck, Wrench, HeartHandshake, Calendar, CheckCircle2, Coins } from "lucide-react";
import { toast } from "sonner";
import { formatAuditLogMessage } from "@/lib/maskingReasonCalc";
import { DEFAULT_CUSTOMER_MASKING_REASONS, PARTNER_LEAD_TEXTS } from "./partnerLeadTexts";

export type MaskingReasonItem = {
  code: string;
  label: string;
  icon?: any;
};

interface MaskingReasonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerName?: string;
  reasons?: readonly MaskingReasonItem[] | MaskingReasonItem[];
  onConfirm: (reason: string) => void;
}

const DEFAULT_ICON_MAP: Record<string, any> = {
  consultation_call: PhoneCall,
  installation_notice: Truck,
  as_support: Wrench,
  happy_call: HeartHandshake,
  partner_intro_call: PhoneCall,
  partner_schedule: Calendar,
  partner_approval_notice: CheckCircle2,
  partner_settlement_notice: Coins,
};

export function MaskingReasonModal({
  open,
  onOpenChange,
  customerName = "고객",
  reasons = DEFAULT_CUSTOMER_MASKING_REASONS,
  onConfirm,
}: MaskingReasonModalProps) {
  const handleSelectReason = (label: string) => {
    onConfirm(label);
    toast.success(formatAuditLogMessage(label));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="consult-dialog" style={{ maxWidth: "420px" }}>
        <DialogHeader>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--admin-accent-text)" }}>
            <ShieldCheck size={18} />
            <span style={{ fontSize: "12px", fontWeight: 800 }}>PIPA COMPLIANCE GUARD</span>
          </div>
          <DialogTitle style={{ fontSize: "15px", fontWeight: 800, color: "var(--admin-text-main)" }}>
            {`${customerName}${PARTNER_LEAD_TEXTS.modalTitleSuffix}`}
          </DialogTitle>
          <DialogDescription style={{ fontSize: "12px", color: "var(--admin-text-main)" }}>
            {PARTNER_LEAD_TEXTS.modalDescription}
          </DialogDescription>
        </DialogHeader>

        <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "10px" }}>
          {reasons.map((item) => {
            const Icon = item.icon || DEFAULT_ICON_MAP[item.code] || PhoneCall;
            return (
              <Button
                key={item.code}
                variant="outline"
                onClick={() => handleSelectReason(item.label)}
                style={{
                  justifyContent: "flex-start",
                  height: "38px",
                  fontSize: "12px",
                  fontWeight: 600,
                  borderColor: "var(--admin-card-border)",
                  color: "var(--admin-text-main)",
                }}
              >
                <Icon size={14} className="mr-2" style={{ color: "var(--admin-accent-text)" }} /> {item.label}
              </Button>
            );
          })}
        </div>
        <small style={{ fontSize: "12px", color: "var(--admin-text-main)", textAlign: "center", display: "block", marginTop: "8px" }}>
          {PARTNER_LEAD_TEXTS.modalWarning}
        </small>
      </DialogContent>
    </Dialog>
  );
}
