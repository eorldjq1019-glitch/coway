import { useState, useCallback } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import type { HomeLayout } from "@shared/homeLayout";
import type { HomeLayoutIssueItem } from "./IssuesPanel";
import { HOME_EDITOR_TEXT } from "./homeEditorTexts";

export interface UsePublishActionsParams {
  editor: {
    layout: HomeLayout;
    draftRevisionId: string | null;
    publishedRevisionId: string | null;
    flushSave: () => Promise<string | null>;
    reload: () => Promise<void>;
  };
  setIssues: (issues: HomeLayoutIssueItem[]) => void;
  setIsIssuesOpen: (open: boolean) => void;
  setIsHistoryOpen?: (open: boolean) => void;
}

export function usePublishActions({
  editor,
  setIssues,
  setIsIssuesOpen,
  setIsHistoryOpen,
}: UsePublishActionsParams) {
  const [isPublishing, setIsPublishing] = useState(false);
  const [isRollbacking, setIsRollbacking] = useState(false);

  const utils = trpc.useUtils();
  const checkMutation = trpc.homeLayout.check.useMutation();
  const publishMutation = trpc.homeLayout.publish.useMutation();
  const rollbackMutation = trpc.homeLayout.rollback.useMutation();

  const handlePublish = useCallback(
    async (ignoreIssues = false) => {
      setIsPublishing(true);
      try {
        if (!ignoreIssues) {
          const checkRes = await checkMutation.mutateAsync({
            layout: editor.layout as any,
          });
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
        let draftId: string | null = null;
        try {
          draftId = await editor.flushSave();
        } catch {
          setIsPublishing(false);
          return;
        }
        if (!draftId) {
          setIsPublishing(false);
          return;
        }
        await publishMutation.mutateAsync({
          draftRevisionId: draftId,
          ignoreIssues,
          expectedPublishedRevisionId: editor.publishedRevisionId,
        });
        toast.success(HOME_EDITOR_TEXT.publishSuccess);
        await utils.homeLayout.editorState.invalidate();
        await utils.homeLayout.published.invalidate();
        await editor.reload();
      } catch (err: any) {
        const isConflict =
          err?.data?.code === "CONFLICT" ||
          err?.message?.includes("CONFLICT") ||
          err?.code === "CONFLICT";
        if (isConflict) {
          toast.error(HOME_EDITOR_TEXT.publishConflict);
          await utils.homeLayout.editorState.invalidate();
          await utils.homeLayout.published.invalidate();
          await editor.reload();
        } else {
          toast.error(HOME_EDITOR_TEXT.publishFailed);
        }
      } finally {
        setIsPublishing(false);
      }
    },
    [editor, checkMutation, publishMutation, utils, setIssues, setIsIssuesOpen]
  );

  const handleRollback = useCallback(
    async (revisionId: string) => {
      setIsRollbacking(true);
      try {
        await rollbackMutation.mutateAsync({
          revisionId,
          expectedPublishedRevisionId: editor.publishedRevisionId,
        });
        toast.success(HOME_EDITOR_TEXT.rollbackSuccess);
        await utils.homeLayout.editorState.invalidate();
        await utils.homeLayout.published.invalidate();
        await editor.reload();
        setIsHistoryOpen?.(false);
      } catch (err: any) {
        const isConflict =
          err?.data?.code === "CONFLICT" ||
          err?.message?.includes("CONFLICT") ||
          err?.code === "CONFLICT";
        if (isConflict) {
          toast.error(HOME_EDITOR_TEXT.publishConflict);
          await utils.homeLayout.editorState.invalidate();
          await utils.homeLayout.published.invalidate();
          await editor.reload();
        } else {
          toast.error(HOME_EDITOR_TEXT.rollbackFailed);
        }
      } finally {
        setIsRollbacking(false);
      }
    },
    [editor, rollbackMutation, utils, setIsHistoryOpen]
  );

  return {
    isPublishing,
    isRollbacking,
    handlePublish,
    handleRollback,
  };
}
