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

export function SharedPlanPage() {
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
    track("step", "plan_share", { token });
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
        <p className="text-sm text-muted-foreground animate-pulse">공유된 맞춤 플랜을 불러오는 중...</p>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4 text-center">
        <h2 className="text-lg font-bold text-foreground mb-2">만료되었거나 존재하지 않는 링크입니다</h2>
        <p className="text-xs text-muted-foreground mb-6">공유 플랜은 30일간 보관된 후 자동으로 만료됩니다.</p>
        <Link href="/">
          <Button size="sm" className="gap-1.5 text-xs"><Home size={13} /> 새로운 홈투어 시작하기</Button>
        </Link>
      </div>
    );
  }

  const items = plan.items || plan.productIds.map((id) => ({ productId: id }));

  const handleVote = async (productId: string, type: "like" | "dislike") => {
    if (!token) return;
    const comment = commentInputs[productId]?.trim();
    try {
      await voteMutation.mutateAsync({ token, deviceId, productId, type, comment: comment || undefined });
      const voteData = { type, comment };
      localStorage.setItem(`vote:${token}:${productId}`, JSON.stringify(voteData));
      setVotedMap((prev) => ({ ...prev, [productId]: voteData }));
      track("step", "plan_vote", { token, productId, type });
      toast.success("가족 투표와 의견이 전달되었습니다!");
    } catch (err: any) {
      toast.error(err.message || "투표 저장에 실패했습니다.");
    }
  };

  return (
    <div className="min-h-screen bg-muted/20 py-8 px-4">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="bg-card border rounded-2xl p-5 shadow-sm space-y-2 text-center">
          <Badge variant="outline" className="text-primary border-primary/30 text-[11px] py-0.5 px-2 mb-1">
            <Share2 size={10} className="mr-1" /> 가족 공유 플랜
          </Badge>
          <h1 className="text-xl font-bold text-foreground">우리 집 맞춤 렌탈 추천안</h1>
          <p className="text-xs text-muted-foreground">{plan.brandMessage}</p>
          <div className="pt-3 border-t mt-3 flex items-center justify-center gap-6 text-xs">
            <div>
              <span className="text-[11px] text-muted-foreground block">총 월 렌탈료</span>
              <strong className="text-base font-bold text-primary font-mono">월 {plan.monthlyTotal.toLocaleString()}원</strong>
            </div>
            <div className="border-l pl-6">
              <span className="text-[11px] text-muted-foreground block">담긴 제품</span>
              <strong className="text-base font-bold text-foreground font-mono">{items.length}개</strong>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-xs font-bold text-foreground px-1">제품별 마음에 드시나요? (가족 투표)</h2>
          {items.map((it: any) => {
            const hasVoted = Boolean(votedMap[it.productId]);
            const myVote = votedMap[it.productId];
            return (
              <div key={it.productId} className="bg-card border rounded-xl p-4 shadow-sm space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <strong className="text-sm font-bold text-foreground">{it.name || it.productId}</strong>
                  <span className="text-[11px] text-muted-foreground">
                    {it.term ? `${it.term}개월` : ""} {it.careType === "visit" ? "· 방문관리" : "· 셀프관리"}
                  </span>
                </div>
                {!hasVoted ? (
                  <div className="space-y-2 pt-1 border-t">
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => handleVote(it.productId, "like")} disabled={voteMutation.isPending} className="flex-1 h-8 text-xs gap-1.5 hover:text-emerald-600">
                        <ThumbsUp size={13} /> 좋아요
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleVote(it.productId, "dislike")} disabled={voteMutation.isPending} className="flex-1 h-8 text-xs gap-1.5 hover:text-destructive">
                        <ThumbsDown size={13} /> 별로예요
                      </Button>
                    </div>
                    <Input
                      value={commentInputs[it.productId] || ""}
                      onChange={(e) => setCommentInputs((prev) => ({ ...prev, [it.productId]: e.target.value }))}
                      placeholder="한 줄 의견 남기기 (전화번호/이메일 제외, 최대 120자)"
                      maxLength={120}
                      className="h-8 text-xs"
                    />
                  </div>
                ) : (
                  <div className="pt-2 border-t flex items-center justify-between bg-muted/20 p-2 rounded-lg">
                    <div className="flex items-center gap-1.5 text-foreground font-medium text-[11px]">
                      <CheckCircle2 size={13} className="text-emerald-600" />
                      <span>투표 완료 ({myVote.type === "like" ? "👍 좋아요" : "👎 별로예요"})</span>
                    </div>
                    {myVote.comment && <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">"{myVote.comment}"</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="text-center pt-4">
          <Link href="/"><Button variant="outline" size="sm" className="gap-1.5 text-xs"><Home size={13} /> 코웨이 쇼룸 둘러보기</Button></Link>
        </div>
      </div>
    </div>
  );
}
export default SharedPlanPage;
