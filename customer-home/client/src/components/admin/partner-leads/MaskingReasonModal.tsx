import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldCheck, PhoneCall, Truck, Wrench, HeartHandshake } from "lucide-react";
import { toast } from "sonner";
import { formatAuditLogMessage } from "@/lib/maskingReasonCalc";

interface MaskingReasonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerName?: string;
  onConfirm: (reason: string) => void;
}

export function MaskingReasonModal({
  open,
  onOpenChange,
  customerName = "고객",
  onConfirm,
}: MaskingReasonModalProps) {
  const reasonList = [
    { code: "consultation_call", label: "📞 렌탈 상담 통화 진행", icon: PhoneCall },
    { code: "installation_notice", label: "🚚 기사 설치 일정 안내", icon: Truck },
    { code: "as_support", label: "🛠️ 필터 및 A/S 접수 지원", icon: Wrench },
    { code: "happy_call", label: "❤️ 설치 D+3일 안심 해피콜", icon: HeartHandshake },
  ];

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
            <span style={{ fontSize: "11px", fontWeight: 800 }}>PIPA COMPLIANCE GUARD</span>
          </div>
          <DialogTitle style={{ fontSize: "15px", fontWeight: 800, color: "var(--admin-text-main)" }}>
            {customerName}님 개인정보(연락처) 조회 사유 선택
          </DialogTitle>
          <DialogDescription style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>
            개인정보보호법 및 공정위 지침에 따라 1회용 조회 사유가 WORM 감사 로그에 영구 기록됩니다.
          </DialogDescription>
        </DialogHeader>

        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "10px" }}>
          {reasonList.map((item) => {
            const Icon = item.icon;
            return (
              <Button
                key={item.code}
                variant="outline"
                onClick={() => handleSelectReason(item.label)}
                style={{
                  justifyContent: "flex-start",
                  height: "36px",
                  fontSize: "12px",
                  fontWeight: 600,
                  borderColor: "var(--admin-card-border)",
                }}
              >
                <Icon size={14} className="mr-2" color="var(--admin-accent-text)" /> {item.label}
              </Button>
            );
          })}
        </div>
        <small style={{ fontSize: "10px", color: "var(--admin-text-muted)", textAlign: "center", display: "block", marginTop: "6px" }}>
          ※ 허위 사유 입력 시 관련 법령에 의해 처벌받을 수 있습니다.
        </small>
      </DialogContent>
    </Dialog>
  );
}
