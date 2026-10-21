import { describe, it, expect } from "vitest";
import { canTransition, canStatusTransition, canLeadStageTransition } from "./consultationTransitions.js";

describe("consultationTransitions", () => {
  it("allows won -> lost leadStage transition", () => {
    expect(canLeadStageTransition("won", "lost")).toBe(true);
    expect(canTransition("won", "lost")).toBe(true);
  });

  it("allows scheduled -> cancelled status transition", () => {
    expect(canStatusTransition("scheduled", "cancelled")).toBe(true);
  });

  it("blocks won -> new or won -> consulting", () => {
    expect(canTransition("won", "new")).toBe(false);
    expect(canTransition("won", "consulting")).toBe(false);
  });

  it("handles empty or null stages safely", () => {
    expect(canTransition("", "")).toBe(false);
    expect(canStatusTransition("", "")).toBe(false);
  });
});
