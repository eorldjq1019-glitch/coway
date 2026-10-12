import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/useI18n";
import "./AdminLoadingScreen.css";

export function AdminLoadingScreen() {
  const { t } = useI18n();
  const [theme] = useState<"light" | "green" | "dark">(() => {
    try {
      const saved = window.localStorage.getItem("admin-theme");
      return saved === "dark" || saved === "green" ? saved : "light";
    } catch {
      return "light";
    }
  });

  return (
    <main
      className={cn(
        "admin-shell",
        theme !== "light" && "admin-shell-dark",
        theme === "green" && "admin-shell-green",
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
