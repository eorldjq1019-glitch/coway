import { TRPCError } from "@trpc/server";
import { captureServerError } from "./_core/monitoring.js";

export type ContactMethod = "전화" | "문자 메시지" | "카카오톡";
export const DEFAULT_CONTACT_METHODS: readonly ContactMethod[] = ["전화", "문자 메시지", "카카오톡"];

export async function readEnabledContactMethods(
  getSettingFn: (key: string) => Promise<string | undefined>
): Promise<ContactMethod[]> {
  try {
    const raw = await getSettingFn("applyContactMethods");
    if (!raw) return [...DEFAULT_CONTACT_METHODS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [...DEFAULT_CONTACT_METHODS];
    const filtered = DEFAULT_CONTACT_METHODS.filter((m) => parsed.includes(m));
    return filtered.length > 0 ? filtered : [...DEFAULT_CONTACT_METHODS];
  } catch (err) {
    await captureServerError(err, { stage: "applyContactMethods.read" });
    return [...DEFAULT_CONTACT_METHODS];
  }
}

export async function assertContactMethodEnabled(
  method: string,
  getSettingFn: (key: string) => Promise<string | undefined>
): Promise<void> {
  let enabled: ContactMethod[];
  try {
    enabled = await readEnabledContactMethods(getSettingFn);
  } catch {
    return; // fail-open
  }

  if (!enabled.includes(method as ContactMethod)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "선택할 수 없는 연락 방법입니다. 다시 선택해 주세요.",
    });
  }
}
