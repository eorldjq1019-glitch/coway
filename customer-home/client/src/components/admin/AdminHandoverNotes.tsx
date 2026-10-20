import { useState, useMemo } from "react";
import { toast } from "sonner";
import { MessageSquare, Send, CheckCircle, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { fmtKst } from "@/lib/adminDate";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";
import { unitDisplayName } from "@shared/branchTypes";
import "./AdminHandoverNotes.css";

interface Props {
  branchId?: string;
}

export function AdminHandoverNotes({ branchId: branchIdProp }: Props) {
  const [noteText, setNoteText] = useState("");
  const [priority, setPriority] = useState<"urgent" | "important" | "normal">("normal");
  const [onlyUnacked, setOnlyUnacked] = useState(false);
  const [pickedBranch, setPickedBranch] = useState("");

  const meQuery = trpc.admin.me.useQuery(undefined, { enabled: !branchIdProp });
  const me = meQuery.data as { role?: string; branchId?: string } | undefined;
  const isMaster = !branchIdProp && (me?.role === "president" || me?.role === "super_admin");
  const unitsQuery = trpc.adminOps.organizationUnits.useQuery(undefined, { enabled: isMaster });
  const branches = (unitsQuery.data ?? []).filter((u) => u.active === 1 || (u.active as unknown) === true);
  const branchId = branchIdProp || pickedBranch || me?.branchId || (isMaster ? branches[0]?.id : undefined);

  const utils = trpc.useUtils();
  const notesQuery = trpc.adminOps.operationNotes.useQuery(
    { entityType: "branch", entityId: branchId ?? "" },
    {
      retry: false,
      refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.HANDOVER_NOTES),
      refetchIntervalInBackground: false,
      enabled: Boolean(branchId),
    }
  );

  const addNote = trpc.adminOps.addOperationNote.useMutation({
    onSuccess: () => {
      setNoteText("");
      utils.adminOps.operationNotes.invalidate();
      toast.success("지점 인계 메모가 등록되었습니다.");
    },
    onError: (err) => toast.error(err.message || "메모 등록 실패."),
  });

  const ackNote = trpc.adminOps.acknowledgeOperationNote.useMutation({
    onSuccess: () => {
      utils.adminOps.operationNotes.invalidate();
      toast.success("인계 사항을 확인 완료(Acknowledge) 처리했습니다.");
    },
    onError: (err) => toast.error(err.message || "확인 처리 실패."),
  });

  const notes = notesQuery.data ?? [];
  const filteredNotes = useMemo(() => {
    if (!onlyUnacked) return notes;
    return notes.filter((n) => !n.acknowledgedBy);
  }, [notes, onlyUnacked]);

  return (
    <section className="admin-handover-card">
      <div className="admin-handover-head">
        <div>
          <strong style={{ fontSize: "14px", color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "6px" }}>
            <MessageSquare size={16} color="var(--admin-accent-text)" /> 지점 교대 인계·비상 공지
          </strong>
          <small style={{ color: "var(--admin-text-muted)" }}>근무자 간 고객 특이사항 및 긴급 공지를 공유하고 확인을 기록합니다.</small>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {isMaster && branches.length > 0 && (
            <select value={branchId ?? ""} onChange={(e) => setPickedBranch(e.target.value)} style={{ fontSize: "11px", color: "var(--admin-text-main)", background: "var(--admin-bg-card)", border: "1px solid var(--admin-border)" }}>
              {branches.map((b) => <option key={b.id} value={b.id}>{unitDisplayName(b)}</option>)}
            </select>
          )}
          <label style={{ fontSize: "11px", display: "flex", alignItems: "center", gap: "4px", color: "var(--admin-accent-text)", fontWeight: 600, cursor: "pointer" }}>
            <input type="checkbox" checked={onlyUnacked} onChange={(e) => setOnlyUnacked(e.target.checked)} />
            확인 대기 건만 보기
          </label>
          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
            <label style={{ fontSize: "11px", display: "flex", alignItems: "center", gap: "3px", cursor: "pointer", color: priority === "urgent" ? "var(--admin-danger)" : "var(--admin-text-muted)", fontWeight: priority === "urgent" ? 700 : 500 }}>
              <input type="radio" name="priority" checked={priority === "urgent"} onChange={() => setPriority("urgent")} />
              긴급 공지
            </label>
            <label style={{ fontSize: "11px", display: "flex", alignItems: "center", gap: "3px", cursor: "pointer", color: priority === "important" ? "var(--admin-warning)" : "var(--admin-text-muted)", fontWeight: priority === "important" ? 700 : 500 }}>
              <input type="radio" name="priority" checked={priority === "important"} onChange={() => setPriority("important")} />
              중요
            </label>
            <label style={{ fontSize: "11px", display: "flex", alignItems: "center", gap: "3px", cursor: "pointer", color: priority === "normal" ? "var(--admin-text-main)" : "var(--admin-text-muted)", fontWeight: priority === "normal" ? 700 : 500 }}>
              <input type="radio" name="priority" checked={priority === "normal"} onChange={() => setPriority("normal")} />
              일반
            </label>
          </div>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (noteText.trim() && branchId) {
            addNote.mutate({
              entityType: "branch",
              entityId: branchId,
              body: `[${priority.toUpperCase()}] ${noteText.trim()}`,
            });
          }
        }}
        className="admin-handover-input-group"
      >
        <Input
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="다음 교대자에게 전달할 고객 특이사항 또는 지점 공지사항을 입력하세요..."
          disabled={!branchId || addNote.isPending}
        />
        <Button type="submit" size="sm" disabled={!noteText.trim() || !branchId || addNote.isPending}>
          <Send size={13} className="mr-1" /> 메모 등록
        </Button>
      </form>

      <div className="admin-handover-list">
        {filteredNotes.map((item) => {
          const isUrgent = item.body.startsWith("[URGENT]");
          const isImportant = item.body.startsWith("[IMPORTANT]");
          const cls = isUrgent ? "priority-urgent" : isImportant ? "priority-important" : "";
          const badgeLabel = isUrgent ? "긴급" : isImportant ? "중요" : "일반";
          const badgeStyle = isUrgent
            ? { background: "var(--admin-danger-soft)", color: "var(--admin-danger-text)", border: "1px solid var(--admin-danger-border)" }
            : isImportant
            ? { background: "var(--admin-warning-soft)", color: "var(--admin-warning-text)", border: "1px solid var(--admin-warning-border)" }
            : { background: "var(--admin-card)", color: "var(--admin-text-muted)", border: "1px solid var(--admin-card-border)" };

          return (
            <div key={item.id} className={`admin-handover-item ${cls}`}>
              <div>
                <div className="admin-handover-meta">
                  <span
                    data-testid="priority-badge"
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      padding: "1px 6px",
                      borderRadius: "4px",
                      marginRight: "6px",
                      display: "inline-block",
                      ...badgeStyle,
                    }}
                  >
                    {badgeLabel}
                  </span>
                  <strong>{item.authorId}</strong> · <Clock size={11} /> {fmtKst(item.createdAt)}
                  {item.acknowledgedBy && (
                    <span className="admin-ack-badge">✓ 확인 완료: {item.acknowledgedBy}</span>
                  )}
                </div>
                <div className="admin-handover-body">{item.body.replace(/^\[(URGENT|IMPORTANT|NORMAL)\]\s*/, "")}</div>
              </div>

              {!item.acknowledgedBy && (
                <Button size="sm" variant="outline" onClick={() => ackNote.mutate({ noteId: item.id })} disabled={ackNote.isPending} style={{ height: "26px", fontSize: "11px", borderColor: "var(--admin-success)", color: "var(--admin-success-text)" }}>
                  <CheckCircle size={12} className="mr-1" /> 확인
                </Button>
              )}
            </div>
          );
        })}
        {!filteredNotes.length && (
          <div style={{ textAlign: "center", padding: "20px", color: "var(--admin-text-muted)", fontSize: "12px" }}>
            {onlyUnacked ? "확인 대기 중인 인계 사항이 없습니다." : "등록된 인계 사항이 없습니다."}
          </div>
        )}
      </div>
    </section>
  );
}
