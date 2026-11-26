// APEXHSTS1: 루트·www 주소를 good. 으로 308 이동하면서 HSTS preload 헤더를 붙인다.
// vercel.json redirects 는 headers 규칙보다 먼저 끝나 HSTS 를 붙이지 못해 미들웨어에서 처리한다.
export const APEX_REDIRECT_HOSTS: readonly string[] = ["cowaygoodlife.kr", "www.cowaygoodlife.kr"];
export const APEX_TARGET_ORIGIN = "https://good.cowaygoodlife.kr";
export const APEX_HSTS_VALUE = "max-age=31536000; includeSubDomains; preload";

export function apexRedirectResponse(requestUrl: string): Response | undefined {
  const url = new URL(requestUrl);
  if (!APEX_REDIRECT_HOSTS.includes(url.hostname)) return undefined;
  return new Response(null, {
    status: 308,
    headers: {
      Location: `${APEX_TARGET_ORIGIN}${url.pathname}${url.search}`,
      "Strict-Transport-Security": APEX_HSTS_VALUE,
    },
  });
}
