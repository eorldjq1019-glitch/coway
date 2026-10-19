import React, { useState } from "react";
import { BarChart3, Calendar, DollarSign, Cpu, RefreshCw, AlertCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";

export function AdminLlmUsagePanel() {
  const [period, setPeriod] = useState<"all" | "today" | "7d" | "30d">("30d");

  const getDates = () => {
    const now = new Date();
    if (period === "today") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      return { from: start.toISOString(), to: now.toISOString() };
    }
    if (period === "7d") {
      const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { from: start.toISOString(), to: now.toISOString() };
    }
    if (period === "30d") {
      const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { from: start.toISOString(), to: now.toISOString() };
    }
    if (period === "all") {
      return { from: new Date(0).toISOString(), to: now.toISOString() };
    }
    return undefined;
  };

  const usageQuery = trpc.llmOps.getUsageSummary.useQuery(getDates());

  // 응답이 와도 일부 필드가 비면 화면 전체가 죽는다. 값 단위로 기본값을 채운다.
  const raw = usageQuery.data;
  const summary = {
    groups: Array.isArray(raw?.groups) ? raw.groups : [],
    totalCalls: typeof raw?.totalCalls === "number" ? raw.totalCalls : 0,
    totalTokens: typeof raw?.totalTokens === "number" ? raw.totalTokens : 0,
    totalCostUsd: typeof raw?.totalCostUsd === "number" ? raw.totalCostUsd : 0,
  };
  const groups = summary.groups ?? [];

  return (
    <div style={{ background: "var(--admin-card)", padding: "24px", borderRadius: "8px", border: "1px solid #e5e7eb", marginBottom: "24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <div>
          <h3 style={{ fontSize: "16px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "8px" }}>
            <BarChart3 size={18} color="#0369a1" /> LLM API 실시간 사용량 &amp; 예상 비용 계기판
          </h3>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "4px 0 0 0" }}>
            Provider 및 모델별 토큰 사용량과 예상 비용(USD)을 실시간으로 추적합니다.
          </p>
        </div>

        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          <select
            value={period}
            onChange={(e: any) => setPeriod(e.target.value)}
            style={{ padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px", fontSize: "12px" }}
          >
            <option value="all">전체 기간</option>
            <option value="today">오늘</option>
            <option value="7d">최근 7일</option>
            <option value="30d">최근 30일</option>
          </select>
          <button
            onClick={() => usageQuery.refetch()}
            style={{ background: "var(--admin-bg)", border: "1px solid #d1d5db", padding: "6px 10px", borderRadius: "4px", cursor: "pointer" }}
          >
            <RefreshCw size={14} className={usageQuery.isFetching ? "spin" : ""} />
          </button>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginBottom: "16px" }}>
        <div style={{ background: "var(--admin-bg)", border: "1px solid #e2e8f0", padding: "12px 16px", borderRadius: "6px" }}>
          <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", fontWeight: 600 }}>총 API 호출 수</span>
          <div style={{ fontSize: "20px", fontWeight: 700, color: "var(--admin-text-main)" }}>{summary.totalCalls.toLocaleString()}건</div>
        </div>
        <div style={{ background: "var(--admin-bg)", border: "1px solid #e2e8f0", padding: "12px 16px", borderRadius: "6px" }}>
          <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", fontWeight: 600 }}>총 누적 토큰</span>
          <div style={{ fontSize: "20px", fontWeight: 700, color: "var(--admin-text-main)" }}>{summary.totalTokens.toLocaleString()} tokens</div>
        </div>
        <div style={{ background: "var(--admin-bg)", border: "1px solid #bbf7d0", padding: "12px 16px", borderRadius: "6px" }}>
          <span style={{ fontSize: "11px", color: "var(--admin-success-text)", fontWeight: 600 }}>총 예상 비용 (USD)</span>
          <div style={{ fontSize: "20px", fontWeight: 700, color: "var(--admin-success-text)" }}>${summary.totalCostUsd.toFixed(4)}</div>
        </div>
      </div>

      {groups.length === 0 ? (
        <div style={{ padding: "32px", textAlign: "center", background: "var(--admin-bg)", border: "1px dashed #d1d5db", borderRadius: "6px" }}>
          <AlertCircle size={24} color="var(--admin-text-muted)" style={{ margin: "0 auto 8px auto" }} />
          <p style={{ margin: 0, fontSize: "13px", color: "var(--admin-text-muted)", fontWeight: 600 }}>아직 사용 기록이 없습니다</p>
          <span style={{ fontSize: "11px", color: "var(--admin-text-main)" }}>LLM 기능 호출 시 집계 카운터가 자동으로 수집됩니다.</span>
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
            <thead>
              <tr style={{ background: "var(--admin-bg)", borderBottom: "1px solid #e5e7eb", textAlign: "left" }}>
                <th style={{ padding: "8px 12px" }}>Provider</th>
                <th style={{ padding: "8px 12px" }}>모델</th>
                <th style={{ padding: "8px 12px" }}>호출 기능</th>
                <th style={{ padding: "8px 12px" }}>호출 수</th>
                <th style={{ padding: "8px 12px" }}>입력 토큰</th>
                <th style={{ padding: "8px 12px" }}>출력 토큰</th>
                <th style={{ padding: "8px 12px" }}>합계 토큰</th>
                <th style={{ padding: "8px 12px" }}>예상 비용 (USD)</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g, idx) => (
                <tr key={idx} style={{ borderBottom: "1px solid var(--admin-bg)" }}>
                  <td style={{ padding: "8px 12px", fontWeight: 600 }}>{g.provider}</td>
                  <td style={{ padding: "8px 12px", fontFamily: "monospace" }}>{g.model}</td>
                  <td style={{ padding: "8px 12px" }}>{g.callerType}</td>
                  <td style={{ padding: "8px 12px" }}>{g.count}회</td>
                  <td style={{ padding: "8px 12px" }}>{(g.totalInputTokens ?? 0).toLocaleString()}</td>
                  <td style={{ padding: "8px 12px" }}>{(g.totalOutputTokens ?? 0).toLocaleString()}</td>
                  <td style={{ padding: "8px 12px", fontWeight: 600 }}>{(g.totalTokens ?? 0).toLocaleString()}</td>
                  <td style={{ padding: "8px 12px", color: "var(--admin-success-text)", fontWeight: 600 }}>${g.totalCostUsd.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
