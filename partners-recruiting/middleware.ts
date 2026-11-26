import { apexRedirectResponse } from "./server/apexRedirect";

// APEXHSTS1: Vercel 라우팅 미들웨어. 루트·www 만 응답을 돌려주고, 나머지는 undefined 로 그대로 통과한다.
export default function middleware(request: Request): Response | undefined {
  return apexRedirectResponse(request.url);
}
