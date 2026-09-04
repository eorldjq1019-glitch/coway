import React, { useState, useEffect, useMemo } from "react";
import {
  evaluateInstallCheck,
  DEFAULT_INSTALL_RULES,
  InstallCheckResult,
} from "@/lib/installCheck";
import { track } from "@/lib/track";
import { CheckCircle2, AlertTriangle, HelpCircle, Check, X, Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface Props {
  category?: string;
  onComplete?: (result: InstallCheckResult) => void;
  initialAnswers?: Record<string, any>;
}

export function InstallCheck({
  category = "정수기",
  onComplete,
  initialAnswers = {},
}: Props) {
  const [answers, setAnswers] = useState<Record<string, any>>(initialAnswers);

  const questions = useMemo(() => {
    let norm = category;
    if (category.includes("purifier") && !category.includes("air")) norm = "정수기";
    else if (category.includes("air")) norm = "공기청정기";
    else if (category.includes("bidet")) norm = "비데";
    else if (category.includes("mattress")) norm = "매트리스";
    return DEFAULT_INSTALL_RULES[norm] || DEFAULT_INSTALL_RULES["정수기"];
  }, [category]);

  const result = useMemo(() => {
    return evaluateInstallCheck(category, answers);
  }, [category, answers]);

  useEffect(() => {
    track("step", "install_check", { category, status: result.status });
    if (onComplete) {
      onComplete(result);
    }
  }, [category, result.status]);

  const handleBoolAnswer = (qId: string, val: boolean) => {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  };

  const handleNumAnswer = (qId: string, val: string) => {
    const num = val === "" ? "" : Number(val);
    setAnswers((prev) => ({ ...prev, [qId]: num }));
  };

  return (
    <div className="bg-card border rounded-xl p-3.5 shadow-sm space-y-3 text-xs">
      <div className="flex items-center justify-between border-b pb-2">
        <div className="flex items-center gap-1.5 font-bold text-foreground">
          <Ruler size={14} className="text-primary" />
          <span>{category} 설치 가능 환경 진단</span>
        </div>
        <div>
          {result.status === "ok" && (
            <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[11px] py-0 gap-1">
              <CheckCircle2 size={11} /> 설치 가능 (적합)
            </Badge>
          )}
          {result.status === "needs" && (
            <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-[11px] py-0 gap-1">
              <AlertTriangle size={11} /> 사전 조치 필요
            </Badge>
          )}
          {result.status === "unknown" && (
            <Badge variant="outline" className="text-[11px] py-0 gap-1 text-muted-foreground">
              <HelpCircle size={11} /> 확인 필요 ({result.answeredCount}/{result.totalCount})
            </Badge>
          )}
        </div>
      </div>

      {/* 질문 리스트 */}
      <div className="space-y-2.5 pt-1">
        {questions.map((q) => {
          const currentVal = answers[q.id];

          return (
            <div key={q.id} className="p-2 rounded-lg bg-muted/30 border space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground text-[11px] leading-snug">
                  {q.question}
                </span>
                {q.type === "boolean" ? (
                  <div className="flex gap-1 shrink-0">
                    <Button
                      size="sm"
                      variant={currentVal === true ? "default" : "outline"}
                      onClick={() => handleBoolAnswer(q.id, true)}
                      className="h-6 px-2 text-[11px] gap-1"
                    >
                      <Check size={10} /> 예
                    </Button>
                    <Button
                      size="sm"
                      variant={currentVal === false ? "destructive" : "outline"}
                      onClick={() => handleBoolAnswer(q.id, false)}
                      className="h-6 px-2 text-[11px] gap-1"
                    >
                      <X size={10} /> 아니오
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 shrink-0 w-24">
                    <Input
                      type="number"
                      value={currentVal !== undefined ? currentVal : ""}
                      onChange={(e) => handleNumAnswer(q.id, e.target.value)}
                      placeholder={String(q.minNumber || 20)}
                      className="h-6 text-[11px] px-1 text-right"
                    />
                    <span className="text-[11px] text-muted-foreground">cm</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 진단 결과 가이드 안내문 */}
      {result.notes.length > 0 && (
        <div
          className={`p-2.5 rounded-lg border text-[11px] space-y-1 ${
            result.status === "ok"
              ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-700"
              : result.status === "needs"
              ? "bg-amber-500/5 border-amber-500/20 text-amber-700"
              : "bg-muted/40 border-muted text-muted-foreground"
          }`}
        >
          <strong className="block text-[11px] font-bold">
            {result.status === "needs"
              ? "⚠️ 이런 조건이 사전에 필요합니다:"
              : result.status === "ok"
              ? "✅ 완벽합니다!"
              : "ℹ️ 안내사항"}
          </strong>
          {result.notes.map((note, idx) => (
            <p key={idx} className="leading-tight text-[11px]">
              • {note}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export default InstallCheck;
