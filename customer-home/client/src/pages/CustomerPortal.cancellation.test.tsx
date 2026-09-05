// @ts-ignore
import { JSDOM } from "../../../../partners-recruiting/node_modules/jsdom/lib/api.js";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
Object.defineProperty(dom.window.document, "oninput", { value: () => {}, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: dom.window.navigator, configurable: true });
["HTMLElement", "HTMLInputElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent", "KeyboardEvent"]
  .forEach((k) => { (globalThis as any)[k] = (dom.window as any)[k]; });

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, beforeAll } from "vitest";

let render: any, fireEvent: any, cleanup: any;
let PortalCustomerActions: any;

beforeAll(async () => {
  const rtl = await import("@testing-library/react");
  render = rtl.render;
  fireEvent = rtl.fireEvent;
  cleanup = rtl.cleanup;
  const mod = await import("../components/portal/PortalCustomerActions");
  PortalCustomerActions = mod.PortalCustomerActions;
});

beforeEach(() => {
  cleanup?.();
  document.body.innerHTML = "<div id='root'></div>";
});

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "portal.actionsTitle": "Customer Support & Rights",
        "portal.cancel": "Cancel Consultation",
        "portal.cancelRequested": "Cancellation Requested",
        "portal.cancelReasonPrompt": "Please select a cancellation reason.",
        "portal.cancelReasonSimple": "Change of mind",
        "portal.cancelReasonPrice": "Price burden",
        "portal.cancelReasonOtherProduct": "Chose another product",
        "portal.cancelReasonOther": "Other reason",
        "portal.cancelDetailPlaceholder": "Detail reason",
        "portal.cancelConfirm": "Request Cancellation",
        "portal.cancelSuccess": "Cancellation request submitted.",
        "portal.deletion": "Request Data Deletion",
        "portal.deletionNotice": "Data will be deleted within 10 days.",
        "portal.deletionReasonPlaceholder": "Deletion reason",
        "portal.deletionConfirm": "Submit Deletion",
        "portal.deletionSuccess": "Deletion request submitted.",
        "portal.deletionRequested": "Deletion requested (10 days)",
        "portal.close": "Close",
      };
      return dict[key] || key;
    },
  }),
}));

describe("CustomerPortal Cancellation & Deletion UI (M55-C)", () => {
  it("1. Renders Cancel and Deletion buttons in new consultation status", () => {
    const onCancel = vi.fn().mockResolvedValue({ success: true });
    const onDeletion = vi.fn().mockResolvedValue({ success: true });

    const { getByText } = render(
      <PortalCustomerActions
        token="token_1234567890123456"
        status="new"
        onCancel={onCancel}
        onDeletion={onDeletion}
      />
    );

    expect(getByText("Cancel Consultation")).toBeDefined();
    expect(getByText("Request Data Deletion")).toBeDefined();
  });

  it("2. Opens modal and submits cancellation with reason and details", async () => {
    const onCancel = vi.fn().mockResolvedValue({ success: true });
    const onDeletion = vi.fn().mockResolvedValue({ success: true });

    const { getByText, getByPlaceholderText } = render(
      <PortalCustomerActions
        token="token_1234567890123456"
        status="consulting"
        onCancel={onCancel}
        onDeletion={onDeletion}
      />
    );

    fireEvent.click(getByText("Cancel Consultation"));
    expect(getByText("Please select a cancellation reason.")).toBeDefined();

    const detailInput = getByPlaceholderText("Detail reason");
    fireEvent.change(detailInput, { target: { value: "Schedule conflict" } });

    fireEvent.click(getByText("Request Cancellation"));
    expect(onCancel).toHaveBeenCalledWith("simple_change_of_mind", "Schedule conflict");
  });

  it("3. Opens modal and submits data deletion request with 10-day notice", async () => {
    const onCancel = vi.fn().mockResolvedValue({ success: true });
    const onDeletion = vi.fn().mockResolvedValue({ success: true });

    const { getByText, getByPlaceholderText } = render(
      <PortalCustomerActions
        token="token_1234567890123456"
        status="new"
        onCancel={onCancel}
        onDeletion={onDeletion}
      />
    );

    fireEvent.click(getByText("Request Data Deletion"));
    expect(getByText("Data will be deleted within 10 days.")).toBeDefined();

    const reasonInput = getByPlaceholderText("Deletion reason");
    fireEvent.change(reasonInput, { target: { value: "No more contact" } });

    fireEvent.click(getByText("Submit Deletion"));
    expect(onDeletion).toHaveBeenCalledWith("No more contact");
  });

  it("4. Displays cancellation requested badge and hides cancel button when cancel_requested", () => {
    const { getByText, queryByText } = render(
      <PortalCustomerActions
        token="token_1234567890123456"
        status="cancel_requested"
        onCancel={vi.fn()}
        onDeletion={vi.fn()}
      />
    );

    expect(getByText("Cancellation Requested")).toBeDefined();
    expect(queryByText("Cancel Consultation")).toBeNull();
  });

  it("5. Displays deletion requested badge and hides deletion button when deletionRequestedAt", () => {
    const { getByText, queryByText } = render(
      <PortalCustomerActions
        token="token_1234567890123456"
        status="new"
        deletionRequestedAt={new Date()}
        onCancel={vi.fn()}
        onDeletion={vi.fn()}
      />
    );

    expect(getByText("Deletion requested (10 days)")).toBeDefined();
    expect(queryByText("Request Data Deletion")).toBeNull();
  });
});
