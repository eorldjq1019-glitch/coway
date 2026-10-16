import React from "react";
import { Globe, Send, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

function formatResult(status?: number | string, skipped?: string, ok?: boolean): string {
  if (skipped === "not_production") return "운영 아님";
  if (skipped === "daily_limit") return "오늘 횟수 소진";
  if (skipped === "no_cache") return "캐시 준비 안 됨";
  if (skipped === "limit_unavailable") return "잠시 후 다시";
  if (skipped === "retry_after") return "검색엔진 요청 대기 중";
  if (skipped === "deadline") return "시간 초과";
  if (skipped === "no_redis") return "Redis 연결 없음";
  if (status === 202) return "검증 대기";
  if (status === 200) return "성공";
  if (status === 429) return "검색엔진 요청 대기 중 (429)";
  if (status) return `응답: ${status}`;
  if (ok) return "성공";
  return "기록 없음";
}

function formatKstTime(isoString?: string): string {
  if (!isoString) return "-";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  } catch {
    return isoString;
  }
}

export function AdminSeoPanel() {
  const statusQuery = trpc.seoAdmin.status.useQuery();

  const pingMutation = trpc.seoAdmin.pingNow.useMutation({
    onSuccess: (res) => {
      if (res.ok) {
        toast.success(`검색엔진 알림 완료 (${res.sent ?? 0}개 주소 전송)`);
      } else if (res.skipped) {
        toast.info(`알림 건너뜀: ${formatResult(res.status, res.skipped, res.ok)}`);
      } else {
        toast.error(`알림 처리 실패: 상태코드 ${res.status ?? "unknown"}`);
      }
      statusQuery.refetch();
    },
    onError: (err) => {
      toast.error(err.message || "알림 전송 중 오류가 발생했습니다.");
    },
  });

  const last = statusQuery.data?.last;
  const remainingManual = statusQuery.data?.remainingManual ?? 0;
  const isPending = pingMutation.isPending || statusQuery.isFetching;
  const isButtonDisabled = pingMutation.isPending || remainingManual <= 0;

  return (
    <section className="bg-card border border-border rounded-xl p-5 md:p-6 mb-6 shadow-sm">
      <div className="flex items-center gap-2 mb-2 border-b border-border pb-3">
        <Globe className="w-5 h-5 text-primary" />
        <h3 className="text-lg font-bold text-foreground">검색엔진 변경 알림(IndexNow)</h3>
      </div>

      <p className="text-sm text-muted-foreground mb-4">
        제품·카테고리가 바뀐 주소를 네이버·빙 등에 알립니다. AI 답변은 검색엔진이 다시 가져간 뒤에 바뀝니다(즉시 아님).
      </p>

      <div className="bg-muted/50 border border-border rounded-lg p-4 mb-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-0.5">마지막 알림 시각(KST)</span>
          <span className="font-medium text-foreground">{formatKstTime(last?.at)}</span>
        </div>
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-0.5">결과</span>
          <span className="font-medium text-foreground">{formatResult(last?.status, last?.skipped, last?.ok)}</span>
        </div>
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-0.5">보낸 주소 수</span>
          <span className="font-medium text-foreground">{last?.sent !== undefined ? `${last.sent}개` : "-"}</span>
        </div>
        <div>
          <span className="text-xs font-semibold text-muted-foreground block mb-0.5">오늘 남은 수동 횟수</span>
          <span className="font-semibold text-primary">{remainingManual} / 3회</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => pingMutation.mutate()}
          disabled={isButtonDisabled}
          className="px-4 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
        >
          {pingMutation.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          지금 알리기
        </button>
        <button
          type="button"
          onClick={() => statusQuery.refetch()}
          disabled={isPending}
          className="px-3 py-2 text-sm rounded-lg border border-border bg-background hover:bg-muted text-foreground disabled:opacity-50 flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${statusQuery.isFetching ? "animate-spin" : ""}`} />
          새로고침
        </button>
      </div>
    </section>
  );
}
