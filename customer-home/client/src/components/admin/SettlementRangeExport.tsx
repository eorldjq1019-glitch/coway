import React, { useState } from "react";
import { Download, Calendar, FileSpreadsheet, AlertCircle, Printer } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { monthKeyKst } from "@shared/kst";
import { ConfirmActionDialog } from "./ConfirmActionDialog";
import { printCsvAsPdf } from "@/lib/printCsvAsPdf";

export function SettlementRangeExport() {
  const currentYm = monthKeyKst();
  const [fromYm, setFromYm] = useState(currentYm);
  const [toYm, setToYm] = useState(currentYm);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<"csv" | "pdf">("csv");

  const exportRange = trpc.settlementExport.exportRange.useMutation();

  const isInvalidRange = fromYm > toYm;

  const handleStartDownload = (fmt: "csv" | "pdf" = "csv") => {
    if (isInvalidRange) {
      setErrorMessage("시작월이 종료월보다 클 수 없습니다.");
      return;
    }
    setExportFormat(fmt);
    setErrorMessage(null);
    setShowConfirm(true);
  };

  const handleConfirmDownload = () => {
    setShowConfirm(false);
    setErrorMessage(null);
    exportRange.mutate(
      { fromYm, toYm },
      {
        onSuccess: (res: any) => {
          if (exportFormat === "pdf") {
            printCsvAsPdf({
              title: "정산 내역 전체",
              csvText: res.csvContent,
              subtitle: `조회 기간: ${fromYm} ~ ${toYm}`,
            });
          } else {
            const blob = new Blob([res.csvContent], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const a = Object.assign(document.createElement("a"), { href: url, download: res.fileName });
            a.click();
            URL.revokeObjectURL(url);
          }
        },
        onError: (err: any) => {
          setErrorMessage(err?.message || (exportFormat === "pdf" ? "정산 내역 PDF 저장에 실패했습니다." : "정산 내역 전체 받기에 실패했습니다."));
        },
      }
    );
  };

  return (
    <div
      style={{
        background: "var(--admin-card)",
        border: "1px solid var(--admin-card-border)",
        borderRadius: "10px",
        padding: "20px",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <div>
          <h3
            style={{
              fontSize: "15px",
              fontWeight: 700,
              margin: 0,
              color: "var(--admin-text-main)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <FileSpreadsheet size={16} style={{ color: "var(--admin-accent-text)" }} />
            기간 지정 정산 내역 전체 받기
          </h3>
          <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: "2px 0 0" }}>
            지정한 기간(최대 12개월)의 월별 정산 내역 및 소계·전체 합계를 단일 CSV 파일로 내려받습니다.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <Calendar size={14} style={{ color: "var(--admin-text-muted)" }} />
            <input
              type="month"
              aria-label="시작 월"
              value={fromYm}
              onChange={(e) => {
                setFromYm(e.target.value);
                setErrorMessage(null);
              }}
              style={{ height: "32px", padding: "0 8px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "13px" }}
            />
            <span style={{ fontSize: "12px", color: "var(--admin-text-muted)" }}>~</span>
            <input
              type="month"
              aria-label="종료 월"
              value={toYm}
              onChange={(e) => {
                setToYm(e.target.value);
                setErrorMessage(null);
              }}
              style={{ height: "32px", padding: "0 8px", borderRadius: "6px", border: "1px solid #d1d5db", fontSize: "13px" }}
            />
          </div>

          <Button
            size="sm"
            onClick={() => handleStartDownload("csv")}
            disabled={exportRange.isPending || isInvalidRange}
          >
            <Download size={13} className="mr-1" />
            정산 내역 전체 받기
          </Button>

          <Button
            size="sm"
            variant="outline"
            data-testid="settlement-export-pdf-btn"
            onClick={() => handleStartDownload("pdf")}
            disabled={exportRange.isPending || isInvalidRange}
          >
            <Printer size={13} className="mr-1" />
            PDF로 저장
          </Button>
        </div>
      </div>

      {isInvalidRange && (
        <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--admin-danger-text)", fontSize: "12px" }}>
          <AlertCircle size={14} />
          <span>시작월이 종료월보다 클 수 없습니다.</span>
        </div>
      )}

      {errorMessage && !isInvalidRange && (
        <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "var(--admin-danger-text)", fontSize: "12px" }}>
          <AlertCircle size={14} />
          <span>{errorMessage}</span>
        </div>
      )}

      <ConfirmActionDialog
        open={showConfirm}
        onOpenChange={setShowConfirm}
        title={exportFormat === "pdf" ? "정산 내역 PDF로 저장" : "정산 내역 전체 받기"}
        description={
          exportFormat === "pdf"
            ? `${fromYm}부터 ${toYm}까지의 정산 내역 전체를 인쇄용 표(PDF)로 엽니다.`
            : `${fromYm}부터 ${toYm}까지의 정산 내역 전체를 국세청 양식 CSV 파일로 다운로드합니다.`
        }
        confirmLabel={exportFormat === "pdf" ? "인쇄" : "다운로드"}
        cancelLabel="취소"
        pending={exportRange.isPending}
        onConfirm={handleConfirmDownload}
      />
    </div>
  );
}
