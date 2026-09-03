import React, { useState, useEffect } from "react";
import { History, ArrowRight, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadResumeState, clearResumeState, ResumeState } from "@/lib/resumeState";
import { track } from "@/lib/track";

interface Props {
  onResume: (state: ResumeState) => void;
  onReset?: () => void;
}

export function ResumeCard({ onResume, onReset }: Props) {
  const [resumeData, setResumeData] = useState<ResumeState | null>(null);

  useEffect(() => {
    const data = loadResumeState();
    if (data) {
      setResumeData(data);
      track("section_view", "resume_shown");
    }
  }, []);

  if (!resumeData) return null;

  const handleResume = () => {
    track("cta_click", "resume_click");
    onResume(resumeData);
  };

  const handleReset = () => {
    clearResumeState();
    setResumeData(null);
    onReset?.();
  };

  return (
    <div className="mx-auto max-w-4xl p-3 mb-3 bg-gradient-to-r from-amber-500/10 via-background to-primary/10 border border-amber-500/30 rounded-xl flex items-center justify-between gap-3 text-xs shadow-sm">
      <div className="flex items-center gap-2.5">
        <div className="p-2 rounded-lg bg-amber-500/20 text-amber-700 shrink-0">
          <History size={16} />
        </div>
        <div>
          <span className="font-bold text-foreground block text-xs">
            지난번 보던 {resumeData.housingLabel} {resumeData.sceneLabel}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {resumeData.cartProductIds.length > 0
              ? `담아둔 제품 ${resumeData.cartProductIds.length}개 (${resumeData.productNames.slice(0, 2).join(", ")})`
              : "쇼룸 탐색 상태"}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <Button size="sm" variant="ghost" onClick={handleReset} className="h-7 text-xs text-muted-foreground gap-1">
          <RotateCcw size={12} /> 새로 시작
        </Button>
        <Button size="sm" onClick={handleResume} className="h-7 text-xs font-bold gap-1">
          이어서 보기 <ArrowRight size={12} />
        </Button>
      </div>
    </div>
  );
}
export default ResumeCard;
