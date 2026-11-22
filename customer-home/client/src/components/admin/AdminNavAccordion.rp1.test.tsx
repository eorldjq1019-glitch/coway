// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { AdminNavAccordion } from "./AdminNavAccordion";
import { FlagContext } from "@/contexts/FlagContext";
import { adminPath } from "@/lib/adminPath";

describe("AdminNavAccordion.rp1", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    const store = new Map<string, string>();
    const mem = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
      removeItem: (k: string) => { store.delete(k); },
      clear: () => { store.clear(); },
    };
    Object.defineProperty(globalThis, "localStorage", { value: mem, configurable: true, writable: true });
  });

  const renderWithFlag = (ui: React.ReactElement) => {
    return render(
      <FlagContext.Provider value={() => true}>
        {ui}
      </FlagContext.Provider>
    );
  };

  it("agent 에게 auditLogs 켜짐 → '운영 설정' 그룹에 감사 로그만 보임", () => {
    renderWithFlag(
      <AdminNavAccordion
        currentPath="/admin"
        userRole="agent"
        onNavigate={vi.fn()}
        menuGrants={{
          auditLogs: true,
          dashboard: false,
          inbox: false,
          customers: false,
          partnerLeads: false,
          partnerReferrals: false,
        }}
      />
    );

    // '운영 설정' 그룹이 노출되어야 하고 클릭 시 감사 로그만 보임
    expect(screen.getByText("운영 설정")).toBeDefined();
    fireEvent.click(screen.getByText("운영 설정"));
    expect(screen.getByText("감사 로그")).toBeDefined();
    expect(screen.queryByText("약관 관리")).toBeNull();
    expect(screen.queryByText("전체 지점 현황")).toBeNull();
  });

  it("manager 에게 products 꺼짐 → 제품 관리 안 보임", () => {
    renderWithFlag(
      <AdminNavAccordion
        currentPath="/admin"
        userRole="manager"
        onNavigate={vi.fn()}
        menuGrants={{
          dashboard: true,
          products: false, // 꺼짐
          storeSite: true,
          growth: true,
        }}
      />
    );

    fireEvent.click(screen.getByText("고객 사이트"));
    expect(screen.queryByText("제품 관리")).toBeNull();
    expect(screen.getByText("고객 사이트 관리")).toBeDefined();
  });

  it("super_admin → 전부", () => {
    renderWithFlag(
      <AdminNavAccordion
        currentPath="/admin"
        userRole="super_admin"
        onNavigate={vi.fn()}
        menuGrants={{
          dashboard: true,
          products: true,
          auditLogs: true,
        }}
      />
    );

    expect(screen.getByText("개발자")).toBeDefined();
    fireEvent.click(screen.getByText("개발자"));
    expect(screen.getByText("개발자 홈")).toBeDefined();
    expect(screen.getByText("운영 설정")).toBeDefined();
  });

  it("president → '직급별 메뉴 권한' 보임, agent·manager·branch_manager → 그 항목 안 보임(menuGrants 가 전부 true 여도)", () => {
    const allTrueGrants: Record<string, boolean> = {
      dashboard: true,
      inbox: true,
      customers: true,
      insights: true,
      storeSite: true,
      products: true,
      growth: true,
      partnerLeads: true,
      partnerReferrals: true,
      partnerHub: true,
      overview: true,
      branches: true,
      approvals: true,
      system: true,
      pricingRules: true,
      legal: true,
      marketingConsents: true,
      auditLogs: true,
    };

    // president인 경우
    const { unmount } = renderWithFlag(
      <AdminNavAccordion
        currentPath="/admin"
        userRole="president"
        onNavigate={vi.fn()}
        menuGrants={allTrueGrants}
      />
    );
    fireEvent.click(screen.getByText("운영 설정"));
    expect(screen.getByText("직급별 메뉴 권한")).toBeDefined();
    unmount();

    // field staff 3직급은 전부 true여도 보이지 않아야 함
    for (const role of ["agent", "manager", "branch_manager"]) {
      const { unmount: u } = renderWithFlag(
        <AdminNavAccordion
          currentPath="/admin"
          userRole={role}
          onNavigate={vi.fn()}
          menuGrants={allTrueGrants}
        />
      );
      fireEvent.click(screen.getByText("운영 설정"));
      expect(screen.queryByText("직급별 메뉴 권한")).toBeNull();
      u();
    }
  });

  it("NAVOPEN1: 지금 보는 화면이 든 그룹도 머리를 누르면 닫히고 다시 누르면 열린다", () => {
    renderWithFlag(
      <AdminNavAccordion currentPath={adminPath("/products")} userRole="super_admin" onNavigate={vi.fn()} />
    );
    expect(screen.getByText("제품 관리")).toBeDefined();
    fireEvent.click(screen.getByText("고객 사이트"));
    expect(screen.queryByText("제품 관리")).toBeNull();
    fireEvent.click(screen.getByText("고객 사이트"));
    expect(screen.getByText("제품 관리")).toBeDefined();
  });

  it("NAVOPEN1: 다른 그룹 화면으로 옮기면 그 그룹이 펼쳐진다", () => {
    const { rerender } = renderWithFlag(
      <AdminNavAccordion currentPath="/admin" userRole="super_admin" onNavigate={vi.fn()} />
    );
    expect(screen.queryByText("제품 관리")).toBeNull();
    rerender(
      <FlagContext.Provider value={() => true}>
        <AdminNavAccordion currentPath={adminPath("/products")} userRole="super_admin" onNavigate={vi.fn()} />
      </FlagContext.Provider>
    );
    expect(screen.getByText("제품 관리")).toBeDefined();
  });

  it("MENUFLAG2: 묶음을 펼치거나 접은 상태가 다시 열어도 남는다", () => {
    const view = () => (
      <AdminNavAccordion currentPath={adminPath("/partner-dashboard")} userRole="president" onNavigate={vi.fn()} />
    );
    renderWithFlag(view());
    expect(screen.queryByText("제품 관리")).toBeNull();
    expect(screen.getByText("내 상담 목록")).toBeDefined();
    fireEvent.click(screen.getByText("고객 사이트"));
    fireEvent.click(screen.getByText("업무"));
    cleanup();
    renderWithFlag(view());
    expect(screen.getByText("제품 관리")).toBeDefined();
    expect(screen.queryByText("내 상담 목록")).toBeNull();
  });

  it("MENUFLAG2: 저장한 것이 없으면 예전처럼 업무와 지금 화면 묶음만 펼친다", () => {
    renderWithFlag(
      <AdminNavAccordion currentPath={adminPath("/partner-dashboard")} userRole="president" onNavigate={vi.fn()} />
    );
    expect(screen.getByText("내 상담 목록")).toBeDefined();
    expect(screen.getByText("장팀장렌탈 지원자")).toBeDefined();
    expect(screen.queryByText("제품 관리")).toBeNull();
    expect(screen.queryByText("가격 규칙")).toBeNull();
  });
});
