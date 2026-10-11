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
        error: `[${statusCode}] ${statusMessage}`,
      };
    }

    const regFailed = resBody?.groupInfo?.count?.registeredFailed ?? 0;
    const failedList = resBody?.failedMessageList ?? [];

    if (regFailed > 0 || failedList.length > 0) {
      const firstFail = failedList[0];
      const code = firstFail?.statusCode || firstFail?.errorCode || "SEND_FAILED";
      const msg = firstFail?.statusMessage || firstFail?.errorMessage || "발송 실패";
      return {
        ok: false,
        error: `[${code}] ${msg}`,
      };
    }

    const messageId =
      resBody?.messageList?.[0]?.messageId ||
      resBody?.groupInfo?.groupId ||
      "SUCCESS";

    return {
      ok: true,
      messageId,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: `[NETWORK_ERROR] ${err?.message || "네트워크 오류"}`,
    };
  }
}
