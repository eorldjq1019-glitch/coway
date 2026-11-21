// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import AdminRoleMenuPerms from "./AdminRoleMenuPerms";
import { defaultGrants, MENU_IDS } from "@shared/roleMenuPerms";
import koJson from "../locales/ko.json";

vi.mock("./AdminShell", () => ({
  default: ({ children }: any) => <div data-testid="admin-shell">{children}</div>,
}));

vi.mock("@/lib/i18n/useI18n", () => ({
  useI18n: () => ({
    t: (key: string, opts?: any) => {
      // ko.json에 등록되어 있으면 그 값, 아니면 defaultValue 또는 key
      return (koJson as any)[key] ?? opts?.defaultValue ?? key;
    },
  }),
}));

let mockGetData: any = {
  grants: defaultGrants(),
  version: 1,
  degraded: false,
};

let savedPayloads: any[] = [];
let nextSaveVersion = 2;
const mockSaveMutateAsync = vi.fn(async (input: any) => {
  savedPayloads.push(input);
  return { version: nextSaveVersion++ };
});

const mockInvalidate = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      roleMenuPerms: { get: { invalidate: mockInvalidate } },
    }),
    roleMenuPerms: {
      get: {
        useQuery: () => ({
          data: mockGetData,
          isLoading: false,
        }),
      },
      save: {
        useMutation: () => ({
          mutateAsync: mockSaveMutateAsync,
          isPending: false,
        }),
      },
    },
  },
}));

describe("AdminRoleMenuPerms", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    savedPayloads = [];
    nextSaveVersion = 2;
    mockGetData = {
      grants: defaultGrants(),
      version: 1,
      degraded: false,
    };
  });

  afterEach(() => {
    cleanup();
  });

  it("화면이 쓰는 roleMenuPerms.* 키가 ko.json 에 모두 있다", () => {
    const requiredKeys = [
      "roleMenuPerms.title",
      "roleMenuPerms.subtitle",
      "roleMenuPerms.superAdminNotice",
      "roleMenuPerms.degradedNotice",
      "roleMenuPerms.resetToDefaults",
      "roleMenuPerms.save",
      "roleMenuPerms.saving",
      "roleMenuPerms.conflictNotice",
      "roleMenuPerms.saveSuccess",
      "roleMenuPerms.tableHeaderMenu",
      "roleMenuPerms.groups.today",
      "roleMenuPerms.groups.showroom",
      "roleMenuPerms.groups.partners",
      "roleMenuPerms.groups.operations",
      "roleMenuPerms.roles.agent",
      "roleMenuPerms.roles.manager",
      "roleMenuPerms.roles.branch_manager",
      "roleMenuPerms.presidentOnly",
      "roleMenuPerms.presidentOnlyNotice",
    ];

    for (const key of requiredKeys) {
      expect((koJson as any)[key], `Missing key: ${key}`).toBeDefined();
    }

    for (const menuId of MENU_IDS) {
      const menuKey = `roleMenuPerms.menus.${menuId}`;
      expect((koJson as any)[menuKey], `Missing menu key: ${menuKey}`).toBeDefined();
    }
  });

  it("19행 렌더 및 메뉴 표시", () => {
    render(<AdminRoleMenuPerms />);
    const switches = screen.getAllByRole("switch");
    // 19개 메뉴 × 3 직급 = 57개 스위치
    expect(switches.length).toBe(19 * 3);
  });

  it("스위치 변경 후 저장 → save 에 19×3 전부 전달", async () => {
    render(<AdminRoleMenuPerms />);
    const switches = screen.getAllByRole("switch");
    // 첫 번째 스위치 토글
    fireEvent.click(switches[0]);

    const saveButton = screen.getByRole("button", { name: "저장" });
    fireEvent.click(saveButton);

    await waitFor(() => expect(mockSaveMutateAsync).toHaveBeenCalledTimes(1));
    const payload = savedPayloads[0];
    expect(payload.expectedVersion).toBe(1);
    expect(Object.keys(payload.grants).length).toBe(19);
    for (const id of MENU_IDS) {
      expect(typeof payload.grants[id].agent).toBe("boolean");
      expect(typeof payload.grants[id].manager).toBe("boolean");
      expect(typeof payload.grants[id].branch_manager).toBe("boolean");
    }
  });

  it("연속 2회 저장 → 두 번째 호출의 expectedVersion 이 첫 저장 결과 version", async () => {
    render(<AdminRoleMenuPerms />);
    const saveButton = screen.getByRole("button", { name: "저장" });

    // 1회차 저장
    fireEvent.click(saveButton);
    await waitFor(() => expect(mockSaveMutateAsync).toHaveBeenCalledTimes(1));
    expect(savedPayloads[0].expectedVersion).toBe(1);

    // 2회차 저장 (첫 저장 결과 버전은 2)
    fireEvent.click(saveButton);
    await waitFor(() => expect(mockSaveMutateAsync).toHaveBeenCalledTimes(2));
    expect(savedPayloads[1].expectedVersion).toBe(2);
  });

  it("degraded 응답(version null)이면 상단에 안내, 스위치·저장 버튼 비활성(저장 호출 0회)", () => {
    mockGetData = {
      grants: defaultGrants(),
      version: null,
      degraded: true,
    };

    render(<AdminRoleMenuPerms />);
    expect(screen.getByText("권한표를 불러오지 못했습니다 — 저장할 수 없습니다")).toBeDefined();

    const switches = screen.getAllByRole("switch");
    expect(switches[0]).toHaveProperty("disabled", true);

    const saveButton = screen.getByRole("button", { name: "저장" });
    expect(saveButton).toHaveProperty("disabled", true);

    fireEvent.click(saveButton);
    expect(mockSaveMutateAsync).not.toHaveBeenCalled();
  });

  it("대표 전용 8메뉴 잠금: 스위치 24개 disabled, 대표 전용 뱃지 8개, 우회 저장 방지", async () => {
    const rawGrants = defaultGrants();
    rawGrants.auditLogs.agent = true; // 서버 정규화를 우회한 가상 데이터
    mockGetData = {
      grants: rawGrants,
      version: 1,
      degraded: false,
    };

    render(<AdminRoleMenuPerms />);
    const switches = screen.getAllByRole("switch");
    const disabledSwitches = switches.filter((s) => (s as HTMLButtonElement).disabled);
    expect(disabledSwitches.length).toBe(24);

    const badges = screen.getAllByText("대표 전용");
    expect(badges.length).toBe(8);

    const auditAgentSwitch = screen.getByRole("switch", { name: "감사 로그 상담원" });
    expect(auditAgentSwitch.getAttribute("aria-checked")).toBe("false");

    // 그 스위치 클릭 시도 후 저장
    fireEvent.click(auditAgentSwitch);
    const saveButton = screen.getByRole("button", { name: "저장" });
    fireEvent.click(saveButton);

    await waitFor(() => expect(mockSaveMutateAsync).toHaveBeenCalledTimes(1));
    const savedGrants = savedPayloads[0].grants;
    const presidentOnly = [
      "overview", "branches", "approvals", "system",
      "pricingRules", "legal", "marketingConsents", "auditLogs",
    ];
    for (const m of presidentOnly) {
      for (const r of ["agent", "manager", "branch_manager"] as const) {
        expect(savedGrants[m as any][r]).toBe(false);
      }
    }
  });
});
