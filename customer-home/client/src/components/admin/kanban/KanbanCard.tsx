import React from "react";
import { Eye } from "lucide-react";
import { fmtKst } from "@/lib/adminDate";
import { ClaimLeadButton } from "../ClaimLeadButton";
import { getLeadSourceLabel } from "./kanbanDrop";

export interface KanbanCardProps {
  item: any;
  isUpdating?: boolean;
  isDragging?: boolean;
  onSelect: (item: any) => void;
  onDragStart?: (item: any, e: React.DragEvent) => void;
  onDragEnd?: () => void;
  currentUserId?: string;
}

export function KanbanCard({
  item,
  isUpdating,
  isDragging,
  onSelect,
  onDragStart,
  onDragEnd,
  currentUserId,
}: KanbanCardProps) {
  const isDelayed =
    (item.leadStage ?? "new") === "new" &&
    Date.now() - new Date(item.createdAt || item.preferredAt).getTime() > 30 * 60 * 1000;

  const cardOpacity = isUpdating || isDragging ? 0.4 : 1;
  const cursorStyle = isUpdating ? "wait" : "grab";

  return (
    <div
      data-lead-card=""
      draggable={!isUpdating}
      onDragStart={(e) => onDragStart?.(item, e)}
      onDragEnd={onDragEnd}
      onClick={() => onSelect(item)}
      title={isDelayed ? "골든타임(30분) 초과 미응대 상담" : undefined}
      style={{
        background: "var(--admin-card)",
        border: isDelayed ? "1px solid var(--admin-danger)" : "1px solid var(--admin-card-border)",
        borderRadius: "8px",
        padding: "10px",
        cursor: cursorStyle,
        opacity: cardOpacity,
        userSelect: "none",
        transition: "opacity 0.2s ease, transform 0.15s ease",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <strong style={{ fontSize: "13px", color: isDelayed ? "var(--admin-danger-text)" : "var(--admin-text-main)" }}>
            {item.name}
          </strong>
          {Boolean((item as any).quoteOutdated) && (
            <span className="admin-chip-danger" style={{ fontSize: "9px", padding: "1px 5px", borderRadius: "4px", fontWeight: 600 }}>
              견적가 변경됨
            </span>
          )}
          {Number((item as any).reapplyCount || 0) > 1 && (
            <span className="admin-chip-warning" style={{ fontSize: "9px", padding: "1px 5px", borderRadius: "4px", fontWeight: 600 }}>
              재신청 {(item as any).reapplyCount}회
            </span>
          )}
        </div>
        <small style={{ fontSize: "10px", color: "var(--admin-success-text)" }}>
          {fmtKst(item.preferredAt, { month: "numeric", day: "numeric" })}
        </small>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "2px 0 6px" }}>
        <p style={{ margin: 0, fontSize: "11px", color: "var(--admin-text-muted)" }}>{item.phone}</p>
        <div style={{ display: "flex", gap: "4px" }}>
          {Boolean((item as any).referralCode ?? (item as any).source?.partnerCode) && (
            <span data-user-content style={{ fontSize: "9px", background: "color-mix(in srgb, var(--admin-info-text) 14%, var(--admin-card))", color: "var(--admin-info-text)", padding: "1px 4px", borderRadius: "3px" }}>
              🤝 {String((item as any).referralCode ?? (item as any).source?.partnerCode)}
            </span>
          )}
          {(item as any).source && (
            <span
              data-source-chip=""
              style={{
                fontSize: "9px",
                background: "rgba(52, 211, 153, 0.15)",
                color: "var(--admin-success-text)",
                padding: "1px 4px",
                borderRadius: "3px",
              }}
            >
              {getLeadSourceLabel((item as any).source)}
            </span>
          )}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "10px", color: "var(--admin-success-text)" }}>
          {item.planJson?.monthlyTotal ? `${item.planJson.monthlyTotal.toLocaleString()}원/월` : "-"}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <ClaimLeadButton consultationId={item.id} assigneeId={item.assigneeId} currentUserId={currentUserId} />
          <Eye size={12} color="var(--admin-success-text)" />
        </div>
      </div>
    </div>
  );
}
