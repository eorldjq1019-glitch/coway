import React, { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { handleAppointmentSubmit } from "./appointmentSubmit"; // uses buildAppointmentInput
import { useRequestKey } from "@/hooks/useRequestKey";
import { ROLE_RANK, normalizeRole } from "@shared/roles";

export interface AppointmentCreateFormProps {
  customer: {
    consultationId?: string;
    name: string;
    phone: string;
    address?: string;
    assigneeId?: string;
    assigneeName?: string;
  };
  viewerRole?: string;
}

export function AppointmentCreateForm({ customer, viewerRole }: AppointmentCreateFormProps) {
  const utils = trpc.useUtils();
  const { keyFor, reset: resetKey } = useRequestKey();
  const meQuery = trpc.admin.me.useQuery();
  const me = meQuery.data;

  const isManagerOrAbove = (ROLE_RANK[normalizeRole(viewerRole)] ?? 0) >= (ROLE_RANK.manager ?? 2);
  const assigneesQuery = trpc.admin.listAssignees.useQuery(undefined, { enabled: isManagerOrAbove });
  const assignees = assigneesQuery.data ?? [];

  const getTodayKst = () => {
    const d = new Date();
    const kst = new Date(d.getTime() + (9 * 60 + d.getTimezoneOffset()) * 60 * 1000);
    return kst.toISOString().slice(0, 10);
  };

  const [date, setDate] = useState(getTodayKst());
  const [startTime, setStartTime] = useState("10:00");
  const [durationMin, setDurationMin] = useState(60);
  const [type, setType] = useState<"installation" | "home_visit">("installation");
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (customer.assigneeId) {
      setSelectedAgentId(customer.assigneeId);
    } else if (me?.openId && !selectedAgentId) {
      setSelectedAgentId(me.openId);
    }
  }, [customer.assigneeId, me?.openId]);

  const effectiveAgentId = selectedAgentId || customer.assigneeId || me?.openId || "";

  const getAgentName = (agentId: string) => {
    if (agentId === me?.openId) return me?.name || "";
    const found = assignees.find((a: any) => a.openId === agentId || a.id === agentId);
    return found?.name || customer.assigneeName || "";
  };

  const createMut = trpc.appointments.create.useMutation({
    onSuccess: () => {
      utils.appointments.list.invalidate();
      toast.success(ADMIN_STATE_TEXT.appointmentCreateSuccess);
      resetKey();
      setNotes("");
    },
    onError: (err) => {
      toast.error(err?.message || ADMIN_STATE_TEXT.appointmentCreateFail);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleAppointmentSubmit({
      form: {
        date,
        startTime,
        durationMin,
        type,
        agentId: effectiveAgentId,
        agentName: getAgentName(effectiveAgentId),
        notes,
      },
      customer: {
        consultationId: customer.consultationId,
        customerName: customer.name,
        phone: customer.phone,
        address: customer.address,
      },
      keyFor,
      mutate: (input) => createMut.mutate(input),
    });
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "12px", background: "var(--admin-bg)", borderRadius: "8px", border: "1px solid var(--admin-card-border)" }}>
      <h4 style={{ fontSize: "13px", fontWeight: 700, margin: 0, color: "var(--admin-text-main)" }}>일정 직접 등록</h4>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
        <div>
          <label style={{ fontSize: "11px", color: "var(--admin-text-muted)", display: "block", marginBottom: "2px" }}>{ADMIN_STATE_TEXT.dateLabel}</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            style={{ width: "100%", height: "30px", padding: "0 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "12px", background: "var(--admin-card)" }}
          />
        </div>
        <div>
          <label style={{ fontSize: "11px", color: "var(--admin-text-muted)", display: "block", marginBottom: "2px" }}>{ADMIN_STATE_TEXT.timeLabel}</label>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            style={{ width: "100%", height: "30px", padding: "0 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "12px", background: "var(--admin-card)" }}
          />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
        <div>
          <label style={{ fontSize: "11px", color: "var(--admin-text-muted)", display: "block", marginBottom: "2px" }}>{ADMIN_STATE_TEXT.durationLabel}</label>
          <select
            value={durationMin}
            onChange={(e) => setDurationMin(Number(e.target.value))}
            style={{ width: "100%", height: "30px", padding: "0 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "12px", background: "var(--admin-card)" }}
          >
            <option value={30}>30분</option>
            <option value={60}>60분 (1시간)</option>
            <option value={90}>90분 (1시간 30분)</option>
            <option value={120}>120분 (2시간)</option>
          </select>
        </div>
        <div>
          <label style={{ fontSize: "11px", color: "var(--admin-text-muted)", display: "block", marginBottom: "2px" }}>{ADMIN_STATE_TEXT.typeLabel}</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as any)}
            style={{ width: "100%", height: "30px", padding: "0 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "12px", background: "var(--admin-card)" }}
          >
            <option value="installation">{ADMIN_STATE_TEXT.typeInstallation}</option>
            <option value="home_visit">{ADMIN_STATE_TEXT.typeHomeVisit}</option>
          </select>
        </div>
      </div>

      <div>
        <label style={{ fontSize: "11px", color: "var(--admin-text-muted)", display: "block", marginBottom: "2px" }}>{ADMIN_STATE_TEXT.agentLabel}</label>
        {isManagerOrAbove ? (
          <select
            value={effectiveAgentId}
            onChange={(e) => setSelectedAgentId(e.target.value)}
            style={{ width: "100%", height: "30px", padding: "0 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "12px", background: "var(--admin-card)" }}
          >
            <option value="">{ADMIN_STATE_TEXT.selectAgent}</option>
            {assignees.map((a: any) => (
              <option key={a.openId || a.id} value={a.openId || a.id}>
                {a.name} ({a.status === "on_duty" ? "출근" : "대기"})
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            readOnly
            value={me?.name ? `${me.name} (본인)` : effectiveAgentId}
            style={{ width: "100%", height: "30px", padding: "0 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "12px", background: "var(--admin-card)", opacity: 0.8 }}
          />
        )}
      </div>

      <div>
        <label style={{ fontSize: "11px", color: "var(--admin-text-muted)", display: "block", marginBottom: "2px" }}>{ADMIN_STATE_TEXT.notesLabel}</label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="메모 입력..."
          style={{ width: "100%", height: "30px", padding: "0 6px", borderRadius: "4px", border: "1px solid #cbd5e1", fontSize: "12px", background: "var(--admin-card)" }}
        />
      </div>

      <Button
        type="submit"
        size="sm"
        disabled={createMut.isPending}
        style={{ backgroundColor: "var(--admin-accent)", color: "var(--admin-on-accent)", fontWeight: 700, marginTop: "4px" }}
      >
        {createMut.isPending ? ADMIN_STATE_TEXT.submitting : ADMIN_STATE_TEXT.submitAppointment}
      </Button>
    </form>
  );
}
