import React, { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useI18n } from "@/lib/i18n/useI18n";
import { CheckCircle2, AlertCircle, Shield, Clock, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CONFIRM_INTAKE_TEXTS } from "./confirmIntakeTexts";

export function ConfirmIntake() {
  const { t } = useI18n();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/confirm/:token");
  const token = params?.token || new URLSearchParams(window.location.search).get("token") || "";

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);

  const allAgreed = privacyAgreed && termsAgreed;
  const toggleAll = (checked: boolean) => {
    setPrivacyAgreed(checked);
    setTermsAgreed(checked);
  };

  useEffect(() => {
    if (!token) {
      setError(t("confirmIntake.missingToken"));
      setLoading(false);
      return;
    }
    fetch(`/api/agent/confirm/${encodeURIComponent(token)}`)
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message || t("confirmIntake.notFound"));
        }
        return res.json();
      })
      .then((json) => {
        setData(json);
        if (json.status === "confirmed") setConfirmed(true);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || t("confirmIntake.notFound"));
        setLoading(false);
      });
  }, [token, t]);

  const handleConfirm = async () => {
    if (!token || submitting || !allAgreed) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/agent/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, privacyAgreed: true, termsAgreed: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || t("confirmIntake.failed"));
      setConfirmed(true);
    } catch (err: any) {
      setError(err.message || t("confirmIntake.failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <meta name="robots" content="noindex" />
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center justify-center w-12 h-12 rounded-full bg-cyan-500/10 text-cyan-500 mx-auto mb-4">
          <Shield className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-center text-foreground mb-2">{t("confirmIntake.title")}</h1>
        <p className="text-xs text-center text-muted-foreground mb-6">{t("confirmIntake.subtitle")}</p>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-cyan-500" />
            <span className="text-sm">{t("confirmIntake.loading")}</span>
          </div>
        ) : error ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-center">
              <AlertCircle className="w-6 h-6 text-red-500 mx-auto mb-2" />
              <p className="text-sm text-red-500 font-medium">{error}</p>
              <p className="text-xs text-muted-foreground mt-2">{t("confirmIntake.contactHint")}</p>
            </div>
            <Button onClick={() => setLocation("/")} className="w-full h-11 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl transition-colors flex items-center justify-center gap-2">
              <span>{t("confirmIntake.goHome")}</span>
            </Button>
          </div>
        ) : confirmed ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <h2 className="text-base font-bold text-emerald-500 mb-1">{t("confirmIntake.successTitle")}</h2>
              <p className="text-xs text-emerald-500/90 mb-4">{t("confirmIntake.successMessage")}</p>
              {data?.name && (
                <div className="text-xs text-muted-foreground border-t border-emerald-500/20 pt-3">
                  <span className="text-foreground font-medium">{data.name}</span>
                  {t("confirmIntake.confirmedSuffix")}
                </div>
              )}
            </div>
            <Button onClick={() => setLocation("/")} className="w-full h-11 bg-muted hover:bg-muted/80 text-foreground font-bold rounded-xl transition-colors flex items-center justify-center gap-2">
              <span>{t("confirmIntake.goHome")}</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-card p-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("confirmIntake.customer")}</span>
                <span className="font-semibold text-foreground">{data?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("confirmIntake.phone")}</span>
                <span className="font-mono text-foreground">{data?.phone}</span>
              </div>
              {data?.productInterest?.length > 0 && (
                <div className="flex justify-between items-start pt-1 border-t border-border">
                  <span className="text-muted-foreground">{t("confirmIntake.productInterest")}</span>
                  <span className="font-medium text-cyan-600 dark:text-cyan-400 text-right">{data.productInterest.join(", ")}</span>
                </div>
              )}
            </div>

            <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-[11px] text-amber-600 dark:text-amber-300 flex items-start gap-2">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t("confirmIntake.expiryWarning")}</span>
            </div>

            <div className="rounded-xl border border-border bg-card p-3 space-y-1">
              <label className="flex items-center min-h-[44px] gap-2.5 cursor-pointer py-1 text-xs font-semibold text-foreground select-none border-b border-border pb-2">
                <input type="checkbox" checked={allAgreed} onChange={(e) => toggleAll(e.target.checked)} className="w-4 h-4 rounded border-input bg-background accent-cyan-500 cursor-pointer" />
                <span>{CONFIRM_INTAKE_TEXTS.agreeAll}</span>
              </label>
              <label className="flex items-center justify-between min-h-[44px] gap-2 cursor-pointer py-1 text-xs text-foreground select-none">
                <span className="flex items-center gap-2.5">
                  <input type="checkbox" checked={privacyAgreed} onChange={(e) => setPrivacyAgreed(e.target.checked)} className="w-4 h-4 rounded border-input bg-background accent-cyan-500 cursor-pointer" />
                  <span>{CONFIRM_INTAKE_TEXTS.agreePrivacy}</span>
                </span>
                <a href="/privacy" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-cyan-600 dark:text-cyan-400 underline hover:opacity-80 text-xs shrink-0 p-1">
                  {CONFIRM_INTAKE_TEXTS.viewDetails}
                </a>
              </label>
              <label className="flex items-center justify-between min-h-[44px] gap-2 cursor-pointer py-1 text-xs text-foreground select-none">
                <span className="flex items-center gap-2.5">
                  <input type="checkbox" checked={termsAgreed} onChange={(e) => setTermsAgreed(e.target.checked)} className="w-4 h-4 rounded border-input bg-background accent-cyan-500 cursor-pointer" />
                  <span>{CONFIRM_INTAKE_TEXTS.agreeTerms}</span>
                </span>
                <a href="/terms" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-cyan-600 dark:text-cyan-400 underline hover:opacity-80 text-xs shrink-0 p-1">
                  {CONFIRM_INTAKE_TEXTS.viewDetails}
                </a>
              </label>
            </div>

            <Button
              onClick={handleConfirm}
              disabled={submitting || !allAgreed}
              className="w-full h-11 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{submitting ? t("confirmIntake.submitting") : t("confirmIntake.confirmButton")}</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default ConfirmIntake;
