import React, { useState } from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { P3_TEXT } from "@/lib/p3Text";

export interface UnmaskReasonPickerProps {
  open: boolean;
  onPick: (reason: string) => void;
  onCancel: () => void;
  pending?: boolean;
}

const btn = "px-3 py-2 text-sm rounded border border-[var(--admin-card-border)] text-[var(--admin-text-main)] disabled:opacity-50";

export function UnmaskReasonPicker({ open, onPick, onCancel, pending = false }: UnmaskReasonPickerProps) {
  const [other, setOther] = useState(false);
  const [text, setText] = useState("");
  const cancel = () => { setOther(false); setText(""); onCancel(); };
  const otherLabel = P3_TEXT.reasons[P3_TEXT.reasons.length - 1];

  return (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) cancel(); }}>
      <AlertDialogContent style={{ maxWidth: "440px" }}>
        <AlertDialogHeader>
          <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>{P3_TEXT.unmaskTitle}</AlertDialogTitle>
          <AlertDialogDescription style={{ color: "var(--admin-text-muted)" }}>{P3_TEXT.unmaskDesc}</AlertDialogDescription>
        </AlertDialogHeader>
        {!other ? (
          <div className="grid grid-cols-2 gap-2">
            {P3_TEXT.reasons.map((r) => (
              <button key={r} type="button" className={btn} disabled={pending} onClick={() => (r === otherLabel ? setOther(true) : onPick(r))}>{r}</button>
            ))}
          </div>
        ) : (
          <input type="text" className="w-full border border-[var(--admin-card-border)] bg-[var(--admin-bg)] text-[var(--admin-text-main)] rounded p-2 text-sm" placeholder={P3_TEXT.otherPlaceholder} value={text} onChange={(e) => setText(e.target.value)} />
        )}
        <AlertDialogFooter>
          <button type="button" className={btn} onClick={cancel}>{P3_TEXT.cancel}</button>
          {other && (
            <button type="button" className={btn} disabled={pending || text.trim().length < 2} onClick={() => { const v = text.trim(); setOther(false); setText(""); onPick(`${otherLabel}: ${v}`); }}>{P3_TEXT.confirm}</button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
