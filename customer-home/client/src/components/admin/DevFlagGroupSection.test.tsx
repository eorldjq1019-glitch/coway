/** @vitest-environment jsdom */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import React from "react";
(globalThis as any).React = React;

import { DevFlagGroupSection } from "./DevFlagGroupSection";

const A = {
  key: "a",
  name: "고객 데이터 엑셀 받기",
  description: "엑셀설명",
  category: "SYSTEM",
  targetScope: "ADMIN_ONLY",
  isEnabled: true,
};
const B = {
  key: "b",
  name: "상담원 문자 발송",
  description: "문자설명",
  category: "SYSTEM",
  targetScope: "ADMIN_ONLY",
  isEnabled: false,
};

const GROUP = { category: "SYSTEM", label: "시스템", flags: [A, B] };

describe("FLAGBULK1 DevFlagGroupSection", () => {
  afterEach(cleanup);

  it("shows count and on-count in the title", () => {
    render(
      <DevFlagGroupSection
        group={GROUP}
        collapsed={false}
        compact={false}
        isEmergencyActive={false}
        pending={false}
        onToggleCollapse={vi.fn()}
        onToggleFlag={vi.fn()}
        onToggleGroup={vi.fn()}
      />
    );
    expect(screen.getByText(/2개 · 켜짐 1/)).toBeTruthy();
  });

  it("group switch asks to turn all on when not all on", () => {
    const onToggleGroup = vi.fn();
    render(
      <DevFlagGroupSection
        group={GROUP}
        collapsed={false}
        compact={false}
        isEmergencyActive={false}
        pending={false}
        onToggleCollapse={vi.fn()}
        onToggleFlag={vi.fn()}
        onToggleGroup={onToggleGroup}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "시스템 전체 켜기" }));
    expect(onToggleGroup).toHaveBeenCalledTimes(1);
    expect(onToggleGroup).toHaveBeenCalledWith(true);
  });

  it("group switch asks to turn all off when all on", () => {
    const onToggleGroup = vi.fn();
    const allOnGroup = { category: "SYSTEM", label: "시스템", flags: [A, { ...B, isEnabled: true }] };
    render(
      <DevFlagGroupSection
        group={allOnGroup}
        collapsed={false}
        compact={false}
        isEmergencyActive={false}
        pending={false}
        onToggleCollapse={vi.fn()}
        onToggleFlag={vi.fn()}
        onToggleGroup={onToggleGroup}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "시스템 전체 끄기" }));
    expect(onToggleGroup).toHaveBeenCalledWith(false);
  });

  it("collapsed hides cards and header reports aria-expanded false", () => {
    const onToggleCollapse = vi.fn();
    render(
      <DevFlagGroupSection
        group={GROUP}
        collapsed={true}
        compact={false}
        isEmergencyActive={false}
        pending={false}
        onToggleCollapse={onToggleCollapse}
        onToggleFlag={vi.fn()}
        onToggleGroup={vi.fn()}
      />
    );
    expect(screen.queryByText("고객 데이터 엑셀 받기")).toBeNull();
    const btn = screen.getByRole("button", { name: /시스템 2개/, expanded: false });
    fireEvent.click(btn);
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);
  });

  it("compact hides descriptions until 설명 보기", () => {
    render(
      <DevFlagGroupSection
        group={GROUP}
        collapsed={false}
        compact={true}
        isEmergencyActive={false}
        pending={false}
        onToggleCollapse={vi.fn()}
        onToggleFlag={vi.fn()}
        onToggleGroup={vi.fn()}
      />
    );
    expect(screen.queryByText("엑셀설명")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "설명 보기" })[0]);
    expect(screen.getByText("엑셀설명")).toBeTruthy();
  });

  it("emergency disables group switch", () => {
    render(
      <DevFlagGroupSection
        group={GROUP}
        collapsed={false}
        compact={false}
        isEmergencyActive={true}
        pending={false}
        onToggleCollapse={vi.fn()}
        onToggleFlag={vi.fn()}
        onToggleGroup={vi.fn()}
      />
    );
    expect(screen.getByRole("button", { name: /시스템 전체/ }).hasAttribute("disabled")).toBe(true);
  });
});
