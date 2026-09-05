export function hasLegalDocPlaceholders(contentMd?: string | null): boolean {
  if (!contentMd) return false;
  return /\{\{[A-Z0-9_]+\}\}/.test(contentMd);
}
