import { useState } from "react";
import { Clock, CheckCircle, Edit2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HANDOVER_TEXTS } from "./handoverTexts";

export type HandoverPriority = "urgent" | "important" | "normal";

export interface HandoverNoteData {
  id: string;
  authorId: string;
  body: string;
  priority?: HandoverPriority;
  acknowledgedBy?: string | null;
  acknowledgedAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt?: Date | string;
  editedBy?: string | null;
  authorName?: string;
  acknowledgedByName?: string | null;
}

interface Props {
  item: HandoverNoteData;
  currentUser?: { openId?: string; role?: string };
  onAcknowledge: (id: string) => void;
  onUpdate: (id: string, body: string, priority?: HandoverPriority) => void;
  onDelete: (id: string) => void;
  isAckPending?: boolean;
}

function fmtTimeKst(d: Date | string | number | null | undefined): string {
  if (!d) return "-";
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
}

export function HandoverNoteItem({ item, currentUser, onAcknowledge, onUpdate, onDelete, isAckPending }: Props) {
  let resolvedPriority = item.priority;
  let resolvedBody = item.body;
  if (!resolvedPriority || (resolvedPriority !== "urgent" && resolvedPriority !== "important")) {
    const match = /^\[(URGENT|IMPORTANT|NORMAL)\]\s*/i.exec(resolvedBody);
    if (match) {
      resolvedPriority = match[1].toLowerCase() as HandoverPriority;
      resolvedBody = resolvedBody.slice(match[0].length);
    } else if (!resolvedPriority) resolvedPriority = "normal";
  }

  const [isEditing, setIsEditing] = useState(false);
  const [editBody, setEditBody] = useState(resolvedBody);
  const [editPriority, setEditPriority] = useState<HandoverPriority>(resolvedPriority);

  const isAuthor = Boolean(currentUser?.openId && item.authorId === currentUser.openId);
  const isMaster = currentUser?.role === "president" || currentUser?.role === "super_admin";
  const canManage = Boolean(isAuthor || isMaster);

  const isUrgent = resolvedPriority === "urgent";
  const isImportant = resolvedPriority === "important";
  const cls = isUrgent ? "priority-urgent" : isImportant ? "priority-important" : "";
  const badgeLabel = isUrgent ? HANDOVER_TEXTS.badgeUrgent : isImportant ? HANDOVER_TEXTS.badgeImportant : HANDOVER_TEXTS.badgeNormal;

  const badgeStyle = isUrgent
    ? { background: "var(--admin-danger-soft, #fef2f2)", color: "var(--admin-danger-text, #dc2626)", border: "1px solid var(--admin-danger-border, #fecaca)" }
    : isImportant
    ? { background: "var(--admin-warning-soft, #fffbeb)", color: "var(--admin-warning-text, #d97706)", border: "1px solid var(--admin-warning-border, #fde68a)" }
    : { background: "var(--admin-card, transparent)", color: "var(--admin-text-muted, #64748b)", border: "1px solid var(--admin-card-border, #cbd5e1)" };

  const isEdited = Boolean(item.editedBy || (item.updatedAt && item.createdAt && new Date(item.updatedAt).getTime() > new Date(item.createdAt).getTime()));

  const handleSave = () => {
    if (!editBody.trim()) return;
    onUpdate(item.id, editBody.trim(), editPriority);
    setIsEditing(false);
  };

  const authorDisplayName = item.authorName || HANDOVER_TEXTS.unregisteredStaff;
  const ackDisplayName = item.acknowledgedByName || HANDOVER_TEXTS.unregisteredStaff;

  return (
    <div className={`admin-handover-item ${cls}`}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="admin-handover-meta">
          <span data-testid="priority-badge" style={{ fontSize: "10px", fontWeight: 700, padding: "1px 6px", borderRadius: "4px", marginRight: "6px", display: "inline-block", ...badgeStyle }}>
            {badgeLabel}
          </span>
          <strong>{authorDisplayName}</strong> · <Clock size={11} /> {fmtTimeKst(item.createdAt)}
          {isEdited && <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{HANDOVER_TEXTS.editedLabel}</span>}
          {item.acknowledgedBy && <span className="admin-ack-badge">{HANDOVER_TEXTS.ackDonePrefix} {ackDisplayName}</span>}
        </div>

        {isEditing ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
            <Input value={editBody} onChange={(e) => setEditBody(e.target.value)} style={{ fontSize: "13px" }} />
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <label style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "2px", whiteSpace: "nowrap", cursor: "pointer" }}>
                <input type="radio" name={`p-${item.id}`} checked={editPriority === "urgent"} onChange={() => setEditPriority("urgent")} />
                {HANDOVER_TEXTS.priorityUrgent}
              </label>
              <label style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "2px", whiteSpace: "nowrap", cursor: "pointer" }}>
                <input type="radio" name={`p-${item.id}`} checked={editPriority === "important"} onChange={() => setEditPriority("important")} />
                {HANDOVER_TEXTS.priorityImportant}
              </label>
              <label style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "2px", whiteSpace: "nowrap", cursor: "pointer" }}>
                <input type="radio" name={`p-${item.id}`} checked={editPriority === "normal"} onChange={() => setEditPriority("normal")} />
                {HANDOVER_TEXTS.priorityNormal}
              </label>
              <div style={{ marginLeft: "auto", display: "flex", gap: "4px" }}>
                <Button size="sm" onClick={handleSave} style={{ height: "24px", fontSize: "11px", padding: "0 8px" }}>{HANDOVER_TEXTS.saveBtn}</Button>
                <Button size="sm" variant="outline" onClick={() => { setEditBody(resolvedBody); setEditPriority(resolvedPriority); setIsEditing(false); }} style={{ height: "24px", fontSize: "11px", padding: "0 8px" }}>{HANDOVER_TEXTS.cancelBtn}</Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="admin-handover-body">{resolvedBody}</div>
        )}
      </div>

      <div style={{ display: "flex", gap: "4px", alignItems: "center", flexShrink: 0 }}>
        {!item.acknowledgedBy && (
          <Button size="sm" variant="outline" onClick={() => onAcknowledge(item.id)} disabled={isAckPending} style={{ height: "26px", fontSize: "11px", borderColor: "var(--admin-success)", color: "var(--admin-success-text)" }}>
            <CheckCircle size={12} className="mr-1" /> {HANDOVER_TEXTS.ackBtn}
          </Button>
        )}
        {!isEditing && canManage && (
          <>
            <Button size="sm" variant="ghost" onClick={() => setIsEditing(true)} style={{ height: "26px", fontSize: "11px", padding: "0 6px" }} aria-label={HANDOVER_TEXTS.editBtn}>
              <Edit2 size={12} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { if (window.confirm(HANDOVER_TEXTS.deleteConfirm)) onDelete(item.id); }} style={{ height: "26px", fontSize: "11px", padding: "0 6px", color: "var(--admin-danger-text)" }} aria-label={HANDOVER_TEXTS.deleteBtn}>
              <Trash2 size={12} />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
