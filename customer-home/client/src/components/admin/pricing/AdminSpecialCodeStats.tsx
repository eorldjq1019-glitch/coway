import React, { useState, useMemo } from "react";
import { BarChart3, Download, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ymdKst } from "@shared/kst";

export function AdminSpecialCodeStats() {
  const [period, setPeriod] = useState<"7d" | "30d" | "all">("30d");

  const dateRange = useMemo(() => {
    if (period === "all") return { from: undefined, to: undefined };
    const now = new Date();
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const days = period === "7d" ? 7 : 30;
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days, 0, 0, 0, 0);
    return { from: startOfDay.toISOString(), to: endOfDay.toISOString() };
  }, [period]);

  const { data: stats, isLoading, refetch } = trpc.pricingRules.specialCodeStats.useQuery(dateRange);

  const handleExportCsv = () => {
    if (!stats || stats.length === 0) {
      toast.error("다운로드할 통계 데이터가 없습니다.");
      return;
    }
    const headers = ["특판코드", "라벨", "유입수", "상담신청수", "계약수", "상담전환율(%)", "계약전환율(%)"];
    const rows = stats.map((s) => [
      s.code,
      `"${s.label.replace(/"/g, '""')}"`,
      s.inflowCount,
      s.consultationCount,
      s.contractCount,
      `${s.consultationRate}%`,
      `${s.contractRate}%`,
    ]);
    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coway_special_code_stats_${ymdKst()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("특판 성과 CSV를 다운로드했습니다.");
  };

  return (
    <div className="space-y-4">
      {/* 필터 및 다운로드 바 */}
      <div className="flex flex-wrap gap-2 items-center justify-between border-b pb-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
            <Calendar size={13} /> 집계 기간:
          </span>
          <div className="flex flex-wrap gap-1">
            {(["7d", "30d", "all"] as const).map((p) => (
              <Button
                key={p}
                size="sm"
                variant={period === p ? "default" : "outline"}
                onClick={() => setPeriod(p)}
                className="h-7 text-xs px-2.5"
              >
                {p === "7d" ? "최근 7일" : p === "30d" ? "최근 30일" : "전체 기간"}
              </Button>
            ))}
          </div>
        </div>

        <Button size="sm" variant="outline" onClick={handleExportCsv} className="h-7 text-xs gap-1">
          <Download size={13} /> CSV 다운로드
        </Button>
      </div>

      {/* 데이터 테이블 */}
      <div className="border rounded-lg overflow-x-auto bg-card">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="bg-muted/40 text-muted-foreground uppercase font-medium">
            <tr>
              <th className="p-2.5">특판 코드</th>
              <th className="p-2.5">프로모션 라벨</th>
              <th className="p-2.5 text-right">방문 유입</th>
              <th className="p-2.5 text-right">상담 신청</th>
              <th className="p-2.5 text-right">계약 완료</th>
              <th className="p-2.5 text-right">상담 전환율</th>
              <th className="p-2.5 text-right">계약 전환율</th>
            </tr>
          </thead>
          <tbody className="divide-y font-mono">
            {isLoading && (
              <tr>
                <td colSpan={7} className="p-4 text-center text-muted-foreground font-sans">
                  통계 집계 중...
                </td>
              </tr>
            )}
            {!isLoading && stats?.length === 0 && (
              <tr>
                <td colSpan={7} className="p-4 text-center text-muted-foreground font-sans">
                  조회된 특판 코드 성과 데이터가 없습니다.
                </td>
              </tr>
            )}
            {stats?.map((row) => (
              <tr key={row.code} className="hover:bg-muted/10">
                <td className="p-2.5 font-bold font-mono" style={{ color: "var(--admin-accent-text)" }} data-user-content="true">{row.code}</td>
                <td className="p-2.5 font-sans font-medium text-foreground">{row.label}</td>
                <td className="p-2.5 text-right text-muted-foreground">{row.inflowCount.toLocaleString()}건</td>
                <td className="p-2.5 text-right font-medium text-foreground">{row.consultationCount.toLocaleString()}건</td>
                <td className="p-2.5 text-right font-bold" style={{ color: "var(--admin-accent-text)" }}>{row.contractCount.toLocaleString()}건</td>
                <td className="p-2.5 text-right font-semibold" style={{ color: "var(--admin-accent-text)" }}>{row.consultationRate}%</td>
                <td className="p-2.5 text-right font-semibold" style={{ color: "var(--admin-accent-text)" }}>{row.contractRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
export default AdminSpecialCodeStats;
