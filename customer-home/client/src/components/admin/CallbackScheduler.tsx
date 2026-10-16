import React, { useState, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { CALLBACK_TEXT, isFutureCallback, toCallbackIso } from "./callbackInput";

interface CallbackSchedulerProps {
  consultationId: string;
  onDone?: () => void;
}

export function CallbackScheduler({ consultationId, onDone }: CallbackSchedulerProps) {
  const utils = trpc.useUtils();
  const [when, setWhen] = useState("");
  const [memo, setMemo] = useState("");
  const requestKeyRef = useRef<{ key: string; uuid: string } | null>(null);

  const schedule = trpc.leadTimeline.scheduleCallback.useMutation({
    onSuccess: () => {
      toast.success(CALLBACK_TEXT.done);
      utils.adminOps.consultationRequests.invalidate();
      setWhen("");
      setMemo("");
      requestKeyRef.current = null;
      onDone?.();
    },
    onError: (e: { message: string }) => toast.error(e.message),
  });

  const submit = () => {
    const callbackAt = toCallbackIso(when);
    if (!callbackAt) return;
    if (!isFutureCallback(callbackAt, Date.now())) {
      toast.error(CALLBACK_TEXT.past);
      return;
    }
    const note = memo.trim() || undefined;
    const currentKey = `${consultationId}:${callbackAt}:${note || ""}`;
    if (!requestKeyRef.current || requestKeyRef.current.key !== currentKey) {
      requestKeyRef.current = { key: currentKey, uuid: crypto.randomUUID() };
    }
    schedule.mutate({
      consultationId,
      callbackAt,
      note,
      requestId: requestKeyRef.current.uuid,
    });
  };

  return (
    <div style={{ display: "flex", gap: "6px", marginBottom: "8px", flexWrap: "wrap", alignItems: "center" }}>
      <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-text-main)" }}>
        {CALLBACK_TEXT.label}
      </span>
      <Input
        type="datetime-local"
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        style={{ width: "190px", fontSize: "12px" }}
      />
      <Input
        value={memo}
        onChange={(e) => setMemo(e.target.value)}
        placeholder={CALLBACK_TEXT.notePlaceholder}
        style={{ flex: 1, minWidth: "120px", fontSize: "12px" }}
      />
      <Button type="button" size="sm" onClick={submit} disabled={!when || schedule.isPending}>
        {CALLBACK_TEXT.button}
      </Button>
    </div>
  );
}
