import { useMemo, useState } from "react";
import { CheckCircle2, Star } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ExperienceState } from "@/components/ExperienceState";

export default function LeadSurvey() {
  const token = useMemo(() => new URLSearchParams(window.location.search).get("token") ?? "", []);
  const survey = trpc.public.survey.useQuery({ token }, { enabled: Boolean(token) });
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState("");
  const utils = trpc.useUtils();
  const submit = trpc.public.submitSurvey.useMutation({
    onSuccess: () => utils.public.survey.invalidate({ token }),
    onError: (error) => toast.error(error.message || "의견을 보내지 못했습니다. 다시 시도해 주세요."),
  });

  if (!token) return <main className="survey-page py-16 px-4 max-w-[560px] mx-auto"><ExperienceState kind="empty" title="유효하지 않은 설문 링크입니다." description="상담 담당자가 전달한 설문 링크로 다시 접속해 주세요." actionLabel="소개 페이지로 이동" actionKind="navigate" onAction={() => { window.location.href = "/"; }} /></main>;
  if (survey.isLoading) return <main className="survey-page py-16 px-4 max-w-[560px] mx-auto"><ExperienceState kind="loading" title="설문을 준비하고 있어요." description="잠시만 기다려 주세요." /></main>;
  if (survey.isError) return <main className="survey-page py-16 px-4 max-w-[560px] mx-auto"><ExperienceState kind="error" title="설문을 불러오지 못했어요." description="네트워크 연결을 확인한 뒤 다시 시도해 주세요." actionLabel="다시 시도" onAction={() => survey.refetch()} /></main>;
  if (!survey.data) return <main className="survey-page py-16 px-4 max-w-[560px] mx-auto"><ExperienceState kind="empty" title="유효하지 않은 설문 링크입니다." description="상담 담당자가 전달한 설문 링크로 다시 접속해 주세요." actionLabel="소개 페이지로 이동" actionKind="navigate" onAction={() => { window.location.href = "/"; }} /></main>;

  if (survey.data?.submittedAt) {
    return (
      <main className="survey-page py-16 px-4 max-w-[560px] mx-auto">
        <section className="rounded-xl bg-card border border-border p-8 sm:p-10 shadow-[var(--shadow-subtle)] text-center">
          <div className="w-14 h-14 rounded-full bg-muted text-foreground flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={28} />
          </div>
          <h1 className="text-2xl font-extrabold text-foreground mb-2">의견을 보내주셔서 감사합니다.</h1>
          <p className="text-sm text-muted-foreground">더 나은 상담 경험을 만드는 데 소중히 활용하겠습니다.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="survey-page py-16 px-4 max-w-[560px] mx-auto">
      <section className="rounded-xl bg-card border border-border p-8 sm:p-10 shadow-[var(--shadow-subtle)] text-center">
        <span className="inline-block px-3 py-1 rounded-full bg-muted text-foreground text-xs font-bold mb-3">
          코웨이 세컨드잡
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground mb-2">상담 경험은 어떠셨나요?</h1>
        <p className="text-xs sm:text-sm text-muted-foreground mb-6">별점을 선택하고, 개선 의견이 있다면 남겨 주세요.</p>

        <div className="flex justify-center gap-2 mb-6">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              type="button"
              key={value}
              onClick={() => setScore(value)}
              aria-label={`${value}점`}
              className="p-1.5 text-amber-400 hover:scale-110 transition-transform cursor-pointer"
            >
              <Star size={32} fill={value <= score ? "currentColor" : "none"} strokeWidth={1.5} />
            </button>
          ))}
        </div>

        <textarea
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          placeholder="상담 경험 또는 개선 의견을 남겨 주세요. (선택)"
          maxLength={1000}
          className="w-full h-28 p-3.5 rounded-[16px] border border-border bg-background text-sm text-foreground outline-none focus:border-border resize-none mb-6"
        />

        <button
          type="button"
          disabled={score === 0 || submit.isPending}
          onClick={() => submit.mutate({ token, score, feedback: feedback || undefined })}
          className="rainbow-outline w-full py-3.5 rounded-full text-base font-bold text-foreground disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-opacity"
        >
          의견 보내기
        </button>
      </section>
    </main>
  );
}
