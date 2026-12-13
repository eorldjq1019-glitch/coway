import React, { useEffect, useMemo } from "react";
import { X, FileSpreadsheet, CheckCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { canPickLeadBranch } from "@/lib/adminUiPerms";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { LEAD_IMPORT_SOURCES, LEAD_IMPORT_SOURCE_LABELS, type LeadImportSource } from "@shared/leadImport";
import { useLeadImport } from "./useLeadImport";
import { LeadImportColumnPicker } from "./LeadImportColumnPicker";
import { LeadImportPreviewTable } from "./LeadImportPreviewTable";
import { LEAD_IMPORT_TEXT as T } from "./leadImportText";
import "../AdminManualLeadModal.css";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function LeadImportModal({ open, onClose }: Props) {
  const imp = useLeadImport(onClose);
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false, enabled: open });
  const canPick = canPickLeadBranch(meQuery.data?.role);
  const orgUnitsQuery = trpc.adminOps.organizationUnits.useQuery(undefined, { enabled: open && canPick, retry: false });
  const branches = useMemo(() => (orgUnitsQuery.data ?? []).filter((u: any) => u.active === 1 && u.unitType === "branch"), [orgUnitsQuery.data]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !imp.isBusy) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose, imp.isBusy]);

  if (!open) return null;
  const hasTable = imp.headers.length > 0;

  return (
    <div className="admin-manual-lead-overlay" onClick={() => !imp.isBusy && onClose()}>
      <div className="admin-manual-lead-modal" style={{ maxWidth: "720px" }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={T.title}>
        <div className="admin-manual-lead-header">
          <h3 style={{ fontSize: "15px", fontWeight: 800, color: "var(--admin-text-main)", display: "flex", alignItems: "center", gap: "6px" }}>
            <FileSpreadsheet size={16} color="var(--admin-accent-text)" /> {T.title}
          </h3>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label={T.close} disabled={imp.isBusy}><X size={16} /></Button>
        </div>
        <div className="admin-manual-lead-body">
          <div className="admin-form-row">
            <div className="admin-form-group">
              <label htmlFor="lead-import-source">{T.sourceLabel}</label>
              <select id="lead-import-source" className="admin-form-select" value={imp.source} onChange={(e) => imp.changeSource(e.target.value as LeadImportSource)}>
                {LEAD_IMPORT_SOURCES.map((s) => (<option key={s} value={s}>{LEAD_IMPORT_SOURCE_LABELS[s]}</option>))}
              </select>
            </div>
            {canPick && (
              <div className="admin-form-group">
                <label htmlFor="lead-import-branch">{T.branchLabel}</label>
                <select id="lead-import-branch" className="admin-form-select" value={imp.branchId} onChange={(e) => imp.setBranchId(e.target.value)}>
                  <option value="">{ADMIN_STATE_TEXT.branchHq}</option>
                  {branches.map((b: any) => (<option key={b.id} value={b.id}>{b.name}</option>))}
                </select>
              </div>
            )}
          </div>
          <div className="admin-form-group">
            <label htmlFor="lead-import-file">{T.fileLabel}</label>
            <input id="lead-import-file" type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values" onChange={(e) => { const f = e.target.files?.[0]; if (f) imp.loadFile(f); }} />
            <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: 0 }}>{T.fileHelp}</p>
          </div>
          <div className="admin-form-group">
            <label htmlFor="lead-import-paste">{T.pasteLabel}</label>
            <textarea id="lead-import-paste" rows={3} className="admin-form-select" placeholder={T.pastePlaceholder} onBlur={(e) => e.target.value.trim() && imp.loadText(e.target.value)} />
          </div>
          {hasTable && <LeadImportColumnPicker headers={imp.headers} value={imp.columnMap} onChange={imp.updateMap} />}
          {hasTable && imp.preview && <LeadImportPreviewTable rows={imp.rows} issues={imp.issues} preview={imp.preview} />}
        </div>
        <div className="admin-manual-lead-footer">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={imp.isBusy}>{T.cancel}</Button>
          {!imp.preview ? (
            <Button type="button" size="sm" onClick={imp.runPreview} disabled={!hasTable || imp.isBusy}><Search size={13} className="mr-1" /> {T.previewButton}</Button>
          ) : (
            <Button type="button" size="sm" onClick={() => imp.runCommit(canPick)} disabled={imp.isBusy || imp.preview.newCount === 0}>
              <CheckCircle size={13} className="mr-1" /> {T.commitButton(imp.preview.newCount)}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
