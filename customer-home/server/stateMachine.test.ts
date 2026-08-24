import { describe, it, expect } from "vitest";
import {
  assertConsultationTransition,
  assertPartnerTransition,
  InvalidStateTransitionError,
  canTransition,
} from "./_core/stateMachine";

describe("State Machine Transition Engine", () => {
  it("allows valid transitions for consultation", () => {
    expect(() => assertConsultationTransition("new", "assigned")).not.toThrow();
    expect(() => assertConsultationTransition("assigned", "contacting")).not.toThrow();
    expect(() => assertConsultationTransition("contacting", "quoted")).not.toThrow();
    expect(() => assertConsultationTransition("quoted", "closed")).not.toThrow();
  });

  it("blocks illegal transition from closed to contacting", () => {
    expect(() => assertConsultationTransition("closed", "contacting")).toThrow(InvalidStateTransitionError);
  });

  it("checks canTransition correctly", () => {
    expect(canTransition("new", "assigned")).toBe(true);
    expect(canTransition("closed", "assigned")).toBe(false);
  });

  it("allows valid partner transitions", () => {
    expect(() => assertPartnerTransition("new", "reviewing")).not.toThrow();
    expect(() => assertPartnerTransition("reviewing", "accepted")).not.toThrow();
  });

  it("blocks illegal partner transition from new directly to accepted", () => {
    expect(() => assertPartnerTransition("new", "accepted")).toThrow(InvalidStateTransitionError);
  });
});
