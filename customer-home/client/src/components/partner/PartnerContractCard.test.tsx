// @vitest-environment jsdom
import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PartnerContractCard } from "./PartnerContractCard";

describe("PartnerContractCard", () => {
  it("status 'none' 이면 카드 숨김", () => {
    const { container } = render(
      <PartnerContractCard
        contract={{
          status: "none",
          url: null,
          signedAt: null,
        }}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it("status 'sent' 이고 url 이 https 면 '계약서 서명하기' 버튼 노출", () => {
    render(
      <PartnerContractCard
        contract={{
          status: "sent",
          url: "https://contract.external.com/sign/123",
          signedAt: null,
        }}
      />
    );

    const btn = screen.getByText(/계약서 서명하기/);
    expect(btn).toBeDefined();
    expect(btn.getAttribute("href")).toBe("https://contract.external.com/sign/123");
    expect(btn.getAttribute("target")).toBe("_blank");
  });

  it("status 'signed' 면 '계약 완료 · {서명일}' 노출", () => {
    render(
      <PartnerContractCard
        contract={{
          status: "signed",
          url: null,
          signedAt: "2026-10-24T00:00:00.000Z",
        }}
      />
    );

    expect(screen.getAllByText(/계약 완료/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/·/)).toBeDefined();
  });

  it("status 'declined' 또는 'expired' 면 안내 문구 노출", () => {
    const { rerender } = render(
      <PartnerContractCard
        contract={{
          status: "declined",
          url: null,
          signedAt: null,
        }}
      />
    );

    expect(screen.getByText("계약 진행이 멈췄어요. 담당자에게 문의해 주세요.")).toBeDefined();

    rerender(
      <PartnerContractCard
        contract={{
          status: "expired",
          url: null,
          signedAt: null,
        }}
      />
    );

    expect(screen.getByText("계약 진행이 멈췄어요. 담당자에게 문의해 주세요.")).toBeDefined();
  });
});
