import * as XLSX from "xlsx";

export type ExportRow = { rank: number; product: string; scene: string; clicks: number };

export function downloadMarkerStats(rows: ExportRow[], format: "csv" | "xlsx", period: string) {
  const header = ["순위", "제품", "장면", "클릭 수"];
  const values = rows.map((row) => [row.rank, row.product, row.scene, row.clicks]);
  const filename = `marker-stats-${period}-${new Date().toISOString().slice(0, 10)}.${format}`;
  if (format === "csv") {
    const csv = [header, ...values].map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    triggerDownload(blob, filename);
    return;
  }
  const worksheet = XLSX.utils.aoa_to_sheet([header, ...values]);
  worksheet["!cols"] = [{ wch: 8 }, { wch: 24 }, { wch: 16 }, { wch: 12 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "마커 통계");
  XLSX.writeFile(workbook, filename);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}
