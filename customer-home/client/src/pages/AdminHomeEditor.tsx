import React, { useState, useCallback } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { ROLE_RANK, normalizeRole } from "@shared/roles";
import type { SectionId } from "@shared/homeLayout";
import { StoreHomeContent } from "@/store/StoreHomeContent";
import { useHomeEditorState } from "@/components/admin/home-editor/useHomeEditorState";
import { useHomePreviewSync } from "@/components/admin/home-editor/useHomePreviewSync";
import { EditorTopBar } from "@/components/admin/home-editor/EditorTopBar";
import { EditableSection } from "@/components/admin/home-editor/EditableSection";
import { SortDrawer } from "@/components/admin/home-editor/SortDrawer";
import { IssuesPanel, type HomeLayoutIssueItem } from "@/components/admin/home-editor/IssuesPanel";
import { HistoryDrawer } from "@/components/admin/home-editor/HistoryDrawer";
import { SectionSettingsDrawer } from "@/components/admin/home-editor/SectionSettingsDrawer";
import { HOME_EDITOR_TEXT } from "@/components/admin/home-editor/homeEditorTexts";
import "@/components/admin/home-editor/homeEditor.css";

export function AdminHomeEditorContent() {
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const userRole = normalizeRole(meQuery.data?.role);
  const isPresident = (ROLE_RANK[userRole] ?? 0) >= (ROLE_RANK.president ?? 4);
  const isSuperAdmin = userRole === "super_admin";

  const editor = useHomeEditorState();
  const utils = trpc.useUtils();
  useHomePreviewSync(editor.layout);

  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isIssuesOpen, setIsIssuesOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [settingsSectionId, setSettingsSectionId] = useState<SectionId | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<SectionId | null>(null);
  const [linkTestMode, setLinkTestMode] = useState(false);
  const [highlightedSectionId, setHighlightedSectionId] = useState<SectionId | null>(null);
  const [issues, setIssues] = useState<HomeLayoutIssueItem[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isRollbacking, setIsRollbacking] = useState(false);

  const checkMutation = trpc.homeLayout.check.useMutation();
  const publishMutation = trpc.homeLayout.publish.useMutation();
  const rollbackMutation = trpc.homeLayout.rollback.useMutation();

  const handleRunCheck = async () => {
    setIsChecking(true);
    setIsIssuesOpen(true);
    try {
      const res = await checkMutation.mutateAsync({ layout: editor.layout as any });
      setIssues(res?.issues || []);
    } catch { setIssues([]); } finally { setIsChecking(false); }
  };

  const handleSelectIssue = (sectionId: SectionId | "*") => {
    if (sectionId === "*") return;
    setSelectedSectionId(sectionId);
    setHighlightedSectionId(sectionId);
    const el = document.getElementById(`home-section-${sectionId}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => setHighlightedSectionId(null), 2000);
  };

  const handlePublish = async (ignoreIssues = false) => {
    setIsPublishing(true);
    try {
      if (!ignoreIssues) {
        const checkRes = await checkMutation.mutateAsync({ layout: editor.layout as any });
        if (checkRes?.issues && checkRes.issues.length > 0) {
          setIssues(checkRes.issues);
          setIsIssuesOpen(true);
          if (!window.confirm(HOME_EDITOR_TEXT.publishAnywayConfirm)) {
            setIsPublishing(false);
            return;
          }
          ignoreIssues = true;
        }
      }
      const draftId = editor.draftRevisionId;
      if (!draftId) {
        setIsPublishing(false);
        return;
      }
      await publishMutation.mutateAsync({ draftRevisionId: draftId, ignoreIssues });
      toast.success(HOME_EDITOR_TEXT.publishSuccess);
      await utils.homeLayout.editorState.invalidate();
      await utils.homeLayout.published.invalidate();
      await editor.reload();
    } catch (err: any) {
      toast.error(err?.message || HOME_EDITOR_TEXT.publishFailed);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleRollback = async (revisionId: string) => {
    setIsRollbacking(true);
    try {
      await rollbackMutation.mutateAsync({ revisionId });
      toast.success(HOME_EDITOR_TEXT.rollbackSuccess);
      await utils.homeLayout.editorState.invalidate();
      await utils.homeLayout.published.invalidate();
      await editor.reload();
      setIsHistoryOpen(false);
    } catch (err: any) {
      toast.error(err?.message || HOME_EDITOR_TEXT.rollbackFailed);
    } finally {
      setIsRollbacking(false);
    }
  };

  const wrapSection = useCallback(
    (sectionId: SectionId, visible: boolean, node: React.ReactNode) => (
      <EditableSection
        key={sectionId}
        sectionId={sectionId}
        visible={visible}
        isSelected={selectedSectionId === sectionId}
        isHighlighted={highlightedSectionId === sectionId}
        linkTestMode={linkTestMode}
        isFirst={editor.layout.sections[0]?.id === sectionId}
        isLast={editor.layout.sections[editor.layout.sections.length - 1]?.id === sectionId}
        onSelect={() => setSelectedSectionId(sectionId)}
        onMoveUp={() => editor.moveSection(sectionId, "up")}
        onMoveDown={() => editor.moveSection(sectionId, "down")}
        onToggleVisible={() => editor.toggleSectionVisible(sectionId)}
        onOpenSettings={() => setSettingsSectionId(sectionId)}
      >
        {node}
      </EditableSection>
    ),
    [selectedSectionId, highlightedSectionId, linkTestMode, editor]
  );

  return (
    <div className="home-editor-container">
      <EditorTopBar
        saveStatus={editor.saveStatus}
        conflict={editor.conflict}
        linkTestMode={linkTestMode}
        onToggleLinkTest={() => setLinkTestMode((prev) => !prev)}
        onOpenSortDrawer={() => setIsSortOpen(true)}
        onRunCheck={handleRunCheck}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onPublish={() => handlePublish(false)}
        onReload={editor.reload}
        isPresident={isPresident}
        isPublishing={isPublishing}
      />

      <main className="w-full flex-1">
        <StoreHomeContent layout={editor.layout} showHidden wrapSection={wrapSection} />
      </main>

      <SortDrawer
        isOpen={isSortOpen}
        onClose={() => setIsSortOpen(false)}
        sections={editor.layout.sections}
        onMoveUp={(id) => editor.moveSection(id, "up")}
        onMoveDown={(id) => editor.moveSection(id, "down")}
        onToggleVisible={(id) => editor.toggleSectionVisible(id)}
      />

      <IssuesPanel
        isOpen={isIssuesOpen}
        onClose={() => setIsIssuesOpen(false)}
        issues={issues}
        isLoading={isChecking}
        onSelectIssue={handleSelectIssue}
        onPublishAnyway={() => handlePublish(true)}
        isPresident={isPresident}
      />

      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={editor.history as any}
        onRollback={handleRollback}
        isPresident={isPresident}
        isRollbacking={isRollbacking}
      />

      <SectionSettingsDrawer
        isOpen={settingsSectionId !== null}
        onClose={() => setSettingsSectionId(null)}
        sectionId={settingsSectionId}
        layout={editor.layout}
        onUpdateShortcuts={editor.updateCategoryShortcuts}
        onUpdateFinder={editor.updateProductFinder}
        isSuperAdmin={isSuperAdmin}
      />
    </div>
  );
}

export default function AdminHomeEditor() {
  return <AdminHomeEditorContent />;
}
