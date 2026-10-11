export interface AligoSendParams {
  apiKey: string;
  userId: string;
  from: string;
  to: string;
  text: string;
  msgType?: "SMS" | "LMS" | "MMS";
  testMode?: boolean;
}

export interface AligoSendDeps {
  fetch?: typeof globalThis.fetch;
}

export interface AligoResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

export function sanitizeAligoError(errStr: string, params: AligoSendParams): string {
  let sanitized = errStr || "";
  if (params.apiKey) {
    sanitized = sanitized.replaceAll(params.apiKey, "***");
  }
  sanitized = sanitized.replace(/\d{10,11}/g, "***");
  return sanitized;
}

export async function sendAligo(
  params: AligoSendParams,
  deps: AligoSendDeps = {}
): Promise<AligoResult> {
  const fetchFn = deps.fetch || globalThis.fetch;
  const cleanFrom = (params.from || "").replace(/\D/g, "");
  const cleanTo = (params.to || "").replace(/\D/g, "");

  const bodyParams = new URLSearchParams();
  bodyParams.set("key", params.apiKey);
  bodyParams.set("user_id", params.userId);
  bodyParams.set("sender", cleanFrom);
  bodyParams.set("receiver", cleanTo);
  bodyParams.set("msg", params.text);
  if (params.msgType) {
    bodyParams.set("msg_type", params.msgType);
  }
  if (params.testMode) {
    bodyParams.set("testmode_yn", "Y");
  }

  try {
    const res = await fetchFn("https://apis.aligo.in/send/", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: bodyParams.toString(),
    });

    if (!res.ok) {
      return {
        ok: false,
        error: sanitizeAligoError(`[HTTP_${res.status}] ${res.statusText || "발송 실패"}`, params),
      };
    }

    let data: any;
    try {
      data = await res.json();
    } catch {
      return {
        ok: false,
        error: "[UNEXPECTED_RESPONSE] 발송 결과를 확인할 수 없습니다",
      };
    }

    if (!data || typeof data !== "object") {
      return {
        ok: false,
        error: "[UNEXPECTED_RESPONSE] 발송 결과를 확인할 수 없습니다",
      };
    }

    const resultCodeNum = Number(data.result_code);
    const successCntNum = Number(data.success_cnt);
    const errorCntNum = Number(data.error_cnt);
    const msgId = data.msg_id;

    if (
      resultCodeNum === 1 &&
      successCntNum === 1 &&
      errorCntNum === 0 &&
      msgId !== undefined &&
      msgId !== null &&
      String(msgId).trim() !== ""
    ) {
      return {
        ok: true,
        messageId: String(msgId),
      };
    }

    if (data.result_code !== undefined && data.message !== undefined) {
      const rawErr = `[${data.result_code}] ${data.message}`;
      return {
        ok: false,
        error: sanitizeAligoError(rawErr, params),
      };
    }

    return {
      ok: false,
      error: "[UNEXPECTED_RESPONSE] 발송 결과를 확인할 수 없습니다",
    };
  } catch (err: any) {
    const rawMsg = err?.message || String(err) || "네트워크 오류";
    return {
      ok: false,
      error: sanitizeAligoError(`[NETWORK_ERROR] ${rawMsg}`, params),
    };
  }
}
