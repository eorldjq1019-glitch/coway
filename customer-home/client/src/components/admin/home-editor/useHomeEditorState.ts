import { useState, useEffect, useRef, useCallback } from "react";
import {
  normalizeHomeLayout,
  DEFAULT_HOME_LAYOUT,
  type HomeLayout,
  type SectionId,
  type CategoryShortcutGroup,
  type ProductFinderMap,
} from "@shared/homeLayout";
import { trpc } from "@/lib/trpc";
import { useDraftAutosave, type SaveStatus } from "./useDraftAutosave";

export type { SaveStatus } from "./useDraftAutosave";

export interface UseHomeEditorStateOptions {
  debounceMs?: number;
}

export function useHomeEditorState(options: UseHomeEditorStateOptions = {}) {
  const debounceMs = options.debounceMs ?? 1000;
  const editorStateQuery = trpc.homeLayout.editorState.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });

  const autosave = useDraftAutosave({ debounceMs });
  const [layout, setLayout] = useState<HomeLayout>(DEFAULT_HOME_LAYOUT);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (editorStateQuery.data && !initializedRef.current) {
      const src =
        editorStateQuery.data.draft ||
        editorStateQuery.data.published ||
        DEFAULT_HOME_LAYOUT;
      setLayout(normalizeHomeLayout(src));
      autosave.setBaseRevisionId(editorStateQuery.data.draftRevisionId ?? null);
      initializedRef.current = true;
    }
  }, [editorStateQuery.data, autosave]);

  const scheduleSave = autosave.scheduleSave;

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
    const res = await editorStateQuery.refetch();
    const data = res.data;
    if (data) {
      const src = data.draft || data.published || DEFAULT_HOME_LAYOUT;
      setLayout(normalizeHomeLayout(src));
      autosave.resetAutosave(data.draftRevisionId ?? null);
    }
  }, [editorStateQuery, autosave]);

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
    saveStatus: autosave.saveStatus,
    conflict: autosave.conflict,
    hasUnsavedChanges: autosave.hasUnsavedChanges,
    draftRevisionId: autosave.draftRevisionId,
    publishedRevisionId: editorStateQuery.data?.publishedRevisionId ?? null,
    history: editorStateQuery.data?.history ?? [],
    isLoading: editorStateQuery.isLoading,
    moveSection,
    toggleSectionVisible,
    reorderSections,
    updateCategoryShortcuts,
    updateProductFinder,
    reload,
    scheduleSave: autosave.scheduleSave,
    flushSave: autosave.flushSave,
  };
}
