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
  applicants = [
    { id: "app-1", name: "김*영", phone: "010-****-5521", stage: "applied", appliedAt: "09.02" },
    { id: "app-2", name: "송*민", phone: "010-****-3312", stage: "interview", appliedAt: "09.01" },
    { id: "app-3", name: "최*혁", phone: "010-****-9844", stage: "contracted", appliedAt: "08.30" },
  ],
  onMoveStage,
  className = "",
}) => {
  const { t } = useI18n();

  const columns = [
    { key: "applied" as const, label: t("applicant.stageApplied"), icon: UserPlus, color: "text-cyan-400", border: "border-cyan-500/30" },
    { key: "interview" as const, label: t("applicant.stageInterview"), icon: PhoneCall, color: "text-amber-400", border: "border-amber-500/30" },
    { key: "contracted" as const, label: t("applicant.stageContracted"), icon: FileCheck2, color: "text-emerald-400", border: "border-emerald-500/30" },
  ];

  return (
    <div className={`rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-200 backdrop-blur-sm space-y-4 ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <LayoutGrid className="h-5 w-5 text-indigo-400" />
          <div>
            <h4 className="text-sm font-bold text-white">{t("applicant.pipelineTitle")}</h4>
            <p className="text-[11px] text-slate-400">{t("applicant.pipelineSubtitle")}</p>
          </div>
        </div>
        <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300 ring-1 ring-indigo-500/30">
          파이프라인 칸반
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {columns.map((col) => {
          const Icon = col.icon;
          const items = applicants.filter((a) => a.stage === col.key);

          return (
            <div key={col.key} className={`rounded-xl border ${col.border} bg-slate-950/70 p-3 flex flex-col gap-2.5`}>
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                <div className="flex items-center gap-1.5 font-bold text-white">
                  <Icon className={`h-4 w-4 ${col.color}`} />
                  <span>{col.label}</span>
                </div>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                  {items.length}명
                </span>
              </div>

              <div className="space-y-2 flex-1">
                {items.length === 0 ? (
                  <p className="py-4 text-center text-slate-600 text-[11px]">지원자 없음</p>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 space-y-1.5 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-xs">{item.name}</span>
                        <span className="text-[10px] text-slate-500">{item.appliedAt}</span>
                      </div>
                      <div className="font-mono text-[10px] text-slate-400">{item.phone}</div>

                      {col.key !== "contracted" && onMoveStage && (
                        <button
                          type="button"
                          onClick={() => onMoveStage(item.id, col.key === "applied" ? "interview" : "contracted")}
                          className="w-full mt-1 flex items-center justify-center gap-1 rounded bg-slate-800 hover:bg-slate-700 py-1 text-[10px] font-semibold text-slate-300"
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
