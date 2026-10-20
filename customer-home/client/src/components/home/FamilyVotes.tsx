import React from "react";
import { trpc } from "@/lib/trpc";
import { onDemandRefetch, CUSTOMER_STALE_TIMES } from "@/lib/customerRefetch";
import { Users, ThumbsUp, ThumbsDown, MessageSquare, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Props {
  token: string;
}

export function FamilyVotes({ token }: Props) {
  // 대형 서비스 방식: 화면 열 때·탭 복귀 때만 재조회 (사장님 10-21)
  const { data: votes = [], isLoading } = trpc.sharePlan.getVotes.useQuery(
    { token },
    {
      enabled: Boolean(token),
      ...onDemandRefetch(CUSTOMER_STALE_TIMES.FAMILY_VOTES),
    }
  );

  if (isLoading || votes.length === 0) {
    return null;
  }

  const likeCount = votes.filter((v) => v.type === "like").length;
  const dislikeCount = votes.filter((v) => v.type === "dislike").length;

  return (
    <div className="bg-card border rounded-xl p-3 shadow-sm space-y-3 text-xs">
      <div className="flex items-center justify-between border-b pb-2">
        <div className="flex items-center gap-1.5 font-bold text-foreground">
          <Users size={14} className="text-primary" />
          <span>가족 투표 및 의견 현황</span>
          <Badge variant="secondary" className="text-[11px] py-0 px-1.5 ml-1">
            {votes.length}개 의견
          </Badge>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-medium">
          <span className="flex items-center gap-1 text-foreground font-bold">
            <ThumbsUp size={12} /> {likeCount}
          </span>
          <span className="flex items-center gap-1 text-destructive">
            <ThumbsDown size={12} /> {dislikeCount}
          </span>
        </div>
      </div>

      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
        {votes.map((v) => (
          <div
            key={v.id}
            className="p-2 rounded-lg bg-muted/40 border flex items-start justify-between gap-2"
          >
            <div className="space-y-0.5 flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                {v.type === "like" ? (
                  <ThumbsUp size={12} className="text-muted-foreground shrink-0" />
                ) : (
                  <ThumbsDown size={12} className="text-destructive shrink-0" />
                )}
                <span className="font-bold text-[11px] text-foreground truncate">
                  제품 ID: {v.productId}
                </span>
              </div>
              {v.comment && (
                <p className="text-[11px] text-muted-foreground break-words pl-4">
                  "{v.comment}"
                </p>
              )}
            </div>
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground shrink-0">
              <Clock size={10} />
              <span>{new Date(v.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default FamilyVotes;
