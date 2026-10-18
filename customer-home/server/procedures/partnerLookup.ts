import { z } from "zod";
import { firebaseAgentProcedure } from "../_core/trpc.js";
import { listReferralCodes } from "../db.js";
import { searchPartnerRows, type PartnerSearchRow } from "../../shared/partnerSearch.js";

import { resolveBranchScope } from "../leadAccessHelpers.js";

/**
 * 수기등록 화면에서 추천인 파트너를 이름 또는 코드로 찾는다.
 * 상담원이 쓰는 화면이므로 상담원 등급까지 허용한다.
 *
 * 라우터가 아니라 프로시저 하나라서 `server/routers/` 밖에 둔다.
 * 그 폴더의 파일은 전부 routers.ts에 등록된 라우터여야 한다(하네스 게이트).
 */
export const searchPartners = firebaseAgentProcedure
  .input(z.object({ query: z.string().trim().min(0).max(40), includeDisabled: z.boolean().optional() }))
  .query(async ({ input, ctx }) => {
    const scope = resolveBranchScope(ctx.user);
    const codes = scope.kind === "only"
      ? await listReferralCodes([scope.branchId])
      : await listReferralCodes();
    const rows: PartnerSearchRow[] = codes.map((c) => {
      const raw = c as { ownerName?: string | null; partnerName?: string | null };
      return {
        code: c.code,
        ownerName: raw.ownerName ?? raw.partnerName ?? null,
        label: c.label ?? null,
        enabled: c.enabled !== false,
      };
    });
    return searchPartnerRows(rows, input.query, { includeDisabled: input.includeDisabled });
  });
