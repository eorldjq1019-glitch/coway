import React, { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useIsMobile } from "@/hooks/useMobile";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { HELP_UI } from "@/lib/adminHelp/screens";
import { getScreenHelp, seenKey } from "@/lib/adminHelp/helpLogic";
import { AdminHelpPanel } from "./AdminHelpPanel";
import { trpc } from "@/lib/trpc";

export function AdminHelpButton() {
  const [location] = useLocation();
  const screenHelp = getScreenHelp(location);
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [hasSeen, setHasSeen] = useState(true);

  const meQuery = trpc.admin.me.useQuery();
  const userRole = meQuery.data?.role ?? "agent";

  const storageKey = screenHelp
    ? seenKey(screenHelp.route, screenHelp.sourceHash)
    : "";

  useEffect(() => {
    if (!storageKey) return;
    try {
      const seen = window.localStorage.getItem(storageKey);
      setHasSeen(!!seen);
    } catch {
      setHasSeen(true);
    }
  }, [storageKey]);

  if (!screenHelp) {
    return null;
  }

  const markSeen = () => {
    if (!storageKey) return;
    try {
      window.localStorage.setItem(storageKey, "1");
      setHasSeen(true);
    } catch {}
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      markSeen();
    }
  };

  const buttonTrigger = (
    <button
      type="button"
      aria-label={HELP_UI.buttonLabel}
      className="relative flex items-center justify-center min-w-[44px] min-h-[44px] p-2 rounded-md transition-colors"
      style={{
        color: "var(--admin-text-muted)",
        border: "1px solid var(--admin-card-border)",
        background: "transparent",
      }}
    >
      <span className="font-bold text-[14px]">?</span>
      {!hasSeen && (
        <span
          className="absolute top-2 right-2 w-2 h-2 rounded-full"
          style={{ background: "var(--admin-accent)" }}
          aria-hidden="true"
        />
      )}
    </button>
  );

  return (
    <div className="inline-flex items-center gap-2">
      {isMobile ? (
        <Sheet open={open} onOpenChange={handleOpenChange}>
          <SheetTrigger asChild>{buttonTrigger}</SheetTrigger>
          <SheetContent
            side="bottom"
            className="max-h-[80dvh] overflow-y-auto p-4 border-t"
            style={{
              background: "var(--admin-card)",
              borderColor: "var(--admin-card-border)",
            }}
          >
            <SheetTitle className="sr-only">{HELP_UI.buttonLabel}</SheetTitle>
            <AdminHelpPanel
              data={screenHelp}
              userRole={userRole}
              onClose={() => setOpen(false)}
            />
          </SheetContent>
        </Sheet>
      ) : (
        <Popover open={open} onOpenChange={handleOpenChange}>
          <PopoverTrigger asChild>{buttonTrigger}</PopoverTrigger>
          <PopoverContent
            collisionPadding={16}
            className="w-[min(22rem,calc(100vw-32px))] max-h-[70vh] overflow-y-auto p-4 shadow-lg border"
            style={{
              background: "var(--admin-card)",
              borderColor: "var(--admin-card-border)",
            }}
          >
            <AdminHelpPanel
              data={screenHelp}
              userRole={userRole}
              onClose={() => setOpen(false)}
            />
          </PopoverContent>
        </Popover>
      )}

      {!hasSeen && (
        <span
          className="hidden sm:inline text-[11px]"
          style={{ color: "var(--admin-text-muted)" }}
        >
          {HELP_UI.firstVisit}
        </span>
      )}
    </div>
  );
}
