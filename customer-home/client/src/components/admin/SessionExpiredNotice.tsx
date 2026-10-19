import React, { useEffect, useRef, useState } from "react";
import { ShieldAlert, X } from "lucide-react";
import { signOut } from "firebase/auth";
import { firebaseAuth } from "@/lib/firebase";
import { ADMIN_AUTH_TEXTS, RELOGIN_NOTICE_KEY } from "@/lib/adminAuthTexts";

export interface SessionExpiredNoticeProps {
  onRelogin?: () => void;
  onLogout?: () => void;
}

export function useSessionExpiredSignOut(isExpired: boolean) {
  const signedOutRef = useRef(false);
  useEffect(() => {
    if (isExpired && !signedOutRef.current) {
      signedOutRef.current = true;
      try {
        sessionStorage.setItem(RELOGIN_NOTICE_KEY, "1");
      } catch {
        // ignore
      }
      signOut(firebaseAuth);
    }
  }, [isExpired]);
}

export function useReloginNotice() {
  const [showNotice, setShowNotice] = useState(() => {
    try {
      const flag = sessionStorage.getItem(RELOGIN_NOTICE_KEY);
      if (flag === "1") {
        sessionStorage.removeItem(RELOGIN_NOTICE_KEY);
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  });
  return [showNotice, () => setShowNotice(false)] as const;
}

export function AdminReloginBanner({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="alert"
      className="admin-auth-relogin-banner"
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "10px",
        padding: "10px 12px",
        marginBottom: "16px",
        backgroundColor: "var(--admin-warning-soft, #fff7ed)",
        border: "1px solid var(--admin-warning, #f97316)",
        borderRadius: "8px",
        color: "var(--admin-warning-text, #9a3412)",
        fontSize: "12px",
        lineHeight: 1.45,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1 }}>
        <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: "1px" }} />
        <span>{ADMIN_AUTH_TEXTS.reloginNoticeBanner}</span>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={ADMIN_AUTH_TEXTS.closeBanner}
        style={{
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "2px",
          color: "inherit",
          display: "flex",
          alignItems: "center",
        }}
      >
        <X size={15} />
      </button>
    </div>
  );
}

export function renderMfaCard(content: React.ReactNode) {
  return (
    <main className="admin-auth-page">
      <div style={{ maxWidth: "420px", width: "100%", margin: "40px auto" }}>{content}</div>
    </main>
  );
}

export function SessionExpiredNotice({ onRelogin, onLogout }: SessionExpiredNoticeProps) {
  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card" style={{ maxWidth: "440px", padding: "28px 24px", textAlign: "center" }}>
        <div className="admin-auth-kicker" style={{ justifyContent: "center" }}>
          <ShieldAlert size={16} />
          <span>{ADMIN_AUTH_TEXTS.sessionExpiredKicker}</span>
        </div>
        <h1 style={{ fontSize: "18px", fontWeight: 800, margin: "14px 0 8px" }}>
          {ADMIN_AUTH_TEXTS.redirectingToLogin}
        </h1>
        <p style={{ fontSize: "13px", color: "var(--admin-text-muted)", lineHeight: 1.5, margin: 0 }}>
          {ADMIN_AUTH_TEXTS.sessionExpiredDesc}
        </p>
      </section>
    </main>
  );
}

