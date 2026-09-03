import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { ShieldCheck, Copy, Check, Lock, KeyRound, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

export interface MfaSetupProps {
  onComplete?: () => void;
}

export const MfaSetup: React.FC<MfaSetupProps> = ({ onComplete }) => {
  const { t } = useI18n();
  const [step, setStep] = useState<"setup" | "backup" | "done">("setup");
  const [tokenInput, setTokenInput] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedBackup, setCopiedBackup] = useState(false);

  // Mock initial setup data for admin UX
  const mockSecret = "JBSWY3DPEHPK3PXP";
  const mockBackupCodes = [
    "4B2A-91C0", "8D1E-33A9", "5F7C-12E4", "9A0B-44C1",
    "2C8D-67E3", "1E9F-55A2", "7A3B-88D4", "3F6C-99B1"
  ];

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (tokenInput.length !== 6) {
      toast.error(t("mfa.invalidLength"));
      return;
    }
    // Simulate verification
    setStep("backup");
    toast.success(t("mfa.verified"));
  };

  const copySecret = () => {
    navigator.clipboard.writeText(mockSecret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const copyBackupCodes = () => {
    navigator.clipboard.writeText(mockBackupCodes.join("\n"));
    setCopiedBackup(true);
    setTimeout(() => setCopiedBackup(false), 2000);
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 text-xs text-slate-200 shadow-xl backdrop-blur-sm space-y-4">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <ShieldCheck className="h-5 w-5 text-cyan-400" />
        <div>
          <h4 className="text-sm font-bold text-white">{t("mfa.title")}</h4>
          <p className="text-[11px] text-slate-400">{t("mfa.subtitle")}</p>
        </div>
      </div>

      {step === "setup" && (
        <div className="space-y-3">
          <p className="text-slate-300 leading-relaxed">{t("mfa.setupInstructions")}</p>
          
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
            <span className="font-mono text-cyan-300 font-bold tracking-wider">{mockSecret}</span>
            <button
              type="button"
              onClick={copySecret}
              className="flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:text-white"
            >
              {copiedSecret ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedSecret ? t("mfa.copied") : t("mfa.copyKey")}</span>
            </button>
          </div>

          <form onSubmit={handleVerify} className="flex gap-2 pt-1">
            <input
              type="text"
              maxLength={6}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-center font-mono text-base font-bold tracking-widest text-cyan-300 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={tokenInput.length !== 6}
              className="rounded-xl bg-cyan-600 px-4 py-2 font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {t("mfa.verifyBtn")}
            </button>
          </form>
        </div>
      )}

      {step === "backup" && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-amber-400">
            <AlertTriangle className="h-4 w-4" />
            <span className="font-bold">{t("mfa.backupTitle")}</span>
          </div>
          <p className="text-slate-400">{t("mfa.backupDesc")}</p>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-center text-slate-300">
            {mockBackupCodes.map((code) => (
              <span key={code} className="py-0.5">{code}</span>
            ))}
          </div>

          <div className="flex justify-between pt-1">
            <button
              type="button"
              onClick={copyBackupCodes}
              className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-1.5 font-medium text-slate-300 hover:text-white"
            >
              {copiedBackup ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedBackup ? t("mfa.copied") : t("mfa.copyCodes")}</span>
            </button>
            <button
              type="button"
              onClick={() => { setStep("done"); onComplete?.(); }}
              className="rounded-xl bg-emerald-600 px-4 py-1.5 font-bold text-white hover:bg-emerald-500"
            >
              {t("mfa.completeBtn")}
            </button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="py-4 text-center space-y-2">
          <Check className="mx-auto h-8 w-8 text-emerald-400" />
          <h5 className="font-bold text-white">{t("mfa.activatedTitle")}</h5>
          <p className="text-slate-400">{t("mfa.activatedDesc")}</p>
        </div>
      )}
    </div>
  );
};
export default MfaSetup;
