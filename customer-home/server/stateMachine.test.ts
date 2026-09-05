import { describe, it, expect } from "vitest";
import {
  assertTransition,
  canTransition,
  InvalidStateTransitionError,
} from "../shared/leadStage";

describe("State Machine Transition Engine (M47 / shared/leadStage.ts)", () => {
  it("allows valid transitions for consultation lead stages", () => {
    expect(() => assertTransition("new", "consulting")).not.toThrow();
    expect(() => assertTransition("consulting", "quote_sent")).not.toThrow();
    expect(() => assertTransition("quote_sent", "won")).not.toThrow();
    expect(() => assertTransition("won", "contract-sent")).not.toThrow();
  });

  it("blocks illegal transition from installed to consulting", () => {
    expect(() => assertTransition("installed", "consulting")).toThrow(InvalidStateTransitionError);
  });

  it("checks canTransition correctly", () => {
    expect(canTransition("new", "consulting")).toBe(true);
    expect(canTransition("installed", "new")).toBe(false);
  });
});
