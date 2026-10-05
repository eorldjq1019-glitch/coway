import { useState } from "react";
import { Copy, HelpCircle, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { minMonthlyFee } from "../../../../shared/rentalQuote";
import type { PriceTable, TermMonths, Channel, CareTypeConfig } from "../../../../shared/pricing";

const ALL_TERMS: TermMonths[] = [36, 60, 72, 84, 108];

interface Props {
  priceTable: any;
  onChange: (table: any) => void;
}

export function AdminProductPriceTableTab({ priceTable, onChange }: Props) {
  const [selectedChannel, setSelectedChannel] = useState<Channel>("general");

  const terms: TermMonths[] = priceTable.terms || [36, 60, 72, 84];
  const careTypes: CareTypeConfig[] = priceTable.careTypes || [
    { type: "visit", cycleMonths: 4, label: "방문관리" },
    { type: "self", cycleMonths: 6, label: "셀프관리" },
  ];
  const cells = priceTable.cells || {};
  const currentMinFee = minMonthlyFee(priceTable);

  const toggleTerm = (term: TermMonths) => {
    const nextTerms = terms.includes(term)
      ? terms.filter((t) => t !== term)
      : [...terms, term].sort((a, b) => a - b);
    onChange({ ...priceTable, terms: nextTerms });
  };

  const updateCell = (channel: Channel, term: TermMonths, careType: string, fee: number) => {
    const key = `${channel}:${term}:${careType}`;
    const nextCells = { ...cells };
    if (fee <= 0) {
      delete nextCells[key];
    } else {
      nextCells[key] = { monthlyFee: fee };
    }
    onChange({ ...priceTable, cells: nextCells });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>, startTerm: TermMonths, startCare: string) => {
    const text = e.clipboardData.getData("text");
    if (!text.includes("\t") && !text.includes("\n")) return;
    e.preventDefault();

    const rows = text.trim().split("\n").map((r) => r.split("\t"));
    const nextCells = { ...cells };

    rows.forEach((row, rIdx) => {
      row.forEach((val, cIdx) => {
        const num = parseInt(val.replace(/[^0-9]/g, ""), 10);
        const t = terms[rIdx];
        const c = careTypes[cIdx];
        if (t && c && !isNaN(num)) {
          nextCells[`${selectedChannel}:${t}:${c.type}`] = { monthlyFee: num };
        }
      });
    });
    onChange({ ...priceTable, cells: nextCells });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b pb-3">
        <div>
          <h3 className="text-base font-semibold text-foreground">렌탈 가격표 (의무약정 × 관리방식)</h3>
          <p className="text-xs text-muted-foreground">
            정상 월 렌탈료를 설정합니다. 표시 최저가(자동):{" "}
            <span className="font-bold text-primary">{currentMinFee.toLocaleString()}원</span>
          </p>
          {priceTable.effectiveFrom && (
            <span className="inline-block mt-1 px-2 py-0.5 text-[10px] font-bold bg-[var(--admin-warning-soft)] text-[var(--admin-warning-text)] rounded border border-[var(--admin-warning-border)]">
              예약된 변경: {priceTable.effectiveFrom}부터
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-1.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={priceTable.autoDebitIncluded ?? true}
              onChange={(e) => onChange({ ...priceTable, autoDebitIncluded: e.target.checked })}
              className="rounded border-input text-primary"
            />
            자동이체할인(1,000원) 포함 표기
          </label>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">적용 예약일:</span>
            <input
              type="date"
              value={priceTable.effectiveFrom || ""}
              onChange={(e) => onChange({ ...priceTable, effectiveFrom: e.target.value || undefined })}
              className="h-7 text-xs border rounded px-1.5 bg-background font-mono"
            />
          </div>
        </div>
      </div>

      {/* 약정 기간 체크박스 */}
      <div className="flex items-center gap-3 p-3 border rounded-md bg-muted/20 text-xs">
        <span className="font-semibold">약정 기간:</span>
        {ALL_TERMS.map((term) => (
          <label key={term} className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={terms.includes(term)}
              onChange={() => toggleTerm(term)}
              className="rounded border-input text-primary"
            />
            {term}개월 ({term / 12}년)
          </label>
        ))}
      </div>

      {/* 채널 탭: 일반 / 특판 (special) */}
      <div className="flex items-center gap-2 border-b">
        <button
          onClick={() => setSelectedChannel("general")}
          className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
            selectedChannel === "general" ? "border-primary text-primary" : "border-transparent text-muted-foreground"
          }`}
        >
          일반가 (공식 채널)
        </button>
        <button
          onClick={() => setSelectedChannel("special")}
          className={`pb-2 text-sm font-medium border-b-2 transition-colors ${
            selectedChannel === "special" ? "border-primary text-primary" : "border-transparent text-muted-foreground"
          }`}
        >
          특판가 (special - 비워두면 일반가 자동 적용)
        </button>
      </div>

      {/* 가격표 테이블 */}
      <div className="overflow-x-auto border rounded-lg bg-card">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="bg-muted/40 text-muted-foreground uppercase font-medium">
            <tr>
              <th className="p-3 border-b">약정 기간</th>
              {careTypes.map((c) => (
                <th key={c.type} className="p-3 border-b text-center">
                  {c.label} ({c.cycleMonths}개월 주기)
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {terms.map((t) => (
              <tr key={t} className="hover:bg-muted/10">
                <td className="p-3 font-semibold border-r bg-muted/5 w-32">
                  {t}개월 ({t / 12}년 약정)
                </td>
                {careTypes.map((c) => {
                  const key = `${selectedChannel}:${t}:${c.type}`;
                  const currentFee = cells[key]?.monthlyFee;
                  const generalKey = `general:${t}:${c.type}`;
                  const generalFee = cells[generalKey]?.monthlyFee;

                  return (
                    <td key={c.type} className="p-2 border-r last:border-r-0">
                      <Input
                        type="number"
                        placeholder={
                          selectedChannel === "special" && generalFee
                            ? `일반가: ${generalFee.toLocaleString()}`
                            : "요금 입력 (원)"
                        }
                        value={currentFee ?? ""}
                        onChange={(e) =>
                          updateCell(selectedChannel, t, c.type, parseInt(e.target.value, 10) || 0)
                        }
                        onPaste={(e) => handlePaste(e, t, c.type)}
                        className="h-8 text-xs text-right font-mono"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
