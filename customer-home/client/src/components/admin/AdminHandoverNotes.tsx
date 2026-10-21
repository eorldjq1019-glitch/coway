import { useState, useMemo, useEffect } from "react";
import { toast } from "sonner";
import { MessageSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { usePollInterval, ADMIN_POLL_INTERVALS } from "@/lib/adminPolling";
import { unitDisplayName } from "@shared/branchTypes";
import { ymdKst } from "@shared/kst";
import { HandoverNoteItem, type HandoverPriority, type HandoverNoteData } from "./handover/HandoverNoteItem";
import { HANDOVER_TEXTS, shiftDay } from "./handover/handoverTexts";
import "./AdminHandoverNotes.css";

interface Props {
  branchId?: string;
}

export function AdminHandoverNotes({ branchId: branchIdProp }: Props) {
  const todayKst = ymdKst();
  const [selectedDate, setSelectedDate] = useState(() => todayKst);
  const [noteText, setNoteText] = useState("");
  const [priority, setPriority] = useState<HandoverPriority>("normal");
  const [onlyUnacked, setOnlyUnacked] = useState(false);
  const [pickedBranch, setPickedBranch] = useState("");
  const [extraItems, setExtraItems] = useState<HandoverNoteData[]>([]);
  const [nextCursorState, setNextCursorState] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const meQuery = trpc.admin.me.useQuery(undefined, { enabled: !branchIdProp });
  const me = meQuery.data as { openId?: string; role?: string; branchId?: string } | undefined;
  const isMaster = !branchIdProp && (me?.role === "president" || me?.role === "super_admin");
  const unitsQuery = trpc.adminOps.organizationUnits.useQuery(undefined, { enabled: isMaster });
  const branches = (unitsQuery.data ?? []).filter((u: any) => u.active === 1 || u.active === true);
  const branchId = branchIdProp || pickedBranch || me?.branchId || (isMaster ? branches[0]?.id : undefined);

  const utils = trpc.useUtils();
  const notesQuery = trpc.adminOps.operationNotes.useQuery(
    { entityType: "branch", entityId: branchId ?? "", dateKst: selectedDate, pageSize: 10 },
    { retry: false, refetchInterval: usePollInterval(ADMIN_POLL_INTERVALS.HANDOVER_NOTES), refetchIntervalInBackground: false, enabled: Boolean(branchId) }
  );

  useEffect(() => { setExtraItems([]); setNextCursorState(null); }, [selectedDate, branchId]);
  useEffect(() => {
    const d = notesQuery.data as any;
    if (d && !Array.isArray(d) && extraItems.length === 0) setNextCursorState(d.nextCursor ?? null);
  }, [notesQuery.data, extraItems.length]);

  const addNote = trpc.adminOps.addOperationNote.useMutation({
    onSuccess: () => { setNoteText(""); utils.adminOps.operationNotes.invalidate(); toast.success(HANDOVER_TEXTS.toastAdded); },
    onError: (err) => toast.error(err.message || HANDOVER_TEXTS.toastAddFailed),
  });
  const ackNote = trpc.adminOps.acknowledgeOperationNote.useMutation({
    onSuccess: () => { utils.adminOps.operationNotes.invalidate(); toast.success(HANDOVER_TEXTS.toastAcked); },
    onError: (err) => toast.error(err.message || HANDOVER_TEXTS.toastAckFailed),
  });
  const updateNote = trpc.adminOps.updateOperationNote.useMutation({
    onSuccess: () => { utils.adminOps.operationNotes.invalidate(); toast.success(HANDOVER_TEXTS.toastUpdated); },
    onError: (err) => toast.error(err.message || HANDOVER_TEXTS.toastUpdateFailed),
  });
  const deleteNote = trpc.adminOps.deleteOperationNote.useMutation({
    onSuccess: () => { utils.adminOps.operationNotes.invalidate(); toast.success(HANDOVER_TEXTS.toastDeleted); },
    onError: (err) => toast.error(err.message || HANDOVER_TEXTS.toastDeleteFailed),
  });

  const handleLoadMore = async () => {
    if (!nextCursorState || loadingMore || !branchId) return;
    setLoadingMore(true);
    try {
      const fetcher = (utils.adminOps.operationNotes as any)?.fetch ?? (utils as any).client?.adminOps?.operationNotes?.query;
      const res = await fetcher({ entityType: "branch", entityId: branchId, dateKst: selectedDate, pageSize: 10, cursor: nextCursorState });
      if (res?.items) { setExtraItems((prev) => [...prev, ...res.items]); setNextCursorState(res.nextCursor ?? null); }
    } catch { toast.error("추가 메모 조회 실패"); } finally { setLoadingMore(false); }
  };

  const rawData = notesQuery.data as any;
  const initialItems: HandoverNoteData[] = Array.isArray(rawData) ? rawData : (rawData?.items ?? []);
  const allNotes = useMemo(() => [...initialItems, ...extraItems], [initialItems, extraItems]);
  const filteredNotes = useMemo(() => (onlyUnacked ? allNotes.filter((n) => !n.acknowledgedBy) : allNotes), [allNotes, onlyUnacked]);
  const isPast = selectedDate < todayKst;

  return (
    <section className="admin-handover-card">
      <div className="admin-handover-head">
        <div>
          <strong style={{ fontSize: "14px", color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "6px" }}>
            <MessageSquare size={16} color="var(--admin-accent-text)" /> {HANDOVER_TEXTS.title}
          </strong>
          <small style={{ color: "var(--admin-text-muted)" }}>{HANDOVER_TEXTS.subtitle}</small>
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          {isMaster && branches.length > 0 && (
            <select value={branchId ?? ""} onChange={(e) => setPickedBranch(e.target.value)} style={{ fontSize: "11px", color: "var(--admin-text-main)", background: "var(--admin-bg-card)", border: "1px solid var(--admin-border)" }}>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{unitDisplayName(b)}</option>)}
            </select>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <Button size="sm" variant="outline" onClick={() => setSelectedDate((d) => shiftDay(d, -1))} style={{ height: "24px", fontSize: "11px", padding: "0 6px" }}>{HANDOVER_TEXTS.prevDay}</Button>
            <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} style={{ fontSize: "11px", height: "24px", padding: "0 4px", border: "1px solid var(--admin-card-border)", borderRadius: "4px", background: "var(--admin-card)", color: "var(--admin-text-main)" }} />
            <Button size="sm" variant="outline" onClick={() => setSelectedDate(todayKst)} style={{ height: "24px", fontSize: "11px", padding: "0 6px" }}>{HANDOVER_TEXTS.today}</Button>
            <Button size="sm" variant="outline" onClick={() => setSelectedDate((d) => shiftDay(d, 1))} style={{ height: "24px", fontSize: "11px", padding: "0 6px" }}>{HANDOVER_TEXTS.nextDay}</Button>
          </div>
          <label style={{ fontSize: "11px", display: "flex", alignItems: "center", gap: "4px", color: "var(--admin-accent-text)", fontWeight: 600, cursor: "pointer" }}>
            <input type="checkbox" checked={onlyUnacked} onChange={(e) => setOnlyUnacked(e.target.checked)} />
            {HANDOVER_TEXTS.unackedOnly}
          </label>
        </div>
      </div>

      {isPast ? (
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
          <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>{HANDOVER_TEXTS.pastDateNotice}</span>
          <Button size="sm" variant="outline" onClick={() => setSelectedDate(todayKst)} style={{ height: "26px", fontSize: "11px" }}>{HANDOVER_TEXTS.backToToday}</Button>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (noteText.trim() && branchId) addNote.mutate({ entityType: "branch", entityId: branchId, body: noteText.trim(), priority }); }} className="admin-handover-input-group">
          <Input style={{ flex: "1 1 200px", minWidth: 0 }} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder={HANDOVER_TEXTS.inputPlaceholder} disabled={!branchId || addNote.isPending} />
          <div className="admin-handover-radios" style={{ display: "flex", gap: "8px", alignItems: "center", flexShrink: 0, whiteSpace: "nowrap" }}>
            <label className="admin-handover-radio-label" style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "3px", cursor: "pointer", whiteSpace: "nowrap", color: priority === "urgent" ? "var(--admin-danger)" : "var(--admin-text-muted)" }}>
              <input type="radio" name="p-new" checked={priority === "urgent"} onChange={() => setPriority("urgent")} />
              <span>{HANDOVER_TEXTS.priorityUrgent}</span>
            </label>
            <label className="admin-handover-radio-label" style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "3px", cursor: "pointer", whiteSpace: "nowrap", color: priority === "important" ? "var(--admin-warning)" : "var(--admin-text-muted)" }}>
              <input type="radio" name="p-new" checked={priority === "important"} onChange={() => setPriority("important")} />
              <span>{HANDOVER_TEXTS.priorityImportant}</span>
            </label>
            <label className="admin-handover-radio-label" style={{ fontSize: "11px", display: "inline-flex", alignItems: "center", gap: "3px", cursor: "pointer", whiteSpace: "nowrap", color: priority === "normal" ? "var(--admin-text-main)" : "var(--admin-text-muted)" }}>
              <input type="radio" name="p-new" checked={priority === "normal"} onChange={() => setPriority("normal")} />
              <span>{HANDOVER_TEXTS.priorityNormal}</span>
            </label>
          </div>
          <Button type="submit" size="sm" disabled={!noteText.trim() || !branchId || addNote.isPending} style={{ flexShrink: 0 }}>
            <Send size={13} className="mr-1" /> {HANDOVER_TEXTS.submitBtn}
          </Button>
        </form>
      )}

      <div className="admin-handover-list">
        {filteredNotes.map((item) => (
          <HandoverNoteItem
            key={item.id}
            item={item}
            currentUser={me}
            onAcknowledge={(id) => ackNote.mutate({ noteId: id })}
            onUpdate={(id, body, p) => updateNote.mutate({ noteId: id, body, priority: p })}
            onDelete={(id) => deleteNote.mutate({ noteId: id })}
            isAckPending={ackNote.isPending}
          />
        ))}
        {!filteredNotes.length && (
          <div style={{ textAlign: "center", padding: "20px", color: "var(--admin-text-muted)", fontSize: "12px" }}>
            {onlyUnacked ? HANDOVER_TEXTS.emptyUnacked : HANDOVER_TEXTS.emptyList}
          </div>
        )}
        {nextCursorState && (
          <div style={{ textAlign: "center", padding: "8px" }}>
            <Button size="sm" variant="outline" onClick={handleLoadMore} disabled={loadingMore} style={{ fontSize: "11px" }}>
              {HANDOVER_TEXTS.loadMore}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
