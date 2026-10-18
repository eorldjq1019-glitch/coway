import React, { useState } from "react";
import { Download, Upload, CheckCircle2, AlertTriangle, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ymdKst } from "@shared/kst";
import { useI18n } from "@/lib/i18n/useI18n";
import { ConfirmActionDialog } from "@/components/admin/ConfirmActionDialog";
import { CONFIRM_TEXT } from "@/lib/confirmTexts";
import { AdminOfficialPriceCard } from "./AdminOfficialPriceCard";

export function AdminPriceTableBulk() {
  const { t } = useI18n();
  const [csvContent, setCsvContent] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [previewResult, setPreviewResult] = useState<any | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const exportQuery = trpc.pricingRules.exportPriceTables.useQuery(undefined, { enabled: false });
  const importMutation = trpc.pricingRules.importPriceTables.useMutation();

  const handleExportCsv = async () => {
    try {
      const res = await exportQuery.refetch();
      if (!res.data?.csv) {
        toast.error("내보낼 가격표 데이터가 없습니다.");
        return;
      }
      const blob = new Blob([res.data.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `coway_pricing_tables_${ymdKst()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("전체 제품 가격표 CSV를 다운로드했습니다.");
    } catch (e: any) {
      toast.error(e?.message || "CSV 내보내기 실패");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      setCsvContent(text);
      try {
        const res = await importMutation.mutateAsync({ csv: text, dryRun: true });
        setPreviewResult(res);
        if (res.invalidRows && res.invalidRows.length > 0) {
          toast.warning(`미리보기: ${res.invalidRows.length}건의 오류 행이 발견되었습니다.`);
        } else {
          toast.info(`미리보기 완료: 신규 ${res.newCellsCount}개, 변경 ${res.changedCellsCount}개 셀`);
        }
      } catch (err: any) {
        toast.error(err?.message || "CSV 미리보기 분석 실패");
      }
    };
    reader.readAsText(file, "UTF-8");
  };

  const handleApplyImport = async () => {
    if (!csvContent) return;
    try {
      const res = await importMutation.mutateAsync({ csv: csvContent, dryRun: false });
      if (res.success) {
        toast.success(`가격표 일괄 적용 완료! (영향받은 제품: ${res.affectedProducts.length}개)`);
        setPreviewResult(null);
        setCsvContent("");
        setFileName("");
      } else {
        toast.error("일괄 적용 실패: 오류 행을 확인하세요.");
      }
    } catch (e: any) {
      toast.error(e?.message || "적용 중 오류 발생");
    }
  };

  return (
    <div className="space-y-6">
      <AdminOfficialPriceCard />

      {/* 1. CSV 내보내기 */}
      <div className="p-4 bg-muted/30 rounded-lg border flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold flex items-center gap-1.5 text-foreground">
            <FileSpreadsheet size={16} style={{ color: "var(--admin-accent-text)" }} />
            전체 제품 가격표 엑셀/CSV 다운로드
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            등록된 모든 제품의 약정/관리방식별 월 렌탈료를 UTF-8 CSV로 추출합니다.
          </p>
        </div>
        <Button onClick={handleExportCsv} disabled={exportQuery.isFetching} variant="outline" size="sm" className="gap-1.5">
          <Download size={14} />
          {exportQuery.isFetching ? "추출 중..." : "CSV 다운로드"}
        </Button>
      </div>

      {/* 2. CSV 업로드 및 dry-run 미리보기 */}
      <div className="p-4 bg-muted/30 rounded-lg border space-y-4">
        <div>
          <h4 className="text-sm font-bold flex items-center gap-1.5 text-foreground">
            <Upload size={16} className="text-primary" />
            수정된 가격표 일괄 업로드 (Dry-run 검증)
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            수정한 CSV를 업로드하면 변경 셀 및 오류 행을 사전 분석(Dry-run) 후 승인 시 일괄 반영합니다.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:bg-primary file:text-primary-foreground hover:file:opacity-90 cursor-pointer"
          />
          {fileName && <span className="text-xs text-muted-foreground font-mono">{fileName}</span>}
        </div>

        {/* 3. 미리보기 결과 카드 */}
        {previewResult && (
          <div className="p-4 bg-background rounded border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                {previewResult.invalidRows.length === 0 ? (
                  <CheckCircle2 size={15} style={{ color: "var(--admin-success-text)" }} />
                ) : (
                  <AlertTriangle size={15} className="text-amber-500" />
                )}
                검증 요약: 총 {previewResult.totalRows}행 중 유효 {previewResult.validCount}행
              </span>
              <span className="text-xs text-muted-foreground">
                신규 셀 <strong className="text-foreground">{previewResult.newCellsCount}</strong>개 /
                수정 셀 <strong className="text-foreground">{previewResult.changedCellsCount}</strong>개 /
                적용 제품 <strong className="text-foreground">{previewResult.affectedProducts.length}</strong>개
              </span>
            </div>

            {previewResult.invalidRows.length > 0 && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded text-xs space-y-1 text-red-600 dark:text-red-400">
                <div className="font-bold">발견된 오류 (수정 후 다시 업로드 필요):</div>
                <ul className="list-disc pl-4 space-y-0.5 max-h-32 overflow-y-auto font-mono text-[11px]">
                  {previewResult.invalidRows.map((inv: any, idx: number) => (
                    <li key={idx}>
                      행 {inv.rowNum}: {inv.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {previewResult.invalidRows.length === 0 && (
              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => setConfirmOpen(true)}
                  disabled={importMutation.isPending}
                  size="sm"
                  className="gap-1.5"
                >
                  <CheckCircle2 size={14} />
                  {importMutation.isPending ? "적용 중..." : "확인 및 프로덕션 일괄 반영"}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        {...CONFIRM_TEXT.priceBulkApply(previewResult?.newCellsCount ?? 0, previewResult?.changedCellsCount ?? 0, previewResult?.affectedProducts?.length ?? 0)}
        cancelLabel={CONFIRM_TEXT.cancel}
        pending={importMutation.isPending}
        onConfirm={() => { setConfirmOpen(false); void handleApplyImport(); }}
      />
    </div>
  );
}
