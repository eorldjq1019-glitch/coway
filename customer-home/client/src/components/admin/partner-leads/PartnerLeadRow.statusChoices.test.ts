import { describe, it, expect } from "vitest";
import { ROW_LEAD_STATUSES } from "./PartnerLeadRow";
import { leadStatuses } from "../../../../../server/db/partnerTypes";

describe("PartnerLeadRow status choices tests", () => {
  it("행 상태 select 옵션 배열이 서버 server/db/partnerTypes.ts:4 leadStatuses 5개와 일치한다", () => {
    expect(ROW_LEAD_STATUSES).toEqual(leadStatuses);
    expect(ROW_LEAD_STATUSES).toEqual(["new", "contacted", "qualified", "closed", "archived"]);
  });
});
