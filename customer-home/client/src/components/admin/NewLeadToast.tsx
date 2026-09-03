import React from "react";
import { PhoneCall, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface NewLeadToastProps {
  customerName: string;
  channel?: string;
  consultationId: string;
  onOpen?: (id: string) => void;
}

export function maskCustomerName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "고객";
  if (trimmed.length === 1) return trimmed;
  if (trimmed.length === 2) return `${trimmed[0]}*`;
  return `${trimmed[0]}${"*".repeat(trimmed.length - 2)}${trimmed[trimmed.length - 1]}`;
}

export function NewLeadToast({
  customerName,
  channel = "웹 상담",
  consultationId,
  onOpen,
}: NewLeadToastProps) {
  const maskedName = maskCustomerName(customerName);

  return (
    <div
      className="new-lead-toast"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        padding: "10px 14px",
        background: "#04150f",
        border: "1px solid #10b981",
        borderRadius: "8px",
        color: "#fff",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <PhoneCall size={16} color="#34d399" />
        <div>
          <strong style={{ fontSize: "13px", display: "block" }}>
            {maskedName} 고객님 신규 접수
          </strong>
          <small style={{ fontSize: "11px", color: "#a7f3d0" }}>
            유입 채널: {channel}
          </small>
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onOpen?.(consultationId)}
        style={{ fontSize: "12px", height: "28px", borderColor: "#34d399", color: "#34d399" }}
      >
        열기 <ExternalLink size={12} style={{ marginLeft: "4px" }} />
      </Button>
    </div>
  );
}
