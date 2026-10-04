import React, { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { track } from "@/lib/track";
import { ThumbsUp, ThumbsDown, CheckCircle2, Home, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { nanoid } from "nanoid";
import { useI18n } from "@/lib/i18n/useI18n";
import { formatWon } from "@/lib/formatMoney";

export function SharedPlanPage() {
  const { t } = useI18n();
  const { token } = useParams<{ token: string }>();
  const [deviceId] = useState(() => {
    let id = localStorage.getItem("coway_device_id");
    if (!id) {
      id = nanoid(12);
      localStorage.setItem("coway_device_id", id);
    }
    return id;
  });

  const { data: plan, isLoading } = trpc.sharePlan.resolve.useQuery(
    { token: token || "" },
    { enabled: Boolean(token) }
  );

  const voteMutation = trpc.sharePlan.vote.useMutation();
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [votedMap, setVotedMap] = useState<Record<string, { type: "like" | "dislike"; comment?: string }>>({});

  useEffect(() => {
    if (!token) return;
    // 공유 토큰은 열람 권한이라 분석 테이블에 남기지 않는다 — 공유 유입 표시만.
    track("step", "plan_share", { viaShare: true });
    const localVotes: Record<string, any> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`vote:${token}:`)) {
        const prodId = key.replace(`vote:${token}:`, "");
        try { localVotes[prodId] = JSON.parse(localStorage.getItem(key) || "{}"); } catch {}
      }
    }
    setVotedMap(localVotes);
  }, [token]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <meta name="robots" content="noindex" />
        <p className="text-sm text-muted-foreground animate-pulse">{t("sharedPlan.loading")}</p>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4 text-center">
        <meta name="robots" content="noindex" />
        <h2 className="text-lg font-bold text-foreground mb-2">{t("sharedPlan.expiredTitle")}</h2>
        <p className="text-xs text-muted-foreground mb-6">{t("sharedPlan.expiredDesc")}</p>
        <Link href="/">
          <Button size="sm" className="gap-1.5 text-xs"><Home size={13} /> {t("sharedPlan.startNewHomeTour")}</Button>
        </Link>
      </div>
    );
  }

  const items = plan?.items || (plan?.productIds ? plan.productIds.map((id: string) => ({ productId: id })) : []);
  const monthlyTotalStr = typeof plan?.monthlyTotal === "number" ? formatWon(plan.monthlyTotal) : "-";

  const handleVote = async (productId: string, type: "like" | "dislike") => {
    if (!token) return;
    const comment = commentInputs[productId]?.trim();
    try {
      await voteMutation.mutateAsync({ token, deviceId, productId, type, comment: comment || undefined });
      const voteData = { type, comment };
      localStorage.setItem(`vote:${token}:${productId}`, JSON.stringify(voteData));
      setVotedMap((prev) => ({ ...prev, [productId]: voteData }));
      track("step", "plan_vote", { viaShare: true, productId, type });
      toast.success(t("sharedPlan.voteSuccess"));
    } catch (err: any) {
      toast.error(err.message || t("sharedPlan.voteFail"));
    }
  };

  return (
    <div className="min-h-screen bg-muted/20 py-8 px-4">
      <meta name="robots" content="noindex" />
      <div className="max-w-xl mx-auto space-y-5">
        <div className="bg-card border rounded-2xl p-5 shadow-sm space-y-2 text-center">
          <Badge variant="outline" className="text-primary border-primary/30 text-[11px] py-0.5 px-2 mb-1">
            <Share2 size={10} className="mr-1" /> {t("sharedPlan.familyPlanBadge")}
          </Badge>
          <h1 className="text-xl font-bold text-foreground">{t("sharedPlan.customTitle")}</h1>
          <p className="text-xs text-muted-foreground">{plan?.brandMessage}</p>
          <div className="pt-3 border-t mt-3 flex items-center justify-center gap-6 text-xs">
            <div>
              <span className="text-[11px] text-muted-foreground block">{t("sharedPlan.totalMonthlyFee")}</span>
              <strong className="text-base font-bold text-primary font-mono">{t("sharedPlan.monthlyWon", { amount: monthlyTotalStr })}</strong>
            </div>
            <div className="border-l pl-6">
              <span className="text-[11px] text-muted-foreground block">{t("sharedPlan.includedProducts")}</span>
              <strong className="text-base font-bold text-foreground font-mono">{t("sharedPlan.itemCount", { count: items.length })}</strong>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-bold text-foreground px-1">{t("sharedPlan.voteSectionTitle")}</h2>
          {items.map((it: any) => {
            const hasVoted = Boolean(votedMap[it.productId]);
            const myVote = votedMap[it.productId];
            return (
              <div key={it.productId} className="bg-card border rounded-xl p-4 shadow-sm space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="text-sm font-bold text-foreground">{it.name || it.productId}</strong>
                  <span className="text-[11px] text-muted-foreground">
                    {it.term ? t("sharedPlan.termMonth", { term: it.term }) : ""} {it.careType === "visit" ? t("sharedPlan.careVisit") : t("sharedPlan.careSelf")}
                  </span>
                </div>
                {!hasVoted ? (
                  <div className="space-y-2 pt-1 border-t">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleVote(it.productId, "like")} disabled={voteMutation.isPending} className="flex-1 h-8 text-xs gap-1.5 hover:text-emerald-600">
                        <ThumbsUp size={13} /> {t("sharedPlan.like")}
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleVote(it.productId, "dislike")} disabled={voteMutation.isPending} className="flex-1 h-8 text-xs gap-1.5 hover:text-destructive">
                        <ThumbsDown size={13} /> {t("sharedPlan.dislike")}
                      </Button>
                    </div>
                    <Input
                      value={commentInputs[it.productId] || ""}
                      onChange={(e) => setCommentInputs((prev) => ({ ...prev, [it.productId]: e.target.value }))}
                      placeholder={t("sharedPlan.commentPlaceholder")}
                      maxLength={120}
                      className="h-8 text-xs"
                    />
                  </div>
                ) : (
                  <div className="pt-2 border-t flex items-center justify-between bg-muted/20 p-2 rounded-lg">
                    <div className="flex items-center gap-1.5 text-foreground font-medium text-[11px]">
                      <CheckCircle2 size={13} className="text-emerald-600" />
                      <span>{t("sharedPlan.voted")} ({myVote.type === "like" ? t("sharedPlan.votedLike") : t("sharedPlan.votedDislike")})</span>
                    </div>
                    {myVote.comment && <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">"{myVote.comment}"</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center pt-4">
          <Link href="/"><Button variant="outline" size="sm" className="gap-1.5 text-xs"><Home size={13} /> {t("sharedPlan.exploreShowroom")}</Button></Link>
        </div>
      </div>
    </div>
  );
}
export default SharedPlanPage;