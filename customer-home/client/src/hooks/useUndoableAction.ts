import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";

type Pending = { timer: ReturnType<typeof setTimeout>; run: () => void };
type Opts = { message: string; undoLabel: string; onUndo?: () => void };

export function useUndoableAction(delayMs = 5000): { schedule: (run: () => void, opts: Opts) => void } {
  const pending = useRef<Set<Pending>>(new Set());

  useEffect(() => {
    const set = pending.current;
    return () => {
      set.forEach((p) => { clearTimeout(p.timer); p.run(); });
      set.clear();
    };
  }, []);

  const schedule = useCallback((run: () => void, opts: Opts) => {
    const item: Pending = {
      run,
      timer: setTimeout(() => { pending.current.delete(item); run(); }, delayMs),
    };
    pending.current.add(item);
    toast(opts.message, {
      duration: delayMs,
      action: {
        label: opts.undoLabel,
        onClick: () => { clearTimeout(item.timer); pending.current.delete(item); opts.onUndo?.(); },
      },
    });
  }, [delayMs]);

  return { schedule };
}
