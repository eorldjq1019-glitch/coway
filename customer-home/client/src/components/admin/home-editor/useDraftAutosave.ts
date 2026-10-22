import { useState, useEffect, useRef, useCallback } from "react";
import type { HomeLayout } from "@shared/homeLayout";
import { trpc } from "@/lib/trpc";

export type SaveStatus = "saved" | "saving" | "failed" | "conflict";

export interface UseDraftAutosaveOptions {
  debounceMs?: number;
}

export function useDraftAutosave(options: UseDraftAutosaveOptions = {}) {
  const debounceMs = options.debounceMs ?? 1000;
  const saveDraftMutation = trpc.homeLayout.saveDraft.useMutation();

  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [conflict, setConflict] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const baseRevisionIdRef = useRef<string | null>(null);
  const pendingLayoutRef = useRef<HomeLayout | null>(null);
  const inFlightRef = useRef<Promise<string | null> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnsavedChanges]);

  const setBaseRevisionId = useCallback((id: string | null) => {
    baseRevisionIdRef.current = id;
  }, []);

  const resetAutosave = useCallback((baseRevId: string | null) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingLayoutRef.current = null;
    inFlightRef.current = null;
    baseRevisionIdRef.current = baseRevId;
    setSaveStatus("saved");
    setConflict(false);
    setHasUnsavedChanges(false);
  }, []);

  const performSave = useCallback(
    async (layoutToSave: HomeLayout): Promise<string | null> => {
      setSaveStatus("saving");
      const savePromise = (async () => {
        try {
          const res = await saveDraftMutation.mutateAsync({
            layout: layoutToSave as any,
            baseRevisionId: baseRevisionIdRef.current,
          });
          const newRevId = res?.draftRevisionId ?? (res as any)?.revisionId ?? null;
          baseRevisionIdRef.current = newRevId;
          setSaveStatus("saved");
          setConflict(false);
          setHasUnsavedChanges(false);
          return newRevId;
        } catch (err: any) {
          const isConflict =
            err?.data?.code === "CONFLICT" ||
            err?.message?.includes("CONFLICT") ||
            err?.code === "CONFLICT";
          setSaveStatus(isConflict ? "conflict" : "failed");
          if (isConflict) setConflict(true);
          throw err;
        } finally {
          inFlightRef.current = null;
        }
      })();
      inFlightRef.current = savePromise;
      return savePromise;
    },
    [saveDraftMutation]
  );

  const scheduleSave = useCallback(
    (nextLayout: HomeLayout) => {
      setHasUnsavedChanges(true);
      pendingLayoutRef.current = nextLayout;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(async () => {
        timerRef.current = null;
        if (!pendingLayoutRef.current) return;
        const toSave = pendingLayoutRef.current;
        pendingLayoutRef.current = null;
        try {
          await performSave(toSave);
        } catch {
          // background save error handled in performSave
        }
      }, debounceMs);
    },
    [debounceMs, performSave]
  );

  const flushSave = useCallback(async (): Promise<string | null> => {
    if (pendingLayoutRef.current) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (inFlightRef.current) {
        await inFlightRef.current;
      }
      const toSave = pendingLayoutRef.current;
      pendingLayoutRef.current = null;
      return await performSave(toSave);
    }
    if (inFlightRef.current) {
      return await inFlightRef.current;
    }
    return baseRevisionIdRef.current;
  }, [performSave]);

  return {
    saveStatus,
    conflict,
    hasUnsavedChanges,
    draftRevisionId: baseRevisionIdRef.current,
    baseRevisionIdRef,
    setBaseRevisionId,
    resetAutosave,
    scheduleSave,
    flushSave,
  };
}
