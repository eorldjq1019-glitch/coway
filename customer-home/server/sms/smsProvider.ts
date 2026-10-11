import { getSystemConfig } from "../db/admin.systemConfig.js";
import { sendSolapi, type SolapiSendDeps } from "./solapiClient.js";
import { sendAligo, type AligoSendDeps } from "./aligoClient.js";
import { estimateCost } from "./smsPolicy.js";

export type SmsProviderType = "solapi" | "aligo";

export interface SmsProviderCreds {
  apiKey?: string;
  apiSecret?: string;
  userId?: string;
  senderPhone?: string;
  optOutNumber?: string;
}

export interface SmsProviderConfig {
  provider: SmsProviderType;
  senderPhone?: string;
  optOutNumber?: string;
  ready: boolean;
  testMode?: boolean;
  creds: SmsProviderCreds;
}

export interface SmsSendDeps extends SolapiSendDeps, AligoSendDeps {
  now?: () => Date;
}

export interface ProviderSendResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

export async function loadSmsProviderConfig(): Promise<SmsProviderConfig> {
  let provider: SmsProviderType = "solapi";
  try {
    const provConfig = await getSystemConfig("sms_provider");
    const val = (provConfig?.valueJson || {}) as { provider?: string };
    if (val.provider === "aligo") {
      provider = "aligo";
    }
  } catch {
    provider = "solapi";
  }

  if (provider === "aligo") {
    let creds: SmsProviderCreds = {};
    let isTestMode = false;
    try {
      const aligoConfig = await getSystemConfig("aligo_sms");
      const valJson = (aligoConfig?.valueJson || {}) as any;
      creds = valJson as SmsProviderCreds;
      isTestMode = valJson.testMode === true;
    } catch {
      creds = {};
    }

    const ready = Boolean(
      creds.apiKey?.trim() &&
        creds.userId?.trim() &&
        creds.senderPhone?.trim()
    );

    return {
      provider: "aligo",
      senderPhone: creds.senderPhone?.trim(),
      optOutNumber: creds.optOutNumber?.trim(),
      ready,
      testMode: isTestMode,
      creds,
    };
  }

  let creds: SmsProviderCreds = {};
  try {
    const solapiConfig = await getSystemConfig("solapi_sms");
    creds = (solapiConfig?.valueJson || {}) as SmsProviderCreds;
  } catch {
    creds = {};
  }

  const ready = Boolean(
    creds.apiKey?.trim() &&
      creds.apiSecret?.trim() &&
      creds.senderPhone?.trim()
  );

  return {
    provider: "solapi",
    senderPhone: creds.senderPhone?.trim(),
    optOutNumber: creds.optOutNumber?.trim(),
    ready,
    testMode: false,
    creds,
  };
}

export async function sendViaProvider(
  cfg: SmsProviderConfig,
  params: { to: string; text: string; testMode?: boolean },
  deps: SmsSendDeps = {}
): Promise<ProviderSendResult> {
  const from = cfg.senderPhone || "";
  const effectiveTestMode = params.testMode !== undefined ? params.testMode : cfg.testMode;
  if (cfg.provider === "aligo") {
    const cost = estimateCost(params.text, "aligo");
    return sendAligo(
      {
        apiKey: cfg.creds.apiKey || "",
        userId: cfg.creds.userId || "",
        from,
        to: params.to,
        text: params.text,
        msgType: cost.type,
        testMode: effectiveTestMode,
      },
      deps
    );
  }

  return sendSolapi(
    {
      apiKey: cfg.creds.apiKey || "",
      apiSecret: cfg.creds.apiSecret || "",
      from,
      to: params.to,
      text: params.text,
    },
    deps
  );
}
