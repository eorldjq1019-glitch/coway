import React, { useState } from "react";
import { useIsMobile } from "@/hooks/useMobile";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ACTION_HELP } from "@/lib/adminHelp/actions";
import { HELP_UI } from "@/lib/adminHelp/screens";
import { AdminHelpPanel } from "./AdminHelpPanel";
import { trpc } from "@/lib/trpc";

interface HelpHintProps {
  helpId: string;
}

export function HelpHint({ helpId }: HelpHintProps) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const meQuery = trpc.admin.me.useQuery();
  const userRole = meQuery.data?.role ?? "agent";

  const actionHelp = ACTION_HELP[helpId];
  if (!actionHelp) {
    return null;
  }

  const trigger = (
    <button
      type="button"
      data-help-id={helpId}
      aria-label={`${actionHelp.title} ${HELP_UI.buttonLabel}`}
      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2 rounded-full transition-colors cursor-pointer"
      style={{
        color: "var(--admin-text-muted)",
        background: "transparent",
      }}
    >
      <span
        className="w-4 h-4 flex items-center justify-center rounded-full text-[11px] font-bold border"
        style={{
          borderColor: "var(--admin-card-border)",
          color: "var(--admin-text-muted)",
        }}
      >
        ?
      </span>
    </button>
  );

  return isMobile ? (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent
        side="bottom"
        className="max-h-[80dvh] overflow-y-auto p-4 border-t"
        style={{
          background: "var(--admin-card)",
          borderColor: "var(--admin-card-border)",
        }}
      >
        <SheetTitle className="sr-only">
          {actionHelp.title} {HELP_UI.buttonLabel}
        </SheetTitle>
        <AdminHelpPanel
          data={actionHelp}
          userRole={userRole}
          onClose={() => setOpen(false)}
        />
      </SheetContent>
    </Sheet>
  ) : (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        collisionPadding={16}
        className="w-[min(22rem,calc(100vw-32px))] max-h-[70vh] overflow-y-auto p-4 shadow-lg border"
        style={{
          background: "var(--admin-card)",
          borderColor: "var(--admin-card-border)",
        }}
      >
        <AdminHelpPanel
          data={actionHelp}
          userRole={userRole}
          onClose={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
