import React from "react";
import { AdminKanbanCRM } from "@/components/admin/AdminKanbanCRM";
import { useLeadInbox } from "@/hooks/useLeadInbox";

export default function AdminKanbanCRMPage() {
  // Shared lead inbox hook ensuring unified data source (M47 / M36)
  useLeadInbox();
  return <AdminKanbanCRM />;
}

export { AdminKanbanCRM };
