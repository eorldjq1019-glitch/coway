export function fieldErrorsFromServer(
  invalidFields: unknown,
  knownFields: readonly string[]
): Record<string, string> {
  if (!Array.isArray(invalidFields)) {
    return {};
  }
  const knownSet = new Set(knownFields);
  const result: Record<string, string> = {};
  for (const item of invalidFields) {
    if (typeof item === "string" && knownSet.has(item)) {
      result[item] = "입력값을 확인해 주세요.";
    }
  }
  return result;
}
