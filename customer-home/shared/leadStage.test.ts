import { describe, it, expect } from "vitest";
import { canTransition, assertTransition, InvalidStateTransitionError, LEAD_STAGES } from "./leadStage.js";

describe("leadStage state machine transitions", () => {
  it("allows won -> lost transition for customer cancellation", () => {
    expect(canTransition("won", "lost")).toBe(true);
    expect(() => assertTransition("won", "lost")).not.toThrow();
  });

  it("allows won -> on_hold and won -> submitted-to-hq", () => {
    expect(canTransition("won", "on_hold")).toBe(true);
    expect(canTransition("won", "submitted-to-hq")).toBe(true);
  });

  it("blocks invalid transitions from won to new or consulting directly", () => {
    expect(canTransition("won", "new")).toBe(false);
    expect(canTransition("won", "consulting")).toBe(false);
    expect(() => assertTransition("won", "new")).toThrow(InvalidStateTransitionError);
  });

  it("allows installed -> lost transition", () => {
    expect(canTransition("installed", "lost")).toBe(true);
    expect(() => assertTransition("installed", "lost")).not.toThrow();
  });

  it("allows same-stage noop transitions", () => {
    for (const stage of LEAD_STAGES) {
      expect(canTransition(stage, stage)).toBe(true);
      expect(() => assertTransition(stage, stage)).not.toThrow();
    }
  });
});
