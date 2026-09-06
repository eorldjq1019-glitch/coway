// @ts-ignore
import { JSDOM } from "jsdom";
const dom = new JSDOM("<!doctype html><html><body><div id='root'></div></body></html>", { url: "http://localhost" });
for (const k of ["window", "document", "HTMLElement", "Element", "Node", "Event", "CustomEvent", "MouseEvent"]) {
  (globalThis as any)[k] = (dom.window as any)[k];
}

import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { PiiWatermark } from "./PiiWatermark";

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: any) => opts?.defaultValue || key,
  }),
}));

let mockAdminData: any = {
  name: "홍길동",
  openId: "admin-12345678",
  email: "hong@example.com",
};

vi.mock("@/lib/trpc", () => ({
  trpc: {
    admin: {
      me: {
        useQuery: () => ({ data: mockAdminData, isLoading: false }),
      },
    },
  },
}));

describe("PiiWatermark (HOTFIX14)", () => {
  beforeEach(() => {
    cleanup();
    document.body.innerHTML = "<div id='root'></div>";
  });

  it("워터마크에 사용자 이름과 ID 앞 6자 및 시각이 포함된다", () => {
    const { getByTestId } = render(<PiiWatermark />);
    const overlay = getByTestId("pii-watermark");
    expect(overlay).toBeDefined();

    expect(overlay.style.pointerEvents).toBe("none");

    const items = overlay.querySelectorAll(".pii-watermark-item");
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].textContent).toContain("홍길동");
    expect(items[0].textContent).toContain("admin-");
    expect(items[0].textContent).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
  });

  it("pointer-events: none 으로 설정되어 화면 조작을 막지 않는다", () => {
    const { getByTestId } = render(<PiiWatermark />);
    const overlay = getByTestId("pii-watermark");
    expect(overlay.getAttribute("style")).toContain("pointer-events: none");
  });
});
