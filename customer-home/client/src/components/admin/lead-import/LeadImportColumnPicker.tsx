import React from "react";
import { LEAD_IMPORT_FIELDS, LEAD_IMPORT_FIELD_LABELS, type LeadImportColumnMap, type LeadImportField } from "@shared/leadImportColumns";
import { LEAD_IMPORT_TEXT as T } from "./leadImportText";

interface Props {
  headers: string[];
  value: LeadImportColumnMap;
  onChange: (next: LeadImportColumnMap) => void;
}

export function LeadImportColumnPicker({ headers, value, onChange }: Props) {
  const setField = (field: LeadImportField, raw: string) => {
    const next: LeadImportColumnMap = { ...value };
    if (raw === "") delete next[field];
    else next[field] = Number(raw);
    onChange(next);
  };

  return (
    <div className="admin-form-group">
      <label>{T.mappingTitle}</label>
      <p style={{ fontSize: "12px", color: "var(--admin-text-muted)", margin: 0 }}>{T.mappingHelp}</p>
      <div className="admin-form-row">
        {LEAD_IMPORT_FIELDS.map((field) => (
          <div key={field} className="admin-form-group">
            <label htmlFor={`lead-import-col-${field}`}>
              {LEAD_IMPORT_FIELD_LABELS[field]}
              {field === "phone" ? " *" : ""}
            </label>
            <select
              id={`lead-import-col-${field}`}
              className="admin-form-select"
              value={value[field] === undefined ? "" : String(value[field])}
              onChange={(e) => setField(field, e.target.value)}
            >
              <option value="">{T.notUsed}</option>
              {headers.map((h, i) => (
                <option key={`${i}-${h}`} value={String(i)}>
                  {h || T.columnN(i + 1)}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}
