import React, { useEffect, useMemo } from "react";
import {
  calculateCareSchedule,
  formatCareDate,
  CareTimelineStage,
} from "@/lib/careSchedule";
import { useI18n } from "@/lib/i18n/useI18n";
import { track } from "@/lib/track";
import { Wrench, Sparkles, CreditCard, ShieldCheck, Award } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Props {
  termMonths?: number;
  careType?: "visit" | "self";
  cycleMonths?: number;
  installLeadDays?: number;
}

const STAGE_ICONS: Record<string, React.ReactNode> = {
  install: <Wrench size={13} />,
  first_care: <Sparkles size={13} />,
  reg_fee_end: <CreditCard size={13} />,
  term_end: <ShieldCheck size={13} />,
  ownership_transfer: <Award size={13} />,
};

export function CareTimeline({
  termMonths = 60,
  careType = "visit",
  cycleMonths,
  installLeadDays = 5,
}: Props) {
  const { lang } = useI18n();

  useEffect(() => {
    track("step", "care_timeline_view", { termMonths, careType });
  }, [termMonths, careType]);

  const stages = useMemo(() => {
    return calculateCareSchedule({
      termMonths,
      careType,
      cycleMonths,
      installLeadDays,
    });
  }, [termMonths, careType, cycleMonths, installLeadDays]);

  return (
    <div className="bg-card border rounded-xl p-3.5 shadow-sm space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-bold text-foreground">
          <Sparkles size={14} className="text-primary" />
          <span>렌탈 라이프사이클 관리 일정 미리보기</span>
        </div>
        <Badge variant="secondary" className="text-[11px] py-0 px-2 font-mono">
          {termMonths}개월 · {careType === "visit" ? "전문 방문관리" : "셀프 필터배송"}
        </Badge>
      </div>

      {/* 가로 스크롤 타임라인 컨테이너 */}
      <div className="overflow-x-auto pb-2 pt-1 scrollbar-thin">
        <div className="flex items-start min-w-[540px] relative px-2">
          {/* 가로 연결선 */}
          <div className="absolute top-4 left-6 right-6 h-0.5 bg-muted-foreground/20 z-0" />

          {stages.map((stage, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === stages.length - 1;

            return (
              <div
                key={stage.id}
                className="flex-1 flex flex-col items-center text-center relative z-10 px-1"
              >
                {/* 아이콘 원형 뱃지 */}
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                    isFirst
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : isLast
                      ? "bg-amber-500 text-white border-amber-500 shadow-sm"
                      : "bg-background text-foreground border-muted-foreground/40"
                  }`}
                >
                  {STAGE_ICONS[stage.id] || <Sparkles size={13} />}
                </div>

                {/* 날짜 표시 */}
                <span className="text-[11px] font-bold text-primary mt-2 font-mono">
                  {formatCareDate(stage.date, lang)}
                </span>

                {/* 단계 타이틀 */}
                <strong className="text-[11px] font-bold text-foreground mt-0.5">
                  {stage.label}
                </strong>

                {/* 상세 설명 */}
                <p className="text-[11px] text-muted-foreground mt-1 max-w-[100px] leading-tight">
                  {stage.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default CareTimeline;
