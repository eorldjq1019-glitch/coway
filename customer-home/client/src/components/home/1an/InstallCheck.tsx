import React, { useState, useEffect, useMemo } from "react";
import {
  evaluateInstallCheck,
  DEFAULT_INSTALL_RULES,
  InstallCheckResult,
} from "@/lib/installCheck";
import { track } from "@/lib/track";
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
          <span>{category} 설치 가능 환경 진단</span>
        </div>
        <div>
          {result.status === "ok" && (
            <Badge className="bg-muted text-foreground border text-[11px] py-0">
              설치 가능 (적합)
            </Badge>
          )}
          {result.status === "needs" && (
            <Badge className="bg-muted text-foreground border text-[11px] py-0">
              사전 조치 필요
            </Badge>
          )}
          {result.status === "unknown" && (
            <Badge variant="outline" className="text-[11px] py-0 text-muted-foreground">
              확인 필요 ({result.answeredCount}/{result.totalCount})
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
                      className="h-6 px-2 text-[11px]"
                    >
                      예
                    </Button>
                    <Button
                      size="sm"
                      variant={currentVal === false ? "destructive" : "outline"}
                      onClick={() => handleBoolAnswer(q.id, false)}
                      className="h-6 px-2 text-[11px]"
                    >
                      아니오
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
        <div className="p-2.5 rounded-lg border bg-muted/40 border-border text-[11px] space-y-1 text-foreground">
          <strong className="block text-[11px] font-bold">
            {result.status === "needs"
              ? "사전 확인 필요 조건:"
              : result.status === "ok"
              ? "적합 완료 안내:"
              : "안내사항"}
          </strong>
          {result.notes.map((note, idx) => (
            <p key={idx} className="leading-tight text-[11px]">
              · {note}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export default InstallCheck;
