import { ymdKst } from "@shared/kst";
export function downloadCsv(rows: Record<string, unknown>[]) {
  const firstRow = rows[0];
  if (!firstRow) return;
  const keys = Object.keys(firstRow);
  const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = [
    keys.join(","),
    ...rows.map((row) => keys.map((key) => quote(row[key])).join(",")),
  ].join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `coway-partners-${ymdKst()}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export type CampaignStat = {
  id: string;
  name: string;
  slug: string;
  spendKrw: number;
  utmCampaign?: string | null;
  referralCode?: string | null;
  leads: number;
  completed: number;
};
