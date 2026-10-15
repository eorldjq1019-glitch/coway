import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/useI18n";
import { resolveAdminTheme, AdminTheme } from "@/pages/adminTheme.logic";
import "./AdminLoadingScreen.css";

export function AdminLoadingScreen() {
  const { t } = useI18n();
  const [theme] = useState<AdminTheme>(() => {
    try {
      return resolveAdminTheme(window.localStorage.getItem("admin-theme"));
    } catch {
      return "light";
    }
  });

  return (
    <main
      className={cn(
        "admin-shell",
        theme === "dark" && "admin-shell-dark",
        "admin-loading-screen",
      )}
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={20}
        className="animate-spin"
        style={{ color: "var(--admin-accent-text)" }}
      />
      <span>{t("common.loadingScreen")}</span>
    </main>
  );
}

export default AdminLoadingScreen;
