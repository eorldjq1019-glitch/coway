export function hasLegalDocPlaceholders(contentMd?: string | null): boolean {
  if (!contentMd) return false;
  return /\{\{[^{}]*\}\}/.test(contentMd);
}
