import { LEAD_STAGE_LABELS } from "@shared/leadStage";

export const FRIENDLY_FALLBACK_MESSAGE =
  "요청을 처리하지 못했어요. 잠시 후 다시 시도하고, 계속되면 관리자에게 알려 주세요.";

/**
 * Transforms error messages into user-friendly messages for the admin interface:
 * 1. Removes leading '[EnglishName] ' prefix
 * 2. If the remaining message contains no Korean characters, returns fallback message
 * 3. Replaces quoted English lead stage codes ('won', 'lost', etc.) with their Korean labels
 */
export function toFriendlyMessage(msg: string): string {
  if (!msg || typeof msg !== "string") {
    return "";
  }

  // ① 맨 앞 [영문이름] 접두어 제거
  let cleaned = msg.replace(/^\[[A-Za-z0-9_ -]+\]\s*/, "");

  // ② 남은 문장에 한글이 하나도 없으면 대체 문구
  if (!/[가-힣]/.test(cleaned)) {
    return FRIENDLY_FALLBACK_MESSAGE;
  }

  // ③ 한글 문장 속 따옴표로 감싼 단계 영문 코드('won' 등)는 한글 라벨로
  for (const [code, label] of Object.entries(LEAD_STAGE_LABELS)) {
    cleaned = cleaned
      .replaceAll(`'${code}'`, `'${label}'`)
      .replaceAll(`"${code}"`, `"${label}"`)
      .replaceAll(`\`${code}\``, `'${label}'`);
  }

  return cleaned;
}
