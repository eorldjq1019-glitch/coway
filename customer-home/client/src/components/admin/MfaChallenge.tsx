import React, { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";
import { ShieldAlert, KeyRound, ArrowRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export interface MfaChallengeProps {
  onSuccess?: () => void;
  onLogout?: () => void;
}

export function MfaChallenge({ onSuccess, onLogout }: MfaChallengeProps) {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  const [isBackupMode, setIsBackupMode] = useState(false);

  const utils = trpc.useUtils();
  const verifyMutation = trpc.securityMfa.challenge.verify.useMutation({
    onSuccess: async () => {
      toast.success(t("mfa.verified"));
      await utils.auth.me.invalidate();
      onSuccess?.();
    },
    onError: (err) => {
      toast.error(err.message || t("mfa.invalidLength"));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    verifyMutation.mutate({ token: code.trim() });
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-xs text-slate-200 shadow-2xl backdrop-blur-md space-y-4 max-w-sm mx-auto">
      <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
        <ShieldAlert className="h-5 w-5 text-amber-400" />
        <div>
          <h4 className="text-sm font-bold text-white">{t("mfa.title")}</h4>
          <p className="text-[11px] text-slate-400">{t("mfa.subtitle")}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <p className="text-slate-300 leading-relaxed">
          {isBackupMode ? t("mfa.backupDesc") : t("mfa.setupInstructions")}
        </p>

        <div>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={isBackupMode ? "4B2A-91C0" : "000000"}
            maxLength={isBackupMode ? 10 : 6}
            className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2.5 text-center font-mono text-lg font-bold tracking-widest text-cyan-300 focus:border-cyan-500 focus:outline-none"
            autoFocus
          />
        </div>

        <Button
          type="submit"
          disabled={verifyMutation.isPending || code.length < 6}
          className="w-full rounded-xl bg-cyan-600 py-2.5 font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          {verifyMutation.isPending ? t("mfa.verifying") : t("mfa.verifyBtn")}
          <ArrowRight className="ml-1.5 h-4 w-4" />
        </Button>
      </form>

      <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px]">
        <button
          type="button"
          onClick={() => {
            setIsBackupMode(!isBackupMode);
            setCode("");
          }}
          className="text-cyan-400 hover:underline flex items-center gap-1"
        >
          <KeyRound className="h-3 w-3" />
          {isBackupMode ? t("mfa.title") : t("mfa.backupTitle")}
        </button>

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="text-slate-400 hover:text-slate-200"
          >
            {t("mfa.logout")}
          </button>
        )}
      </div>
    </div>
  );
}
export default MfaChallenge;
