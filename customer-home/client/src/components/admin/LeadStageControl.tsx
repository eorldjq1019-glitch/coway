import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { STAGE_LABEL_MAP } from "@/lib/adminCategoryLabels";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { ALLOWED_TRANSITIONS, LEAD_STAGES, type LeadStage } from "@shared/leadStage";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export interface LeadStageControlProps {
  consultationId: string;
  currentStage?: string | null;
  onChanged?: () => void;
}

const FALLBACK_STAGES: readonly LeadStage[] = ["new", "consulting", "won", "lost"];

export function LeadStageControl({ consultationId, currentStage: initialStage, onChanged }: LeadStageControlProps) {
  const [current, setCurrent] = useState<string>(initialStage || "new");
  const [pendingStage, setPendingStage] = useState<LeadStage | null>(null);

  const utils = trpc.useUtils();
  const updateMutation = trpc.leadInbox.updateStage.useMutation({
    onSuccess: (_data, variables) => {
      toast.success(CONFIRM_TEXT.stageChanged);
      setCurrent(variables.stage);
      utils.adminOps?.consultationRequests?.invalidate?.();
      utils.leadInbox?.list?.invalidate?.();
      onChanged?.();
    },
    onError: (err) => {
      toast.error(err.message || "단계 변경에 실패했습니다.");
    },
  });

  const isKnownStage = (s: string): s is LeadStage => LEAD_STAGES.includes(s as LeadStage);

  const availableTransitions: readonly LeadStage[] = isKnownStage(current) && ALLOWED_TRANSITIONS[current]
    ? ALLOWED_TRANSITIONS[current]
    : FALLBACK_STAGES;

  const handleStageClick = (stage: LeadStage) => {
    if (stage === "won" || stage === "lost" || stage === "installed") {
      setPendingStage(stage);
      return;
    }
    updateMutation.mutate({ id: consultationId, stage });
  };

  const handleConfirmAction = () => {
    if (!pendingStage) return;
    const stageToUpdate = pendingStage;
    setPendingStage(null);
    updateMutation.mutate({ id: consultationId, stage: stageToUpdate });
  };

  const getDialogConfig = (stage: LeadStage | null) => {
    if (stage === "won") return CONFIRM_TEXT.stageWon;
    if (stage === "lost") return CONFIRM_TEXT.stageLost;
    if (stage === "installed") return CONFIRM_TEXT.stageInstalled;
    return null;
  };

  const dialogConfig = getDialogConfig(pendingStage);
  const currentLabel = STAGE_LABEL_MAP[current] ?? current;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main)" }}>
          {CONFIRM_TEXT.stageTitle}
        </span>
        <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>
          {CONFIRM_TEXT.stageCurrent}: <strong style={{ color: "var(--admin-accent-text)", fontWeight: 600 }}>{currentLabel}</strong>
        </span>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
        {availableTransitions.map((stage) => {
          const label = STAGE_LABEL_MAP[stage] ?? stage;
          return (
            <Button
              key={stage}
              size="sm"
              variant="outline"
              data-testid={`stage-btn-${stage}`}
              disabled={updateMutation.isPending}
              onClick={() => handleStageClick(stage)}
              style={{
                height: "26px",
                fontSize: "11px",
                borderColor: "var(--admin-card-border)",
                color: "var(--admin-text-main)",
                padding: "2px 8px",
              }}
            >
              {label}
            </Button>
          );
        })}
      </div>

      {dialogConfig && (
        <ConfirmActionDialog
          open={Boolean(pendingStage)}
          onOpenChange={(open) => {
            if (!open) setPendingStage(null);
          }}
          title={dialogConfig.title}
          description={dialogConfig.description}
          confirmLabel={dialogConfig.confirmLabel}
          cancelLabel={CONFIRM_TEXT.cancel}
          danger={pendingStage === "lost"}
          pending={updateMutation.isPending}
          onConfirm={handleConfirmAction}
        />
      )}
    </div>
  );
}
