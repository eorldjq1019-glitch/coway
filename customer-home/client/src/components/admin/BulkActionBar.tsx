import React, { useState } from "react";
import { toast } from "sonner";
import { trpc } from "../../lib/trpc";
import { withFeedback } from "../../lib/adminMutationFeedback";
import { useI18n } from "@/lib/i18n/useI18n";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { CheckSquare, UserPlus, Tag, RefreshCw, X, Loader2, Trash2 } from "lucide-react";
import { LeadJunkDeleteDialog } from "./LeadJunkDeleteDialog";
import { LEAD_JUNK_TEXTS } from "@/lib/leadJunkTexts";

export interface BulkActionBarProps {
  selectedIds: string[];
  onClearSelection: () => void;
  onSuccess?: () => void;
}

export const BulkActionBar: React.FC<BulkActionBarProps> = ({
  selectedIds,
  onClearSelection,
  onSuccess,
}) => {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const [targetAssignee, setTargetAssignee] = useState<string>("");
  const [targetStatus, setTargetStatus] = useState<string>("");
  const [newTag, setNewTag] = useState<string>("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [junkDialogOpen, setJunkDialogOpen] = useState(false);

  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  const isSuperAdmin = meQuery.data?.role === "super_admin";
  const assigneesQuery = trpc.admin.listAssignees.useQuery();
  const bulkUpdateMut = trpc.leadSearch.bulkUpdate.useMutation();

  if (selectedIds.length === 0) return null;

  const handleApply = () => {
    if (!targetAssignee && !targetStatus && !newTag.trim()) {
      toast.error(t("bulk.selectActionError"));
      return;
    }
    setConfirmOpen(true);
  };

  const runApply = () => {
    bulkUpdateMut.mutate(
      {
        ids: selectedIds,
        assigneeId: targetAssignee || undefined,
        status: targetStatus || undefined,
        tags: newTag.trim() ? [newTag.trim()] : undefined,
      },
      withFeedback(utils, {
        success: "일괄 업데이트가 완료되었습니다",
        invalidate: [
          () => utils.consultations.invalidate(),
          () => utils.leadSearch.invalidate(),
          () => utils.adminOps.consultationRequests.invalidate(),
          () => utils.leadInbox.list.invalidate(),
        ],
        onSuccess: () => {
          setTargetAssignee("");
          setTargetStatus("");
          setNewTag("");
          onClearSelection();
          onSuccess?.();
        },
      })
    );
  };

  return (
    <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center gap-3 rounded-xl border border-[var(--admin-card-border)] bg-[var(--admin-card)] px-5 py-3 shadow-md ring-1 ring-[var(--admin-card-border)]">
      <div className="flex items-center gap-2 border-r border-[var(--admin-card-border)] pr-3">
        <CheckSquare className="h-4 w-4 text-[var(--admin-accent-text)]" />
        <span className="text-xs font-bold text-[var(--admin-text-main)]">
          {selectedIds.length}{t("bulk.selectedCount")}
        </span>
      </div>

      {/* 상담원 일괄 배정 */}
      <div className="flex items-center gap-1.5">
        <UserPlus className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
        <select
          value={targetAssignee}
          onChange={(e) => setTargetAssignee(e.target.value)}
          className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] px-2.5 py-1 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
        >
          <option value="">{t("bulk.assigneePlaceholder")}</option>
          {(assigneesQuery.data || []).map((u) => (
            <option key={u.openId} value={u.openId}>{u.name || u.openId}</option>
          ))}
        </select>
      </div>

      {/* 상태 일괄 변경 */}
      <div className="flex items-center gap-1.5">
        <RefreshCw className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
        <select
          value={targetStatus}
          onChange={(e) => setTargetStatus(e.target.value)}
          className="rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] px-2.5 py-1 text-xs text-[var(--admin-text-main)] focus:border-[var(--admin-accent)] focus:outline-none"
        >
          <option value="">{t("bulk.statusPlaceholder")}</option>
          <option value="consulting">{t("bulk.statusConsulting")}</option>
          <option value="quote_sent">{t("bulk.statusQuote")}</option>
          <option value="won">{t("bulk.statusWon")}</option>
          <option value="cancelled">{t("bulk.statusCancelled")}</option>
        </select>
      </div>

      {/* 태그 일괄 추가 */}
      <div className="flex items-center gap-1.5">
        <Tag className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
        <input
          type="text"
          value={newTag}
          onChange={(e) => setNewTag(e.target.value)}
          placeholder={t("bulk.tagPlaceholder")}
          className="w-24 rounded-lg border border-[var(--admin-card-border)] bg-[var(--admin-bg)] px-2.5 py-1 text-xs text-[var(--admin-text-main)] placeholder:text-[var(--admin-text-muted)] focus:border-[var(--admin-accent)] focus:outline-none"
        />
      </div>

      <div className="flex items-center gap-2 border-l border-[var(--admin-card-border)] pl-3">
        {isSuperAdmin && (
          <button
            type="button"
            data-testid="lead-junk-delete-btn"
            onClick={() => setJunkDialogOpen(true)}
            className="flex items-center gap-1 rounded-xl border border-[var(--admin-danger,#ef4444)] px-3 py-1.5 text-xs font-bold text-[var(--admin-danger,#ef4444)] transition-opacity hover:opacity-90"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{LEAD_JUNK_TEXTS.deleteButton}</span>
          </button>
        )}
        <button
          onClick={handleApply}
          disabled={bulkUpdateMut.isPending}
          className="flex items-center gap-1 rounded-xl bg-[var(--admin-accent)] px-4 py-1.5 text-xs font-bold text-[var(--admin-on-accent)] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {bulkUpdateMut.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          <span>{t("bulk.applyBtn")}</span>
        </button>
        <button
          onClick={onClearSelection}
          className="rounded-xl border border-[var(--admin-card-border)] p-1.5 text-[var(--admin-text-muted)] hover:text-[var(--admin-text-main)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        {...CONFIRM_TEXT.bulkApply(selectedIds.length)}
        cancelLabel={CONFIRM_TEXT.cancel}
        pending={bulkUpdateMut.isPending}
        onConfirm={() => { setConfirmOpen(false); runApply(); }}
      />
      <LeadJunkDeleteDialog
        open={junkDialogOpen}
        onOpenChange={setJunkDialogOpen}
        selectedIds={selectedIds}
        onDeleted={() => {
          onClearSelection();
          onSuccess?.();
        }}
      />
    </div>
  );
};
export default BulkActionBar;
