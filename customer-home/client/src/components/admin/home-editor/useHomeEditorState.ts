import { useState, useEffect, useRef, useCallback } from "react";
import {
  normalizeHomeLayout, DEFAULT_HOME_LAYOUT,
  type HomeLayout, type SectionId, type CategoryShortcutGroup, type ProductFinderMap,
} from "@shared/homeLayout";
import { trpc } from "@/lib/trpc";

export type SaveStatus = "saved" | "saving" | "failed" | "conflict";

export interface UseHomeEditorStateOptions {
  debounceMs?: number;
}

export function useHomeEditorState(options: UseHomeEditorStateOptions = {}) {
  const debounceMs = options.debounceMs ?? 1000;
  const editorStateQuery = trpc.homeLayout.editorState.useQuery(undefined, { refetchOnWindowFocus: false });
  const saveDraftMutation = trpc.homeLayout.saveDraft.useMutation();

  const [layout, setLayout] = useState<HomeLayout>(DEFAULT_HOME_LAYOUT);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [conflict, setConflict] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const baseRevisionIdRef = useRef<string | null>(null);
  const initializedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (editorStateQuery.data && !initializedRef.current) {
      const src = editorStateQuery.data.draft || editorStateQuery.data.published || DEFAULT_HOME_LAYOUT;
      setLayout(normalizeHomeLayout(src));
      baseRevisionIdRef.current = editorStateQuery.data.draftRevisionId ?? null;
      initializedRef.current = true;
    }
  }, [editorStateQuery.data]);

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

  const scheduleSave = useCallback(
    (nextLayout: HomeLayout) => {
      setHasUnsavedChanges(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(async () => {
        setSaveStatus("saving");
        try {
          const res = await saveDraftMutation.mutateAsync({
            layout: nextLayout as any,
            baseRevisionId: baseRevisionIdRef.current,
          });
          baseRevisionIdRef.current = res?.draftRevisionId ?? (res as any)?.revisionId ?? null;
          setSaveStatus("saved");
          setConflict(false);
          setHasUnsavedChanges(false);
        } catch (err: any) {
          const isConflict = err?.data?.code === "CONFLICT" || err?.message?.includes("CONFLICT") || err?.code === "CONFLICT";
          setSaveStatus(isConflict ? "conflict" : "failed");
          if (isConflict) setConflict(true);
        }
      }, debounceMs);
    },
    [debounceMs, saveDraftMutation]
  );

  const moveSection = useCallback(
    (sectionId: SectionId, direction: "up" | "down") => {
      if (sectionId === "hero") return;
      setLayout((prev) => {
        const sections = [...prev.sections];
        const idx = sections.findIndex((s) => s.id === sectionId);
        if (idx === -1) return prev;
        const targetIdx = direction === "up" ? idx - 1 : idx + 1;
        if (targetIdx <= 0 || targetIdx >= sections.length) return prev;
        const [moved] = sections.splice(idx, 1);
        sections.splice(targetIdx, 0, moved);
        const next = normalizeHomeLayout({ ...prev, sections });
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const toggleSectionVisible = useCallback(
    (sectionId: SectionId) => {
      if (sectionId === "quickConsult") return;
      setLayout((prev) => {
        const sections = prev.sections.map((s) =>
          s.id === sectionId ? { ...s, visible: !s.visible } : s
        );
        const next = normalizeHomeLayout({ ...prev, sections });
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const reorderSections = useCallback(
    (newSectionIds: SectionId[]) => {
      setLayout((prev) => {
        const map = new Map(prev.sections.map((s) => [s.id, s]));
        const reordered = newSectionIds
          .map((id) => map.get(id))
          .filter((s): s is NonNullable<typeof s> => Boolean(s));
        for (const s of prev.sections) {
          if (!newSectionIds.includes(s.id)) reordered.push(s);
        }
        const next = normalizeHomeLayout({ ...prev, sections: reordered });
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const reload = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const res = await editorStateQuery.refetch();
    const data = res.data;
    if (data) {
      const src = data.draft || data.published || DEFAULT_HOME_LAYOUT;
      setLayout(normalizeHomeLayout(src));
      baseRevisionIdRef.current = data.draftRevisionId ?? null;
      setSaveStatus("saved");
      setConflict(false);
      setHasUnsavedChanges(false);
    }
  }, [editorStateQuery]);

  const updateCategoryShortcuts = useCallback(
    (categoryShortcuts: CategoryShortcutGroup[]) => {
      setLayout((prev) => {
        const next = normalizeHomeLayout({ ...prev, categoryShortcuts });
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  const updateProductFinder = useCallback(
    (productFinder: ProductFinderMap) => {
      setLayout((prev) => {
        const next = normalizeHomeLayout({ ...prev, productFinder });
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave]
  );

  return {
    layout,
    setLayout,
    saveStatus,
    conflict,
    hasUnsavedChanges,
    draftRevisionId: baseRevisionIdRef.current,
    history: editorStateQuery.data?.history ?? [],
    isLoading: editorStateQuery.isLoading,
    moveSection,
    toggleSectionVisible,
    reorderSections,
    updateCategoryShortcuts,
    updateProductFinder,
    reload,
    scheduleSave,
  };
}
