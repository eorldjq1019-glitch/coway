import React, { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { LeadImportModal } from "./LeadImportModal";
import { LEAD_IMPORT_TEXT as T } from "./leadImportText";

const MANAGER_ROLES = new Set(["manager", "branch_manager", "president", "super_admin"]);

/** 고객 관리 머리말의 "구글시트 업로드" 버튼. 서버와 같게 팀장 이상에게만 보인다. */
export function LeadImportButton() {
  const [open, setOpen] = useState(false);
  const meQuery = trpc.admin.me.useQuery(undefined, { retry: false });
  if (!MANAGER_ROLES.has(meQuery.data?.role ?? "")) return null;
  return (
    <>
      <button
        type="button"
        data-testid="lead-import-open"
        onClick={() => setOpen(true)}
        style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 14px", border: "1px solid var(--admin-card-border)", borderRadius: "8px", fontSize: "13px", fontWeight: 700, cursor: "pointer", background: "var(--admin-card)", color: "var(--admin-text-main)" }}
      >
        <FileSpreadsheet size={14} /> {T.openButton}
      </button>
      <LeadImportModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
