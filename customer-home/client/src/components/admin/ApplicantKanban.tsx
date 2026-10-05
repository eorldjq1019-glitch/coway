import React from "react";
import { LayoutGrid, UserPlus, PhoneCall, FileCheck2, ArrowRight } from "lucide-react";
import { useI18n } from "@/lib/i18n/useI18n";

export interface KanbanApplicant {
  id: string;
  name: string;
  phone: string;
  stage: "applied" | "interview" | "contracted";
  appliedAt: string;
}

export interface ApplicantKanbanProps {
  applicants?: KanbanApplicant[];
  onMoveStage?: (id: string, stage: "applied" | "interview" | "contracted") => void;
  className?: string;
}

export const ApplicantKanban: React.FC<ApplicantKanbanProps> = ({
  applicants = [],
  onMoveStage,
  className = "",
}) => {
  const { t } = useI18n();

  const columns = [
    { key: "applied" as const, label: t("applicant.stageApplied"), icon: UserPlus, color: "text-[var(--admin-accent-text)]", border: "border-[var(--admin-card-border)]" },
    { key: "interview" as const, label: t("applicant.stageInterview"), icon: PhoneCall, color: "text-[var(--admin-warning-text)]", border: "border-[var(--admin-card-border)]" },
    { key: "contracted" as const, label: t("applicant.stageContracted"), icon: FileCheck2, color: "text-[var(--admin-success-text)]", border: "border-[var(--admin-card-border)]" },
  ];

  return (
    <div className={`rounded-2xl border border-[var(--admin-card-border)] bg-[color-mix(in_srgb,var(--admin-card)_60%,transparent)] p-5 text-xs text-[var(--admin-text-main)] backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <LayoutGrid className="h-5 w-5 text-[var(--admin-accent-text)]" />
          <div>
            <h4 className="text-sm font-bold text-[var(--admin-text-main)]">{t("applicant.pipelineTitle")}</h4>
            <p className="text-[11px] text-[var(--admin-text-muted)]">{t("applicant.pipelineSubtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--admin-accent-glow)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--admin-accent-text)] ring-1 ring-[var(--admin-card-border)]">
          파이프라인 칸반
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {columns.map((col) => {
          const Icon = col.icon;
          const items = applicants.filter((a) => a.stage === col.key);

          return (
            <div key={col.key} className={`rounded-xl border ${col.border} bg-[var(--admin-bg)] p-3 flex flex-col gap-2.5`}>
              <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-2">
                <div className="flex items-center gap-1.5 font-bold text-[var(--admin-text-main)]">
                  <Icon className={`h-4 w-4 ${col.color}`} />
                  <span>{col.label}</span>
                </div>
                <span className="rounded-full bg-[var(--admin-card)] px-2 py-0.5 text-[10px] text-[var(--admin-text-muted)]">
                  {items.length}명
                </span>
              </div>

              <div className="space-y-2 flex-1">
                {items.length === 0 ? (
                  <p className="py-4 text-center text-[var(--admin-text-muted)] text-[11px]">지원자 없음</p>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-2.5 space-y-1.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[var(--admin-text-main)] text-xs">{item.name}</span>
                        <span className="text-[10px] text-[var(--admin-text-muted)]">{item.appliedAt}</span>
                      </div>
                      <div className="font-mono text-[10px] text-[var(--admin-text-muted)]">{item.phone}</div>

                      {col.key !== "contracted" && onMoveStage && (
                        <button
                          type="button"
                          onClick={() => onMoveStage(item.id, col.key === "applied" ? "interview" : "contracted")}
                          className="w-full mt-1 flex items-center justify-center gap-1 rounded bg-[var(--admin-bg)] hover:bg-[var(--admin-card-border)] py-1 text-[10px] font-semibold text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
                        >
                          <span>다음 단계 이동</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
export default ApplicantKanban;
