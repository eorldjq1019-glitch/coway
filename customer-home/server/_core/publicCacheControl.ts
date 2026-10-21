export const PUBLIC_CACHEABLE = new Set([
  "products.published",
  "systemConfigs.public",
  "legal.get",
  "featureFlags.publicFlags",
  "pricingRules.get",
  "growthRules.public",
]);

export function publicCacheControl(
  paths?: readonly string[] | string[],
  type?: string,
  errorCount: number = 0
): string {
  const canCache =
    errorCount === 0 &&
    type === "query" &&
    Array.isArray(paths) &&
    paths.length > 0 &&
    paths.every((p) => PUBLIC_CACHEABLE.has(p));

  if (!canCache) return "no-store";
  if (paths.includes("products.published")) {
    return "public, s-maxage=5, stale-while-revalidate=10";
  }
  if (paths.includes("featureFlags.publicFlags")) {
    return "public, s-maxage=10, stale-while-revalidate=20";
  }
  return "public, s-maxage=60, stale-while-revalidate=300";
}
