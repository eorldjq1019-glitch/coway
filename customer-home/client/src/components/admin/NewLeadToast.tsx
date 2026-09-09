import React from "react";
import { PhoneCall, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface NewLeadToastProps {
  customerName: string;
  channel?: string;
  consultationId: string;
  onOpen?: (id: string) => void;
}
import { maskName } from "@shared/pii";

export function maskCustomerName(name: string): string {
  const trimmed = name?.trim();
  return trimmed ? maskName(trimmed) : "고객";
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
        border: "1px solid var(--admin-success)",
        borderRadius: "8px",
        color: "#fff",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <PhoneCall size={16} color="var(--admin-success)" />
        <div>
          <strong style={{ fontSize: "13px", display: "block" }}>
            {maskedName} 고객님 신규 접수
          </strong>
          <small style={{ fontSize: "11px", color: "var(--admin-success-soft)" }}>
            유입 채널: {channel}
          </small>
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={() => onOpen?.(consultationId)}
        style={{ fontSize: "12px", height: "28px", borderColor: "var(--admin-success)", color: "var(--admin-success)" }}
      >
        열기 <ExternalLink size={12} style={{ marginLeft: "4px" }} />
      </Button>
    </div>
  );
}
