import { useState, useCallback, useRef } from "react";
import { toast } from "sonner";
import { KanbanColumn } from "../kanbanColumn";
import { dropTarget } from "./kanbanDrop";

export interface DraggedLeadInfo {
  id: string;
  leadStage?: string | null;
  name?: string;
}

export interface UseKanbanDragOptions {
  onUpdateStage: (id: string, stage: string, note?: string) => Promise<any>;
  onRefresh?: () => void | Promise<any>;
}

export interface ChoiceDialogState {
  leadId: string;
  leadName: string;
  fromStage: string;
  isWonLead?: boolean;
}

export interface ConfirmWonDialogState {
  leadId: string;
  leadName: string;
  fromStage: string;
}

export function useKanbanDrag(options: UseKanbanDragOptions) {
  const { onUpdateStage, onRefresh } = options;
  const draggedLeadRef = useRef<DraggedLeadInfo | null>(null);

  const [draggedLead, setDraggedLead] = useState<DraggedLeadInfo | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<KanbanColumn | null>(null);
  const [updatingLeadId, setUpdatingLeadId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const [choiceDialog, setChoiceDialog] = useState<ChoiceDialogState | null>(null);
  const [confirmWonDialog, setConfirmWonDialog] = useState<ConfirmWonDialogState | null>(null);

  const handleDragStart = useCallback((lead: any, e: React.DragEvent) => {
    const info: DraggedLeadInfo = {
      id: lead.id,
      leadStage: lead.leadStage,
      name: lead.name || lead.customerName || "고객",
    };
    draggedLeadRef.current = info;
    setDraggedLead(info);
    try {
      e.dataTransfer.setData("application/json", JSON.stringify(info));
      e.dataTransfer.effectAllowed = "move";
    } catch {}
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedLead(null);
    setDragOverColumn(null);
    setTimeout(() => { draggedLeadRef.current = null; }, 150);
  }, []);

  const handleDragOver = useCallback(
    (col: KanbanColumn, e: React.DragEvent) => {
      e.preventDefault();
      const currentLead = draggedLeadRef.current || draggedLead;
      if (!currentLead) return;
      const res = dropTarget(currentLead.leadStage, col);
      if (!res.ok) {
        e.dataTransfer.dropEffect = "none";
      } else {
        e.dataTransfer.dropEffect = "move";
        if (dragOverColumn !== col) setDragOverColumn(col);
      }
    },
    [draggedLead, dragOverColumn]
  );

  const handleDragLeave = useCallback(
    (col: KanbanColumn, e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
        if (dragOverColumn === col) setDragOverColumn(null);
      }
    },
    [dragOverColumn]
  );

  const executeChange = useCallback(
    async (id: string, stage: string, stageLabel: string, note?: string) => {
      setUpdatingLeadId(id);
      try {
        await onUpdateStage(id, stage, note);
        await onRefresh?.();
        toast.success(`${stageLabel} 단계로 옮겼습니다`);
      } catch (err: any) {
        toast.error(err?.message || "단계 변경에 실패했습니다.");
      } finally {
        setUpdatingLeadId(null);
      }
    },
    [onUpdateStage, onRefresh]
  );

  const handleDrop = useCallback(
    async (col: KanbanColumn, e: React.DragEvent) => {
      e.preventDefault();
      setDragOverColumn(null);
      let lead = draggedLeadRef.current || draggedLead;
      if (!lead) {
        try {
          const raw = e.dataTransfer?.getData("application/json");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.id) lead = parsed;
          }
        } catch {}
      }
      setDraggedLead(null);

      if (!lead) {
        toast.error("카드를 다시 끌어 놓아 주세요.");
        return;
      }
      if (updatingLeadId) return;

      const res = dropTarget(lead.leadStage, col);
      if (!res.ok) {
        toast.error(res.reason);
        return;
      }
      if ("noop" in res && res.noop) return;
      if ("requiresChoice" in res && res.requiresChoice) {
        setCancelReason("");
        setChoiceDialog({
          leadId: lead.id,
          leadName: lead.name || "고객",
          fromStage: lead.leadStage || "new",
          isWonLead: Boolean(res.isWonLead),
        });
        return;
      }
      if ("requiresConfirmation" in res && res.requiresConfirmation) {
        setConfirmWonDialog({
          leadId: lead.id,
          leadName: lead.name || "고객",
          fromStage: lead.leadStage || "new",
        });
        return;
      }
      if ("targetStage" in res) {
        await executeChange(lead.id, res.targetStage, res.stageLabel);
      }
    },
    [draggedLead, updatingLeadId, executeChange]
  );

  const getColumnStyle = useCallback(
    (col: KanbanColumn): React.CSSProperties => {
      const currentLead = draggedLeadRef.current || draggedLead;
      if (!currentLead) return {};
      const res = dropTarget(currentLead.leadStage, col);
      if (!res.ok) {
        return { opacity: 0.45, cursor: "not-allowed", filter: "grayscale(25%)" };
      }
      if ("noop" in res && res.noop) return {};
      const isOver = dragOverColumn === col;
      return {
        outline: isOver ? "2px dashed var(--admin-accent-text, #3b82f6)" : "1px dashed var(--admin-card-border)",
        background: isOver ? "rgba(59, 130, 246, 0.08)" : undefined,
        transition: "all 0.15s ease",
      };
    },
    [draggedLead, dragOverColumn]
  );

  return {
    draggedLead,
    dragOverColumn,
    updatingLeadId,
    cancelReason,
    setCancelReason,
    choiceDialog,
    confirmWonDialog,
    setChoiceDialog,
    setConfirmWonDialog,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    getColumnStyle,
    executeChange,
  };
}
