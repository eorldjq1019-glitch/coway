/** @vitest-environment jsdom */
import React from "react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AdminPartnerContactMethodsCard } from "./AdminPartnerContactMethodsCard";

describe("AdminPartnerContactMethodsCard", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders 3 checkboxes", () => {
    const onChange = vi.fn();
    render(
      <AdminPartnerContactMethodsCard
        applyContactMethods={["전화", "문자 메시지", "카카오톡"]}
        onChangeContactMethods={onChange}
      />
    );
    expect(screen.getByLabelText("전화")).toBeDefined();
    expect(screen.getByLabelText("문자 메시지")).toBeDefined();
    expect(screen.getByLabelText("카카오톡")).toBeDefined();
  });

  it("blocks disabling the last enabled method and shows warning text", () => {
    const onChange = vi.fn();
    render(
      <AdminPartnerContactMethodsCard
        applyContactMethods={["카카오톡"]}
        onChangeContactMethods={onChange}
      />
    );
    const kakaoCheckbox = screen.getByLabelText("카카오톡");
    fireEvent.click(kakaoCheckbox);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeDefined();
    expect(screen.getByRole("alert").textContent).toContain("최소 1개");
  });

  it("calls onChange with fixed order when toggling", () => {
    const onChange = vi.fn();
    render(
      <AdminPartnerContactMethodsCard
        applyContactMethods={["카카오톡"]}
        onChangeContactMethods={onChange}
      />
    );
    const phoneCheckbox = screen.getByLabelText("전화");
    fireEvent.click(phoneCheckbox);
    expect(onChange).toHaveBeenCalledWith(["전화", "카카오톡"]);
  });
});
