import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { CAMPAIGN_TEXT } from "@/lib/campaignText";

export function CampaignToggle({ id, enabled }: { id: string; enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const utils = trpc.useUtils();
  const toggle = trpc.partnerAdmin.setCampaignEnabled.useMutation({
    onSuccess: () => utils.partnerAdmin.advancedAnalytics.invalidate(),
    onError: (err) => toast.error(err.message),
  });
  if (enabled) {
    return (
      <>
        <button type="button" disabled={toggle.isPending} onClick={() => setOpen(true)}>{CAMPAIGN_TEXT.pause}</button>
        <ConfirmActionDialog
          open={open}
          onOpenChange={setOpen}
          title={`${CAMPAIGN_TEXT.pause}할까요?`}
          description={CAMPAIGN_TEXT.pausedHint}
          confirmLabel={CAMPAIGN_TEXT.pause}
          cancelLabel={CONFIRM_TEXT.cancel}
          pending={toggle.isPending}
          onConfirm={() => { setOpen(false); toggle.mutate({ id, enabled: false }); }}
        />
      </>
    );
  }
  return (
    <>
      <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>{CAMPAIGN_TEXT.paused}</span>
      <button type="button" disabled={toggle.isPending} onClick={() => toggle.mutate({ id, enabled: true })}>{CAMPAIGN_TEXT.resume}</button>
    </>
  );
}
