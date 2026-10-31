import React, { useState, useEffect, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import fieldsData from "@shared/landingTextFields.json";
import {
  TXT_NO_CHANGE,
  TXT_SAVED,
  TXT_SAVE_ERROR,
  TXT_TITLE,
  TXT_HIGHLIGHT_GUIDE,
  TXT_SAVING,
  TXT_SAVE_BUTTON,
  TXT_DEFAULT_PREFIX,
  TXT_COUNT_UNIT,
} from "@/lib/adminLandingTexts";

export interface LandingTextFieldItem {
  key: string;
  section: string;
  label: string;
  default: string;
  max: number;
  multiline?: boolean;
}

const FIELDS: readonly LandingTextFieldItem[] = fieldsData as readonly LandingTextFieldItem[];

export function AdminLandingTextsEditor() {
  const textsQuery = trpc.partnerAdmin.landingTexts.useQuery();
  const updateMut = trpc.partnerAdmin.updateLandingTexts.useMutation();

  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [initialValues, setInitialValues] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (textsQuery.data) {
      setFormValues(textsQuery.data);
      setInitialValues(textsQuery.data);
    }
  }, [textsQuery.data]);

  const sections = useMemo(() => {
    const map = new Map<string, LandingTextFieldItem[]>();
    for (const f of FIELDS) {
      const list = map.get(f.section) ?? [];
      list.push(f);
      map.set(f.section, list);
    }
    return Array.from(map.entries());
  }, []);

  const isSectionOpen = (sectionName: string, idx: number) => {
    return openSections[sectionName] ?? (idx === 0);
  };

  const handleToggle = (sectionName: string, currentOpen: boolean) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionName]: !currentOpen,
    }));
  };

  const handleChange = (key: string, val: string) => {
    setFormValues((prev) => ({ ...prev, [key]: val }));
    setStatusMessage(null);
  };

  const handleSave = async () => {
    setStatusMessage(null);
    const patch: Record<string, string | null> = {};
    let hasChange = false;

    for (const f of FIELDS) {
      const current = (formValues[f.key] ?? "").trim();
      const initial = (initialValues[f.key] ?? "").trim();
      if (current !== initial) {
        hasChange = true;
        patch[f.key] = current.length > 0 ? current : null;
      }
    }

    if (!hasChange) {
      setStatusMessage({ text: TXT_NO_CHANGE });
      return;
    }

    try {
      await updateMut.mutateAsync({ patch });
      setStatusMessage({ text: TXT_SAVED });
      textsQuery.refetch();
    } catch (err: any) {
      setStatusMessage({ text: err?.message || TXT_SAVE_ERROR, isError: true });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--admin-border)] pb-4">
        <div>
          <h2 className="text-base font-bold text-[var(--admin-text-main)]">{TXT_TITLE}</h2>
          <p className="mt-1 text-xs text-[var(--admin-text-muted)]">
            {TXT_HIGHLIGHT_GUIDE}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {statusMessage && (
            <span
              className={`text-xs font-medium ${
                statusMessage.isError ? "text-[var(--admin-danger)]" : "text-[var(--admin-accent)]"
              }`}
            >
              {statusMessage.text}
            </span>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={updateMut.isPending || textsQuery.isLoading}
            className="rounded-lg bg-[var(--admin-accent)] px-4 py-2 text-xs font-bold text-[var(--admin-on-accent)] transition hover:opacity-90 disabled:opacity-50"
          >
            {updateMut.isPending ? TXT_SAVING : TXT_SAVE_BUTTON}
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {sections.map(([sectionName, items], idx) => {
          const isOpen = isSectionOpen(sectionName, idx);
          return (
            <details
              key={sectionName}
              open={isOpen}
              onToggle={(e) => {
                const nextOpen = (e.currentTarget as HTMLDetailsElement).open;
                if (nextOpen !== isOpen) {
                  setOpenSections((prev) => ({ ...prev, [sectionName]: nextOpen }));
                }
              }}
              className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-bg)] p-4 transition"
            >
              <summary
                onClick={(e) => {
                  e.preventDefault();
                  handleToggle(sectionName, isOpen);
                }}
                className="cursor-pointer text-sm font-bold text-[var(--admin-text-main)] select-none"
              >
                {sectionName} ({items.length}{TXT_COUNT_UNIT})
              </summary>
              {isOpen && (
                <div className="mt-4 grid gap-4">
                  {items.map((item) => {
                    const currentVal = formValues[item.key] ?? "";
                    const defaultClean = item.default.replace(/\n/g, " ");
                    return (
                      <div key={item.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-medium text-[var(--admin-text-main)]">
                          <span>{item.label}</span>
                          <span className="text-[11px] text-[var(--admin-text-muted)]">
                            {currentVal.length} / {item.max}
                          </span>
                        </div>
                        {item.multiline ? (
                          <textarea
                            value={currentVal}
                            maxLength={item.max}
                            placeholder={item.default}
                            rows={3}
                            onChange={(e) => handleChange(item.key, e.target.value)}
                            className="w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] p-2.5 text-xs text-[var(--admin-text-main)] focus:outline-none focus:ring-1 focus:ring-[var(--admin-accent)]"
                          />
                        ) : (
                          <input
                            type="text"
                            value={currentVal}
                            maxLength={item.max}
                            placeholder={item.default}
                            onChange={(e) => handleChange(item.key, e.target.value)}
                            className="w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 py-2 text-xs text-[var(--admin-text-main)] focus:outline-none focus:ring-1 focus:ring-[var(--admin-accent)]"
                          />
                        )}
                        <div className="text-[11px] text-[var(--admin-text-muted)]">
                          {TXT_DEFAULT_PREFIX}{defaultClean}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </details>
          );
        })}
      </div>
    </div>
  );
}
