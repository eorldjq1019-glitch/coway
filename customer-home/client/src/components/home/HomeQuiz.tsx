import React, { useState } from "react";
import { Sparkles, ArrowRight, Check, X, Users, Baby, Dog, Home, HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { evaluateHomeQuiz, HomeQuizAnswers, QuizResult } from "@/lib/homeQuiz";
import { track } from "@/lib/track";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onClose: () => void;
  onComplete: (result: QuizResult) => void;
}

export function HomeQuiz({ open, onClose, onComplete }: Props) {
  const [step, setStep] = useState<number>(1);
  const [answers, setAnswers] = useState<HomeQuizAnswers>({
    familyCount: 2,
    hasBaby: false,
    hasPet: false,
    housingSize: "twoRoom",
    concerns: ["water"],
  });

  if (!open) return null;

  const handleStart = () => {
    track("step", "quiz_start");
  };

  const handleSkip = () => {
    track("step", "quiz_skip");
    onClose();
  };

  const handleFinish = () => {
    const result = evaluateHomeQuiz(answers);
    track("step", "quiz_complete", { housing: result.housingId, count: result.recommendedProductIds.length });
    toast.success(`진단 완료! ${result.recommendedProductIds.length}개 맞춤 제품이 배치되었습니다.`);
    onComplete(result);
  };

  const toggleConcern = (concern: "water" | "air" | "sleep" | "kitchen") => {
    setAnswers((prev) => {
      const exists = prev.concerns.includes(concern);
      const next = exists ? prev.concerns.filter((c) => c !== concern) : [...prev.concerns, concern];
      return { ...prev, concerns: next.length > 0 ? next : ["water"] };
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="bg-background w-full max-w-lg rounded-2xl shadow-2xl border overflow-hidden flex flex-col p-5 space-y-4">
        {/* 헤더 */}
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-sm text-foreground">우리 집 30초 맞춤 렌탈 진단 ({step}/5)</h3>
          </div>
          <button onClick={handleSkip} className="text-xs text-muted-foreground hover:text-foreground">
            직접 고르기 (건너뛰기)
          </button>
        </div>

        {/* 진행 바 */}
        <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden">
          <div className="bg-primary h-full transition-all duration-300" style={{ width: `${(step / 5) * 100}%` }} />
        </div>

        {/* 질문 1: 가족 수 */}
        {step === 1 && (
          <div className="space-y-3 py-2">
            <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5"><Users size={16} /> 함께 거주하는 가족 수는 몇 명인가요?</h4>
            <div className="grid grid-cols-2 gap-2">
              {[1, 2, 3, 4].map((cnt) => (
                <Button key={cnt} variant={answers.familyCount === cnt ? "default" : "outline"} onClick={() => setAnswers({ ...answers, familyCount: cnt })} className="h-10 text-xs">
                  {cnt === 4 ? "4인 이상" : `${cnt}인`}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* 질문 2: 아이 유무 */}
        {step === 2 && (
          <div className="space-y-3 py-2">
            <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5"><Baby size={16} /> 영유아 또는 성장기 자녀가 있나요?</h4>
            <div className="grid grid-cols-2 gap-2">
              <Button variant={answers.hasBaby ? "default" : "outline"} onClick={() => setAnswers({ ...answers, hasBaby: true })} className="h-10 text-xs">네, 자녀가 있습니다</Button>
              <Button variant={!answers.hasBaby ? "default" : "outline"} onClick={() => setAnswers({ ...answers, hasBaby: false })} className="h-10 text-xs">아니오, 없습니다</Button>
            </div>
          </div>
        )}

        {/* 질문 3: 반려동물 */}
        {step === 3 && (
          <div className="space-y-3 py-2">
            <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5"><Dog size={16} /> 함께 생활하는 반려동물이 있나요?</h4>
            <div className="grid grid-cols-2 gap-2">
              <Button variant={answers.hasPet ? "default" : "outline"} onClick={() => setAnswers({ ...answers, hasPet: true })} className="h-10 text-xs">강아지/고양이 있음</Button>
              <Button variant={!answers.hasPet ? "default" : "outline"} onClick={() => setAnswers({ ...answers, hasPet: false })} className="h-10 text-xs">반려동물 없음</Button>
            </div>
          </div>
        )}

        {/* 질문 4: 주거 형태 */}
        {step === 4 && (
          <div className="space-y-3 py-2">
            <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5"><Home size={16} /> 거주하시는 주택의 공간 형태는 어떤가요?</h4>
            <div className="grid grid-cols-3 gap-2">
              <Button variant={answers.housingSize === "studio" ? "default" : "outline"} onClick={() => setAnswers({ ...answers, housingSize: "studio" })} className="h-10 text-xs">원룸/오피스텔</Button>
              <Button variant={answers.housingSize === "twoRoom" ? "default" : "outline"} onClick={() => setAnswers({ ...answers, housingSize: "twoRoom" })} className="h-10 text-xs">투룸/소형주택</Button>
              <Button variant={answers.housingSize === "family" ? "default" : "outline"} onClick={() => setAnswers({ ...answers, housingSize: "family" })} className="h-10 text-xs">다가구/아파트</Button>
            </div>
          </div>
        )}

        {/* 질문 5: 주요 고민 */}
        {step === 5 && (
          <div className="space-y-3 py-2">
            <h4 className="font-bold text-sm text-foreground flex items-center gap-1.5"><HeartHandshake size={16} /> 가장 신경 쓰이는 건강/생활 고민은? (복수 선택)</h4>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "water", label: "깨끗한 식수 및 위생" },
                { id: "air", label: "실내 미세먼지 및 냄새" },
                { id: "sleep", label: "편안한 숙면 및 매트리스" },
                { id: "kitchen", label: "주방 조리수 및 청결" },
              ].map((c) => {
                const isChecked = answers.concerns.includes(c.id as any);
                return (
                  <Button
                    key={c.id}
                    variant={isChecked ? "default" : "outline"}
                    onClick={() => toggleConcern(c.id as any)}
                    className="h-10 text-xs justify-between"
                  >
                    <span>{c.label}</span>
                    {isChecked && <Check size={14} />}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        {/* 네비게이션 버튼 */}
        <div className="flex justify-between items-center pt-3 border-t">
          {step > 1 ? (
            <Button size="sm" variant="outline" onClick={() => setStep(step - 1)} className="text-xs h-8">이전</Button>
          ) : <div />}
          {step < 5 ? (
            <Button size="sm" onClick={() => { handleStart(); setStep(step + 1); }} className="text-xs h-8 gap-1">
              다음 <ArrowRight size={13} />
            </Button>
          ) : (
            <Button size="sm" onClick={handleFinish} className="text-xs h-8 gap-1 font-bold">
              맞춤 쇼룸 바로 진입 <Sparkles size={13} />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
export default HomeQuiz;
