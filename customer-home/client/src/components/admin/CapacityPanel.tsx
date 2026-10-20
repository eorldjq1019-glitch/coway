import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Server, RefreshCw, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { fmtKst, maskPhone, METRIC_NAMES, formatUsage, getUnknownReason } from "@/lib/capacityPanelTexts";

export const CapacityPanel: React.FC = () => {
  const statusQuery = trpc.capacity.status.useQuery();
  const saveMutation = trpc.capacity.saveLimits.useMutation();
  const data = statusQuery.data;
  const limits = data?.limits;
  const metrics = data?.metrics ?? [];
  const savingMode = (data as any)?.savingMode;

  const [isOpen, setIsOpen] = useState(false);
  const [prevLimits, setPrevLimits] = useState(limits);
  const [warnPercent, setWarnPercent] = useState(limits?.warnPercent ?? 75);
  const [criticalPercent, setCriticalPercent] = useState(limits?.criticalPercent ?? 90);
  const [dbLimitGb, setDbLimitGb] = useState(((limits?.supabaseDbSizeBytes ?? 8 * 1024 ** 3) / 1024 ** 3).toString());
  const [visitorsLimit, setVisitorsLimit] = useState((limits?.monthlyVisitorsLimit ?? 300000).toString());
  const [readsLimit, setReadsLimit] = useState((limits?.firestoreDailyReadsLimit ?? 300000).toString());
  const [phone, setPhone] = useState(limits?.capacityAlertPhone ? maskPhone(limits.capacityAlertPhone) : "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (limits && limits !== prevLimits) {
    setPrevLimits(limits);
    setWarnPercent(limits.warnPercent ?? 75);
    setCriticalPercent(limits.criticalPercent ?? 90);
    setDbLimitGb(((limits.supabaseDbSizeBytes ?? 8 * 1024 ** 3) / 1024 ** 3).toString());
    setVisitorsLimit((limits.monthlyVisitorsLimit ?? 300000).toString());
    setReadsLimit((limits.firestoreDailyReadsLimit ?? 300000).toString());
    setPhone(limits.capacityAlertPhone ? maskPhone(limits.capacityAlertPhone) : "");
  }

  const warnCount = metrics.filter((m) => m.status === "warn" || m.status === "critical").length;
  const warnLimit = limits?.warnPercent ?? 75;
  const critLimit = limits?.criticalPercent ?? 90;
  const todayReads = savingMode?.todayReads ?? 0;
  const currentLimit = savingMode?.limit ?? limits?.firestoreDailyReadsLimit ?? 300000;
  const isSavingOn = Boolean(savingMode?.on);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (warnPercent >= criticalPercent) {
      setErrorMsg("주의 기준은 위험 기준보다 작아야 합니다.");
      return;
    }
    setErrorMsg(null);
    let pVal: string | null | undefined = undefined;
    if (!phone.trim()) pVal = null;
    else if (phone.includes("*")) pVal = limits?.capacityAlertPhone ?? null;
    else pVal = phone.replace(/-/g, "");

    const payload: any = {
      warnPercent,
      criticalPercent,
      supabaseDbSizeBytes: Math.round(parseFloat(dbLimitGb) * 1024 ** 3),
      monthlyVisitorsLimit: parseInt(visitorsLimit, 10),
      firestoreDailyReadsLimit: parseInt(readsLimit, 10) || 300000,
      capacityAlertPhone: pVal,
    };

    try {
      await saveMutation.mutateAsync(payload);
      toast.success("한도 설정이 저장되었습니다.");
      statusQuery.refetch();
    } catch (err: any) {
      toast.error(err?.message || "한도 저장 실패");
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] p-5">
      <div className="flex items-center justify-between border-b border-[var(--admin-card-border)] pb-3">
        <div className="flex items-center gap-2">
          <Server className="h-5 w-5 text-[var(--admin-accent-text)]" />
          <h3 className="text-sm font-bold text-[var(--admin-text-main)]">사용량 현황</h3>
          <span className="text-xs text-[var(--admin-text-muted)]">({fmtKst(data?.measuredAt)})</span>
        </div>
        <button
          type="button" onClick={() => statusQuery.refetch()} disabled={statusQuery.isFetching}
          className="flex items-center gap-1 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
        >
          <RefreshCw className={`h-3 w-3 ${statusQuery.isFetching ? "animate-spin" : ""}`} />
          <span>새로고침</span>
        </button>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card-inner)] p-3 text-xs font-semibold">
        <span className="text-[var(--admin-text-main)]">
          오늘 Firestore 읽기 {todayReads.toLocaleString()} / 기준 {currentLimit.toLocaleString()}
        </span>
        <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${isSavingOn ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]" : "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]"}`}>
          {isSavingOn ? "절약 모드 켜짐" : "절약 모드 꺼짐"}
        </span>
      </div>

      {warnCount > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)] p-3 text-xs text-[var(--admin-warning-text)]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>용량 {warnCount}개 항목이 {warnLimit}% 를 넘었습니다 — 요금제·한도를 확인하세요</span>
        </div>
      )}

      <div className="space-y-3">
        {metrics.map((m) => {
          const isCrit = m.status === "critical", isWarn = m.status === "warn", isUnk = m.status === "unknown";
          const statusText = isCrit ? `위험 ${critLimit}%↑` : isWarn ? `주의 ${warnLimit}%↑` : isUnk ? "확인 불가" : "정상";
          const statusCls = isCrit ? "bg-[var(--admin-danger-soft)] text-[var(--admin-danger-text)]" : isWarn ? "bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)]" : isUnk ? "bg-[var(--admin-card-inner)] text-[var(--admin-text-muted)]" : "bg-[var(--admin-success-soft)] text-[var(--admin-success-text)]";
          const barColor = isCrit ? "bg-[var(--admin-danger)]" : isWarn ? "bg-[var(--admin-warning)]" : isUnk ? "bg-[var(--admin-card-border)]" : "bg-[var(--admin-accent)]";

          return (
            <div key={m.key} className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-card-inner)] p-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-[var(--admin-text-main)]">{METRIC_NAMES[m.key] ?? m.key}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--admin-text-muted)]">{formatUsage(m)} ({m.percent}%)</span>
                  <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${statusCls}`}>{statusText}</span>
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--admin-card-border)]">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, Math.max(0, m.percent))}%` }} />
              </div>
              {isUnk && <p className="mt-1.5 text-[11px] text-[var(--admin-text-muted)]">{getUnknownReason(m)}</p>}
            </div>
          );
        })}
      </div>

      <div className="border-t border-[var(--admin-card-border)] pt-3">
        <button
          type="button" onClick={() => setIsOpen(!isOpen)}
          className="flex w-full items-center justify-between text-xs font-medium text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
        >
          <span>한도 설정</span>
          {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {isOpen && (
          <form onSubmit={handleSave} className="mt-3 space-y-3 rounded-lg border border-[var(--admin-card-border)] p-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-medium text-[var(--admin-text-muted)]">주의 기준 (%)</label>
                <input type="number" min="1" max="100" value={warnPercent} onChange={(e) => setWarnPercent(parseInt(e.target.value, 10) || 0)} className="mt-1 w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)]" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[var(--admin-text-muted)]">위험 기준 (%)</label>
                <input type="number" min="1" max="100" value={criticalPercent} onChange={(e) => setCriticalPercent(parseInt(e.target.value, 10) || 0)} className="mt-1 w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)]" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[var(--admin-text-muted)]">DB 한도 (GB)</label>
                <input type="number" step="0.1" value={dbLimitGb} onChange={(e) => setDbLimitGb(e.target.value)} className="mt-1 w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)]" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[var(--admin-text-muted)]">월 방문자 한도</label>
                <input type="number" value={visitorsLimit} onChange={(e) => setVisitorsLimit(e.target.value)} className="mt-1 w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)]" />
              </div>
              <div>
                <label className="text-[11px] font-medium text-[var(--admin-text-muted)]">Firestore 일일 읽기 기준</label>
                <input type="number" min="10000" max="10000000" value={readsLimit} onChange={(e) => setReadsLimit(e.target.value)} className="mt-1 w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)]" />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-medium text-[var(--admin-text-muted)]">알림 받을 휴대폰 {limits?.capacityAlertPhone && `(저장된 값: ${maskPhone(limits.capacityAlertPhone)})`}</label>
              <input type="text" placeholder="비어 있어도 됨" value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-2.5 py-1 text-xs text-[var(--admin-text-main)]" />
            </div>
            {errorMsg && <p className="text-xs text-[var(--admin-danger-text)]">{errorMsg}</p>}
            <button type="submit" disabled={saveMutation.isPending || warnPercent >= criticalPercent} className="rounded-lg bg-[var(--admin-accent)] px-3 py-1.5 text-xs font-bold text-[var(--admin-on-accent)] hover:opacity-90 disabled:opacity-40">
              {saveMutation.isPending ? "저장 중..." : "저장"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
