export function buildReferralUrl(
  origin: string,
  p: { code: string; source: string; medium: string; campaign: string },
): string {
  const params = new URLSearchParams({ rc: p.code, utm_source: p.source, utm_medium: p.medium });
  if (p.campaign) params.set("utm_campaign", p.campaign);
  return `${origin}/?${params.toString()}`;
}
