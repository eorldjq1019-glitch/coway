import React from "react";
import { maskPhoneNumber } from "@shared/pii";
import type { LeadImportIssue, LeadImportRow } from "@shared/leadImport";
import type { LeadImportPreview } from "./useLeadImport";
import { LEAD_IMPORT_TEXT as T } from "./leadImportText";

const SHOW_ROWS = 20;

interface Props {
  rows: LeadImportRow[];
  issues: LeadImportIssue[];
  preview: LeadImportPreview;
}

function maskName(name: string): string {
  return name.length <= 1 ? name : `${name[0]}${"*".repeat(Math.min(name.length - 1, 3))}`;
}

export function LeadImportPreviewTable({ rows, issues, preview }: Props) {
  const existing = new Set(preview.existingRowNos);
  const cell: React.CSSProperties = { padding: "4px 6px", borderBottom: "1px solid var(--admin-card-border)", textAlign: "left" };
  return (
    <div className="admin-form-group">
      <p style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-text-main)", margin: 0 }}>
        {T.summary(preview.total, preview.newCount, preview.existingRowNos.length, issues.length)}
      </p>
      <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: 0 }}>{T.noSms}</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: "12px", borderCollapse: "collapse", color: "var(--admin-text-main)" }}>
          <thead>
            <tr>
              <th style={cell}>{T.colRow}</th>
              <th style={cell}>{T.colName}</th>
              <th style={cell}>{T.colPhone}</th>
              <th style={cell}>{T.colReceived}</th>
              <th style={cell}>{T.colStatus}</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, SHOW_ROWS).map((r) => (
              <tr key={r.rowNo}>
                <td style={cell}>{r.rowNo}</td>
                <td style={cell}>{maskName(r.name)}</td>
                <td style={cell}>{maskPhoneNumber(r.phone)}</td>
                <td style={cell}>{r.receivedAt ? new Date(r.receivedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" }) : "-"}</td>
                <td style={{ ...cell, color: existing.has(r.rowNo) ? "var(--admin-text-muted)" : "var(--admin-accent-text)" }}>
                  {existing.has(r.rowNo) ? T.statusExisting : T.statusNew}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > SHOW_ROWS && <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: 0 }}>{T.moreRows(rows.length - SHOW_ROWS)}</p>}
    </div>
  );
}
