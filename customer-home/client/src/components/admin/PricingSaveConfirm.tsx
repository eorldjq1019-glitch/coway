import React from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { RuleDiffItem, PRICING_DIALOG_TEXT } from "../../../../shared/pricingRulesGuard";

export interface PricingSaveConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  changes: RuleDiffItem[];
  onConfirm: () => void;
  pending?: boolean;
}

export function PricingSaveConfirm({
  open,
  onOpenChange,
  changes,
  onConfirm,
  pending = false,
}: PricingSaveConfirmProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent style={{ maxWidth: "520px" }}>
        <AlertDialogHeader>
          <AlertDialogTitle style={{ color: "var(--admin-text-main)" }}>
            {PRICING_DIALOG_TEXT.dialogTitle}
          </AlertDialogTitle>
          <AlertDialogDescription style={{ color: "var(--admin-text-muted)" }}>
            {PRICING_DIALOG_TEXT.dialogDesc}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="max-h-60 overflow-y-auto my-3 border rounded text-xs" style={{ borderColor: "var(--admin-card-border)" }}>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr style={{ background: "var(--admin-card)", borderBottom: "1px solid var(--admin-card-border)", color: "var(--admin-text-muted)" }}>
                <th className="p-2 font-semibold">{PRICING_DIALOG_TEXT.colItem}</th>
                <th className="p-2 font-semibold">{PRICING_DIALOG_TEXT.colBefore}</th>
                <th className="p-2 font-semibold">{PRICING_DIALOG_TEXT.colAfter}</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((item, idx) => (
                <tr
                  key={idx}
                  style={{
                    borderBottom: idx < changes.length - 1 ? "1px solid var(--admin-card-border)" : "none",
                    background: "var(--admin-bg)",
                  }}
                >
                  <td className="p-2 font-medium" style={{ color: "var(--admin-text-main)" }}>
                    {item.label}
                  </td>
                  <td className="p-2 font-mono" style={{ color: "var(--admin-text-muted)" }}>
                    {item.before}
                  </td>
                  <td className="p-2 font-mono font-semibold" style={{ color: "var(--admin-accent-text, #10b981)" }}>
                    {item.after}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => onOpenChange(false)} disabled={pending}>
            {PRICING_DIALOG_TEXT.btnCancel}
          </AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={pending}>
            {pending ? PRICING_DIALOG_TEXT.btnSaving : PRICING_DIALOG_TEXT.btnConfirm}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
