import { useMemo, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { useRequestKey } from "@/hooks/useRequestKey";
import { parseCsvTable } from "@shared/csvTable";
import { detectColumnMap, type LeadImportColumnMap } from "@shared/leadImportColumns";
import { buildImportRows, LEAD_IMPORT_MAX_ROWS, type LeadImportSource } from "@shared/leadImport";
import { LEAD_IMPORT_TEXT as T } from "./leadImportText";

export type LeadImportPreview = { total: number; newCount: number; existingRowNos: number[] };

export function useLeadImport(onDone: () => void) {
  const [source, setSource] = useState<LeadImportSource>("meta_sheet");
  const [table, setTable] = useState<string[][]>([]);
  const [columnMap, setColumnMap] = useState<LeadImportColumnMap>({});
  const [branchId, setBranchId] = useState("");
  const [preview, setPreview] = useState<LeadImportPreview | null>(null);
  const { keyFor, reset: resetKey } = useRequestKey();
  const utils = trpc.useUtils();

  const headers = table[0] ?? [];
  const built = useMemo(() => buildImportRows(table, columnMap), [table, columnMap]);

  const loadText = (text: string) => {
    const parsed = parseCsvTable(text);
    setTable(parsed);
    setColumnMap(detectColumnMap(parsed[0] ?? []));
    setPreview(null);
  };
  const loadFile = (file: File) => {
    file.text().then(loadText).catch(() => toast.error(T.fileReadError));
  };
  const updateMap = (next: LeadImportColumnMap) => {
    setColumnMap(next);
    setPreview(null);
  };
  const changeSource = (next: LeadImportSource) => {
    setSource(next);
    setPreview(null);
  };

  const previewMutation = trpc.adminOps.previewLeadImport.useMutation({
    onSuccess: (res) => setPreview(res),
    onError: (err) => toast.error(err.message || T.failToast),
  });
  const commitMutation = trpc.adminOps.commitLeadImport.useMutation({
    onSuccess: (res) => {
      const created = "created" in res ? res.created : 0;
      const skipped = "skippedExisting" in res ? res.skippedExisting : 0;
      toast.success(T.doneToast(created, skipped));
      utils.adminOps.consultationRequests.invalidate();
      resetKey();
      setTable([]);
      setPreview(null);
      onDone();
    },
    onError: (err) => toast.error(err.message || T.failToast),
  });

  const validate = (): boolean => {
    if (columnMap.phone === undefined) { toast.error(T.needPhone); return false; }
    if (built.rows.length === 0) { toast.error(T.noRows); return false; }
    if (built.rows.length > LEAD_IMPORT_MAX_ROWS) { toast.error(T.tooMany(LEAD_IMPORT_MAX_ROWS)); return false; }
    return true;
  };
  const runPreview = () => {
    if (validate()) previewMutation.mutate({ source, rows: built.rows });
  };
  const runCommit = (canPickBranch: boolean) => {
    if (!validate() || !preview) return;
    const payload = { source, rows: built.rows, ...(canPickBranch ? { branchId: branchId || null } : {}) };
    commitMutation.mutate({ ...payload, requestId: keyFor(JSON.stringify(payload)) });
  };

  return {
    source, changeSource, headers, columnMap, updateMap, branchId, setBranchId,
    rows: built.rows, issues: built.issues, preview, loadText, loadFile, runPreview, runCommit,
    isBusy: previewMutation.isPending || commitMutation.isPending,
  };
}
