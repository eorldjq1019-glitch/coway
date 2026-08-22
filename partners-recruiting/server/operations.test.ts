import { describe, expect, it } from "vitest";
import { getRoundRobinAssignee } from "./db";
import { defaultTemplates, getAutomationSchedule, leadPriorities, leadStatuses, renderMessageTemplate } from "./operations";

describe("operations automation preparation", () => {
  it("renders the lead name and the most specific consultation time", () => {
    expect(renderMessageTemplate("{{name}}님, {{time}}에 안내드립니다.", { name: "김코웨이", preferredTime: "오후 3시~6시", preferredTimeSlot: "오후 4시~5시" })).toBe("김코웨이님, 오후 4시~5시에 안내드립니다.");
  });

  it("falls back to the broad preferred time when a detail slot is unavailable", () => {
    expect(renderMessageTemplate("{{time}}", { name: "김코웨이", preferredTime: "평일", preferredTimeSlot: null })).toBe("평일");
  });

  it("prepares thank-you, reminder, and no-response messages on the expected schedule", () => {
    const now = new Date("2026-08-21T00:00:00.000Z");
    expect(getAutomationSchedule("thank_you", now).getTime()).toBe(now.getTime());
    expect(getAutomationSchedule("reminder", now).getTime()).toBe(now.getTime() + 60 * 60 * 1000);
    expect(getAutomationSchedule("no_response", now).getTime()).toBe(now.getTime() + 24 * 60 * 60 * 1000);
  });

  it("keeps expected lead statuses, priorities, and template keys available", () => {
    expect(leadStatuses).toContain("qualified");
    expect(leadPriorities).toContain("urgent");
    expect(defaultTemplates.map((template) => template.templateKey)).toEqual(["thank_you", "reminder", "no_response"]);
  });

  it("assigns new leads to active staff in a deterministic round-robin order", () => {
    expect(getRoundRobinAssignee([11, 18, 25], 0)).toBe(11);
    expect(getRoundRobinAssignee([11, 18, 25], 2)).toBe(25);
    expect(getRoundRobinAssignee([11, 18, 25], 4)).toBe(18);
    expect(getRoundRobinAssignee([], 0)).toBeNull();
  });
});
