import { describe, it, expect } from "vitest";
import { LEAD_STAGES } from "../../../../shared/leadStage";
import { kanbanColumnOf } from "./kanbanColumn";

const COLS = ["new", "remote-request", "consulting", "installation_review", "won", "lost"];

describe("kanbanColumnOf", () => {
  it("13개 LEAD_STAGES 전부 6칸 중 하나로 간다", () => {
    expect(LEAD_STAGES.length).toBe(13);
    for (const s of LEAD_STAGES) expect(COLS).toContain(kanbanColumnOf(s));
  });
  it.each([
    ["new", "new"], ["qualified", "new"], ["remote-request", "remote-request"],
    ["consulting", "consulting"], ["quote_sent", "consulting"],
    ["installation_review", "installation_review"], ["submitted-to-hq", "installation_review"], ["hq-review", "installation_review"], ["contract-sent", "installation_review"], ["install-scheduled", "installation_review"],
    ["won", "won"], ["installed", "won"], ["lost", "lost"], ["on_hold", "lost"], ["expired", "lost"],
  ])("%s → %s", (s, c) => expect(kanbanColumnOf(s)).toBe(c));
  it("없음·모르는 값 → new", () => {
    expect(kanbanColumnOf(null)).toBe("new");
    expect(kanbanColumnOf(undefined)).toBe("new");
    expect(kanbanColumnOf("weird")).toBe("new");
  });
});
