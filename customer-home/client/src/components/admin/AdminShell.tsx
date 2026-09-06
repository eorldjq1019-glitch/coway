import React from "react";
import PageAdminShell from "@/pages/AdminShell";
import { PiiWatermark } from "./PiiWatermark";

export interface AdminShellProps {
  children: React.ReactNode;
  title: string;
  eyebrow: string;
}

export function AdminShell({ children, title, eyebrow }: AdminShellProps) {
  return (
    <PageAdminShell title={title} eyebrow={eyebrow}>
      <PiiWatermark />
      {children}
    </PageAdminShell>
  );
}

export default AdminShell;
