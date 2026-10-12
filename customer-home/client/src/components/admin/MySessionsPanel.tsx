import { useEffect } from "react";
import { Laptop, Smartphone, Globe, LogOut, X, Shield, RefreshCw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { fmtKst } from "@/lib/adminDate";

export function MySessionsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const utils = trpc.useUtils();
  const sessionsQuery = trpc.admin.mySessions.useQuery(undefined, { enabled: open, refetchOnWindowFocus: true });
  const revokeMutation = trpc.admin.revokeSession.useMutation({
    onSuccess: () => { toast.success("기기 세션을 정상 종료했습니다."); utils.admin.mySessions.invalidate(); },
    onError: (err) => toast.error(err.message || "세션 종료 실패."),
  });

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;
  const sessions = sessionsQuery.data ?? [];

  const getDeviceIcon = (ua: string) => {
    const l = ua.toLowerCase();
    if (l.includes("mobile") || l.includes("android") || l.includes("iphone")) return <Smartphone size={16} className="text-[var(--admin-accent-text)]" />;
    if (l.includes("mac") || l.includes("windows") || l.includes("linux")) return <Laptop size={16} className="text-[var(--admin-accent-text)]" />;
    return <Globe size={16} className="text-[var(--admin-text-muted)]" />;
  };

  const formatDate = (d: string | Date) => {
    return fmtKst(d, { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }} onClick={onClose}>
      <div style={{ backgroundColor: "var(--admin-card)", borderRadius: "12px", maxWidth: "500px", width: "100%", maxHeight: "85vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
        <header style={{ padding: "14px 18px", borderBottom: "1px solid var(--admin-card-border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Shield size={18} style={{ color: "var(--admin-accent-text)" }} />
            <h2 style={{ fontSize: "15px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>내 세션 및 기기 관리</h2>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <Button variant="ghost" size="sm" onClick={() => sessionsQuery.refetch()} disabled={sessionsQuery.isFetching}>
              <RefreshCw size={13} className={sessionsQuery.isFetching ? "animate-spin" : ""} />
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}><X size={15} /></Button>
          </div>
        </header>

        <div style={{ padding: "14px 18px", overflowY: "auto", flex: 1 }}>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "0 0 14px 0" }}>
            로그인된 기기 세션 목록입니다. 분실했거나 의심스러운 세션은 즉시 종료하세요.
          </p>
          {sessionsQuery.isLoading ? (
            <div style={{ textAlign: "center", padding: "24px 0", color: "var(--admin-text-muted)", fontSize: "13px" }}>세션 정보 조회 중...</div>
          ) : sessions.length === 0 ? (
            <div style={{ textAlign: "center", padding: "24px 0", color: "var(--admin-text-muted)", fontSize: "13px" }}>활성화된 세션이 없습니다.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {sessions.map((s) => (
                <div key={s.id} style={{ border: "1px solid var(--admin-card-border)", borderRadius: "8px", padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", backgroundColor: s.revoked ? "var(--admin-bg)" : "var(--admin-card)", opacity: s.revoked ? 0.6 : 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div style={{ padding: "6px", backgroundColor: "var(--admin-bg)", borderRadius: "6px" }}>{getDeviceIcon(s.ua)}</div>
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--admin-text-main)" }}>{s.ua}</div>
                      <div style={{ fontSize: "11px", color: "var(--admin-text-muted)", marginTop: "2px" }}>
                        최근 활동: {formatDate(s.lastActiveAt)} · 생성: {formatDate(s.createdAt)}{s.ip ? ` · IP: ${s.ip}` : ""}
                      </div>
                    </div>
                  </div>
                  <div>
                    {s.revoked ? (
                      <span style={{ fontSize: "11px", color: "var(--admin-text-muted)", padding: "3px 6px", backgroundColor: "var(--admin-bg)", borderRadius: "4px" }}>종료됨</span>
                    ) : (
                      <Button variant="outline" size="sm" style={{ color: "var(--admin-danger-text)", borderColor: "var(--admin-danger-border)", height: "28px", fontSize: "12px" }} disabled={revokeMutation.isPending} onClick={() => revokeMutation.mutate({ sid: s.id })}>
                        <LogOut size={12} className="mr-1" /> 종료
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <footer style={{ padding: "10px 18px", borderTop: "1px solid var(--admin-card-border)", backgroundColor: "var(--admin-bg)", display: "flex", justifyContent: "flex-end" }}>
          <Button variant="outline" size="sm" onClick={onClose}>닫기</Button>
        </footer>
      </div>
    </div>
  );
}
