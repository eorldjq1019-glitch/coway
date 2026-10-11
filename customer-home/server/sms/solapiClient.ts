import crypto from "node:crypto";

export interface SolapiSendParams {
  apiKey: string;
  apiSecret: string;
  from: string;
  to: string;
  text: string;
}

export interface SolapiSendDeps {
  fetch?: typeof globalThis.fetch;
  now?: () => Date;
  salt?: () => string;
}

export interface SolapiResult {
  ok: boolean;
  messageId?: string;
  error?: string;
}

export function sanitizeError(errStr: string, params: SolapiSendParams): string {
  let sanitized = errStr || "";
  if (params.apiKey) {
    sanitized = sanitized.replaceAll(params.apiKey, "***");
  }
  if (params.apiSecret) {
    sanitized = sanitized.replaceAll(params.apiSecret, "***");
  }
  sanitized = sanitized.replace(/\d{10,11}/g, "***");
  return sanitized;
}

export function generateSolapiAuthHeader(
  apiKey: string,
  apiSecret: string,
  dateStr: string,
  saltStr: string
): string {
  const hmac = crypto.createHmac("sha256", apiSecret);
  hmac.update(dateStr + saltStr);
  const signature = hmac.digest("hex");
  return `HMAC-SHA256 apiKey=${apiKey}, date=${dateStr}, salt=${saltStr}, signature=${signature}`;
}

export async function sendSolapi(
  params: SolapiSendParams,
  deps: SolapiSendDeps = {}
): Promise<SolapiResult> {
  const fetchFn = deps.fetch || globalThis.fetch;
  const getNow = deps.now || (() => new Date());
  const getSalt = deps.salt || (() => crypto.randomBytes(16).toString("hex"));

  const nowIso = getNow().toISOString();
  const salt = getSalt();
  const authHeader = generateSolapiAuthHeader(
    params.apiKey,
    params.apiSecret,
    nowIso,
    salt
  );

  const cleanTo = params.to.replace(/\D/g, "");
  const cleanFrom = params.from.replace(/\D/g, "");

  try {
    const response = await fetchFn(
      "https://api.solapi.com/messages/v4/send-many/detail",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authHeader,
        },
        body: JSON.stringify({
          messages: [
            {
              to: cleanTo,
              from: cleanFrom,
              text: params.text,
            },
          ],
          showMessageList: true,
        }),
      }
    );

    let resBody: any = null;
    try {
      resBody = await response.json();
    } catch {
      // ignore json parse error
    }

    if (!response.ok) {
      const statusCode = resBody?.statusCode || response.status;
      const statusMessage =
        resBody?.statusMessage || response.statusText || "HTTP_ERROR";
      return {
        ok: false,
        error: sanitizeError(`[${statusCode}] ${statusMessage}`, params),
      };
    }

    const regFailed = resBody?.groupInfo?.count?.registeredFailed;
    const failedList = resBody?.failedMessageList;
    const messageId = resBody?.messageList?.[0]?.messageId;

    if (
      typeof regFailed === "number" &&
      regFailed === 0 &&
      Array.isArray(failedList) &&
      failedList.length === 0 &&
      typeof messageId === "string" &&
      messageId.trim() !== ""
    ) {
      return {
        ok: true,
        messageId: messageId.trim(),
      };
    }

    if (Array.isArray(failedList) && failedList.length > 0) {
      const firstFail = failedList[0];
      const code = firstFail?.statusCode || firstFail?.errorCode || "SEND_FAILED";
      const msg = firstFail?.statusMessage || firstFail?.errorMessage || "발송 실패";
      return {
        ok: false,
        error: sanitizeError(`[${code}] ${msg}`, params),
      };
    }

    return {
      ok: false,
      error: sanitizeError(
        "[UNEXPECTED_RESPONSE] 발송 결과를 확인할 수 없습니다",
        params
      ),
    };
  } catch (err: any) {
    return {
      ok: false,
      error: sanitizeError(
        `[NETWORK_ERROR] ${err?.message || "네트워크 오류"}`,
        params
      ),
    };
  }
}
