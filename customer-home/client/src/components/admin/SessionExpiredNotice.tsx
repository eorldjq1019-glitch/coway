import React from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { firebaseAuth } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { ADMIN_AUTH_TEXTS } from "@/lib/adminAuthTexts";

export interface SessionExpiredNoticeProps {
  onRelogin?: () => void;
  onLogout?: () => void;
}

export function SessionExpiredNotice({ onRelogin, onLogout }: SessionExpiredNoticeProps) {
  const handleRelogin = () => {
    if (onRelogin) {
      onRelogin();
      return;
    }
    if (onLogout) {
      onLogout();
      return;
    }
    signOut(firebaseAuth);
  };

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card" style={{ maxWidth: "440px", padding: "28px 24px" }}>
        <div className="admin-auth-kicker">
          <ShieldAlert size={16} />
          <span>{ADMIN_AUTH_TEXTS.sessionExpiredKicker}</span>
        </div>
        <h1 style={{ fontSize: "20px", fontWeight: 800, margin: "10px 0 6px" }}>
          {ADMIN_AUTH_TEXTS.sessionExpiredTitle}
        </h1>
        <p style={{ fontSize: "13px", color: "var(--admin-text-muted)", lineHeight: 1.5, margin: 0 }}>
          {ADMIN_AUTH_TEXTS.sessionExpiredDesc}
        </p>
        <div style={{ marginTop: "16px" }}>
          <Button type="button" onClick={handleRelogin}>
            {ADMIN_AUTH_TEXTS.reloginButton}
          </Button>
        </div>
      </section>
    </main>
  );
}
