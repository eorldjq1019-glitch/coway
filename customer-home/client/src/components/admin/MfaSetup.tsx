import React, { useState, useEffect } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { ShieldCheck, Copy, Check, AlertTriangle, KeyRound, Download } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";

export interface MfaSetupProps { onComplete?: () => void; }

export function submitMfaVerification(token: string, mutate: (input: { token: string }) => void): boolean {
  if (token.length !== 6) return false;
  mutate({ token });
  return true;
}

export const MfaSetup: React.FC<MfaSetupProps> = ({ onComplete }) => {
  const { t } = useI18n();
  const [step, setStep] = useState<"loading" | "setup" | "backup" | "done">("loading");
  const [tokenInput, setTokenInput] = useState("");
  const [secretData, setSecretData] = useState<{ secret: string; otpauthUrl: string; backupCodes: string[]; qrSvg?: string | null } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedBackup, setCopiedBackup] = useState(false);
  const [backupSaved, setBackupSaved] = useState(false);

  const utils = trpc.useUtils();
  const startMutation = trpc.securityMfa.enroll.start.useMutation({
    onSuccess: (data) => { setSecretData(data); setStep("setup"); },
    onError: (err) => toast.error(err.message || "MFA 설정을 시작할 수 없습니다."),
  });

  const confirmMutation = trpc.securityMfa.enroll.confirm.useMutation({
    onSuccess: async () => {
      toast.success(t("mfa.verified"));
      await utils.auth.me.invalidate();
      setStep("backup");
    },
    onError: (err) => toast.error(err.message || t("mfa.invalidLength")),
  });

  useEffect(() => { startMutation.mutate(); }, []);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (tokenInput.length !== 6) { toast.error(t("mfa.invalidLength")); return; }
    submitMfaVerification(tokenInput, confirmMutation.mutate);
  };

  const copySecret = () => {
    if (!secretData?.secret) return;
    navigator.clipboard.writeText(secretData.secret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const copyBackupCodes = () => {
    if (!secretData?.backupCodes) return;
    navigator.clipboard.writeText(secretData.backupCodes.join("\n"));
    setCopiedBackup(true);
    setTimeout(() => setCopiedBackup(false), 2000);
  };

  const downloadBackupCodes = () => {
    if (!secretData?.backupCodes) return;
    const url = URL.createObjectURL(new Blob([secretData.backupCodes.join("\r\n")], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = "coway-mfa-backup-codes.txt"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-xs text-slate-200 shadow-xl backdrop-blur-sm space-y-4">
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
        <ShieldCheck className="h-5 w-5 text-cyan-400" />
        <div>
          <h4 className="text-sm font-bold text-white">{t("mfa.title")}</h4>
          <p className="text-[11px] text-slate-400">{t("mfa.subtitle")}</p>
        </div>
      </div>

      {step === "loading" && (
        <div className="py-8 text-center text-slate-400 space-y-2">
          <KeyRound className="h-6 w-6 animate-pulse mx-auto text-cyan-400" />
          <p>{t("mfa.generating")}</p>
        </div>
      )}

      {step === "setup" && secretData && (
        <div className="space-y-3">
          <p className="text-slate-300 leading-relaxed text-center">{t("mfa.setupInstructions")}</p>
          {secretData.qrSvg && (
            <div className="space-y-1 text-center">
              <div className="font-semibold text-slate-200">{t("mfa.qrTitle")}</div>
              <p className="text-[11px] text-slate-400">{t("mfa.qrDesc")}</p>
              <div className="flex justify-center p-2">
                <img src={`data:image/svg+xml;utf8,${encodeURIComponent(secretData.qrSvg)}`} alt={t("mfa.qrAlt") || "MFA QR Code"} className="w-40 h-40 rounded-xl bg-white p-2 shadow-md" />
              </div>
            </div>
          )}
          <details className="rounded-xl border border-slate-800 bg-slate-950/70 p-2 text-[11px]">
            <summary className="cursor-pointer font-medium text-cyan-400 hover:text-cyan-300 select-none">
              {t("mfa.qrManualToggle") || "QR을 못 찍으면 키 직접 입력"}
            </summary>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800 pt-2">
              <span className="font-mono text-cyan-300 font-bold select-all break-all">{secretData.secret}</span>
              <button type="button" onClick={copySecret} className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:text-white shrink-0">
                {copiedSecret ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                <span>{copiedSecret ? t("mfa.copied") : t("mfa.copyKey")}</span>
              </button>
            </div>
          </details>

          <form onSubmit={handleVerify} className="flex gap-2 pt-1">
            <input
              type="text"
              maxLength={6}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-center font-mono text-base font-bold tracking-widest text-cyan-300 focus:border-cyan-500 focus:outline-none"
            />
            <Button type="submit" disabled={tokenInput.length !== 6 || confirmMutation.isPending} className="rounded-xl bg-cyan-600 px-4 py-2 font-bold text-white hover:bg-cyan-500 disabled:opacity-50">
              {confirmMutation.isPending ? t("mfa.verifying") : t("mfa.verifyBtn")}
            </Button>
          </form>
        </div>
      )}

      {step === "backup" && secretData && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-amber-400">
            <AlertTriangle className="h-4 w-4" />
            <span className="font-bold">{t("mfa.backupTitle")}</span>
          </div>
          <p className="text-slate-400">{t("mfa.backupDesc")}</p>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-mono text-[11px] text-amber-300">
            {secretData.backupCodes.map((code) => (
              <div key={code} className="rounded bg-slate-900 px-2 py-1 text-center select-all">{code}</div>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={copyBackupCodes} className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2 font-bold text-slate-200 hover:bg-slate-700">
              {copiedBackup ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>{copiedBackup ? t("mfa.copied") : t("mfa.copyCodes")}</span>
            </button>
            <button type="button" onClick={downloadBackupCodes} className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 py-2 font-bold text-slate-200 hover:bg-slate-700">
              <Download className="h-4 w-4" />
              <span>{t("mfa.recoveryDownloadTxt") || "다운로드 (.txt)"}</span>
            </button>
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-slate-300 py-1 select-none">
            <input type="checkbox" checked={backupSaved} onChange={(e) => setBackupSaved(e.target.checked)} className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-cyan-500 focus:ring-cyan-400" />
            <span className="text-[11px]">{t("mfa.recoverySavedConfirm") || "백업 코드를 안전한 곳에 저장했습니다."}</span>
          </label>
          <Button type="button" disabled={!backupSaved} onClick={() => { setStep("done"); onComplete?.(); }} className="w-full rounded-xl bg-emerald-600 py-2 font-bold text-white hover:bg-emerald-500 disabled:opacity-40">
            {t("mfa.completeBtn")}
          </Button>
        </div>
      )}

      {step === "done" && (
        <div className="py-4 text-center space-y-2">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400"><ShieldCheck className="h-6 w-6" /></div>
          <h5 className="font-bold text-white text-sm">{t("mfa.activatedTitle")}</h5>
          <p className="text-slate-400 text-[11px]">{t("mfa.activatedDesc")}</p>
        </div>
      )}
    </div>
  );
};
export default MfaSetup;
