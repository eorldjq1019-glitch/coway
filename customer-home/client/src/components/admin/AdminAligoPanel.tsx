import React, { useState, useEffect } from "react";
import { Save } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { ADMIN_STATE_TEXT } from "@/lib/adminStateText";
import { Switch } from "@/components/ui/switch";

export function AdminAligoPanel() {
  const configsQuery = trpc.systemConfigs.list.useQuery();
  const saveMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success(ADMIN_STATE_TEXT.aligoSaveSuccessToast);
      setApiKey("");
      configsQuery.refetch();
    },
    onError: (err) => toast.error(err.message || ADMIN_STATE_TEXT.aligoSaveFailToast),
  });

  const saveProviderMutation = trpc.systemConfigs.save.useMutation({
    onSuccess: () => {
      toast.success(ADMIN_STATE_TEXT.smsProviderSavedToast);
      configsQuery.refetch();
    },
    onError: (err) => toast.error(err.message || ADMIN_STATE_TEXT.smsProviderSaveFailToast),
  });

  const [apiKey, setApiKey] = useState("");
  const [userId, setUserId] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [optOutNumber, setOptOutNumber] = useState("");
  const [testMode, setTestMode] = useState(false);
  const [maskedApiKey, setMaskedApiKey] = useState<string | null>(null);
  const [provider, setProvider] = useState<"solapi" | "aligo">("solapi");

  useEffect(() => {
    if (!configsQuery.data) return;
    const aligoCfg = configsQuery.data.find((c) => c.key === "aligo_sms")?.valueJson as any;
    if (aligoCfg) {
      if (aligoCfg.apiKeyMasked) setMaskedApiKey(String(aligoCfg.apiKeyMasked));
      if (aligoCfg.userId) setUserId(String(aligoCfg.userId));
      if (aligoCfg.senderPhone) setSenderPhone(String(aligoCfg.senderPhone));
      if (aligoCfg.optOutNumber) setOptOutNumber(String(aligoCfg.optOutNumber));
      setTestMode(aligoCfg.testMode === true);
    }
    const provCfg = configsQuery.data.find((c) => c.key === "sms_provider")?.valueJson as any;
    if (provCfg && (provCfg.provider === "aligo" || provCfg.provider === "solapi")) {
      setProvider(provCfg.provider);
    }
  }, [configsQuery.data]);

  const handleSaveAligo = () => {
    if (configsQuery.isLoading) return;
    saveMutation.mutate({
      key: "aligo_sms",
      valueJson: {
        apiKey,
        userId: userId.trim(),
        senderPhone: senderPhone.trim(),
        optOutNumber: optOutNumber.trim(),
        testMode,
      },
      isSecret: 1,
    });
  };

  const handleSelectProvider = (newProvider: "solapi" | "aligo") => {
    const credKey = newProvider === "aligo" ? "aligo_sms" : "solapi_sms";
    const cred = configsQuery.data?.find((c) => c.key === credKey)?.valueJson as any;
    if (!cred?.apiKeyMasked) return void toast.error(ADMIN_STATE_TEXT.smsProviderNoKey);
    const prev = provider;
    setProvider(newProvider);
    saveProviderMutation.mutate({
      key: "sms_provider",
      valueJson: { provider: newProvider },
      isSecret: 0,
    }, { onError: () => setProvider(prev) });
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "6px 10px", border: "1px solid #d1d5db", borderRadius: "4px",
    fontSize: "12px", fontFamily: "monospace", background: "var(--admin-card)", color: "var(--admin-text-main, #1c2a22)",
  };
  const labelStyle: React.CSSProperties = {
    display: "block", fontSize: "11px", fontWeight: 600, marginBottom: "4px", color: "var(--admin-text-muted)",
  };

  return (
    <div style={{ background: "var(--admin-card, #ffffff)", padding: "20px", borderRadius: "10px", border: "1px solid var(--admin-card-border)", marginBottom: "20px", color: "var(--admin-text-main, #1c2a22)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <h3 style={{ fontSize: "15px", fontWeight: 700, margin: 0, color: "var(--admin-text-main, #1c2a22)" }}>{ADMIN_STATE_TEXT.aligoPanelTitle}</h3>
          <span style={{ background: "var(--admin-danger-soft)", color: "var(--admin-danger-text)", padding: "2px 8px", borderRadius: "12px", fontSize: "10px", fontWeight: 700 }}>Write-Only</span>
        </div>
        <button
          onClick={handleSaveAligo}
          disabled={saveMutation.isPending || configsQuery.isLoading}
          style={{
            display: "flex", alignItems: "center", gap: "5px", background: "var(--admin-accent)", color: "var(--admin-on-accent)",
            border: "none", padding: "6px 14px", borderRadius: "6px", fontSize: "12px", fontWeight: 600,
            cursor: saveMutation.isPending || configsQuery.isLoading ? "not-allowed" : "pointer", opacity: configsQuery.isLoading ? 0.6 : 1,
          }}
        >
          <Save size={13} /> {saveMutation.isPending ? ADMIN_STATE_TEXT.saving : ADMIN_STATE_TEXT.aligoSaveBtn}
        </button>
      </div>

      <p style={{ fontSize: "12px", color: "var(--admin-text-muted, #5b6b60)", margin: "0 0 14px 0", lineHeight: 1.4 }}>{ADMIN_STATE_TEXT.aligoPanelNotice}</p>

      <div style={{ marginBottom: "16px", padding: "10px", background: "var(--admin-bg)", borderRadius: "6px" }}>
        <div style={{ fontSize: "12px", fontWeight: 700, marginBottom: "8px" }}>{ADMIN_STATE_TEXT.smsProviderSectionTitle}</div>
        <div style={{ display: "flex", gap: "16px" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", cursor: "pointer" }}>
            <input type="radio" name="smsProvider" value="solapi" checked={provider === "solapi"} onChange={() => handleSelectProvider("solapi")} disabled={saveProviderMutation.isPending} />
            {ADMIN_STATE_TEXT.smsProviderSolapiLabel}
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", cursor: "pointer" }}>
            <input type="radio" name="smsProvider" value="aligo" checked={provider === "aligo"} onChange={() => handleSelectProvider("aligo")} disabled={saveProviderMutation.isPending} />
            {ADMIN_STATE_TEXT.smsProviderAligoLabel}
          </label>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
        <div>
          <label style={labelStyle}>
            {ADMIN_STATE_TEXT.aligoApiKeyLabel}{" "}
            {maskedApiKey && <span style={{ fontFamily: "monospace", fontSize: "10px", background: "var(--admin-bg)", padding: "1px 4px", borderRadius: "3px" }}>({maskedApiKey})</span>}
          </label>
          <input
            type="password"
            name="aligo-api-key"
            autoComplete="new-password"
            placeholder={ADMIN_STATE_TEXT.aligoSecretPlaceholder}
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={labelStyle}>{ADMIN_STATE_TEXT.aligoUserIdLabel}</label>
          <input type="text" placeholder={ADMIN_STATE_TEXT.aligoUserIdPlaceholder} value={userId} onChange={(e) => setUserId(e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>{ADMIN_STATE_TEXT.aligoSenderPhoneLabel}</label>
          <input type="text" placeholder={ADMIN_STATE_TEXT.aligoSenderPhonePlaceholder} value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} style={inputStyle} />
          <span style={{ display: "block", fontSize: "10px", color: "var(--admin-text-muted)", marginTop: "4px" }}>{ADMIN_STATE_TEXT.aligoSenderPhoneHelp}</span>
        </div>
        <div>
          <label style={labelStyle}>{ADMIN_STATE_TEXT.smsOptOutLabel}</label>
          <input type="text" placeholder={ADMIN_STATE_TEXT.smsOptOutPlaceholder} value={optOutNumber} onChange={(e) => setOptOutNumber(e.target.value)} style={inputStyle} />
        </div>
      </div>

      <div style={{ marginTop: "16px", paddingTop: "14px", borderTop: "1px solid var(--admin-card-border)", display: "flex", flexDirection: "column", gap: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <span style={{ fontSize: "12px", fontWeight: 600 }}>{ADMIN_STATE_TEXT.aligoTestModeLabel}</span>
            <span style={{ display: "block", fontSize: "11px", color: "var(--admin-text-muted)" }}>{ADMIN_STATE_TEXT.aligoTestModeNotice}</span>
          </div>
          <Switch checked={testMode} onCheckedChange={setTestMode} />
        </div>
        <span style={{ fontSize: "11px", color: "var(--admin-text-muted)" }}>{ADMIN_STATE_TEXT.smsTestModeHint}</span>
      </div>
    </div>
  );
}
