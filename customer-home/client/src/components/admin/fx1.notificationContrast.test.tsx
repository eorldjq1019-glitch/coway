// @vitest-environment jsdom
import React from "react";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NotificationBell } from "./NotificationBell";

const mockNotifications = [
  {
    id: "notif-1",
    title: "새 리드 접수",
    message: "고객 문의가 등록되었습니다.",
    type: "lead_new",
    isRead: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "notif-2",
    title: "SLA 경고",
    message: "응대 시간 초과 주의",
    type: "sla_alert",
    isRead: true,
    createdAt: new Date().toISOString(),
  },
];

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useContext: () => ({
      leadInbox: {
        notifications: {
          invalidate: vi.fn(),
        },
      },
    }),
    leadInbox: {
      notifications: {
        useQuery: () => ({
          data: mockNotifications,
          isLoading: false,
        }),
      },
      readNotification: {
        useMutation: () => ({
          mutate: vi.fn(),
        }),
      },
      readAllNotifications: {
        useMutation: () => ({
          mutate: vi.fn(),
          isPending: false,
        }),
      },
    },
  },
}));

vi.mock("@/hooks/useNewLeadAlert", () => ({
  useNewLeadAlert: () => ({
    soundEnabled: false,
    setSoundEnabled: vi.fn(),
  }),
}));

describe("PL-FX1: NotificationBell 안 읽은 알림 대비 및 강조 스타일 검증", () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    Object.defineProperty(window, "localStorage", {
      value: {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => {
          store[key] = String(value);
        },
        removeItem: (key: string) => {
          delete store[key];
        },
        clear: () => {
          Object.keys(store).forEach((k) => delete store[k]);
        },
      },
      writable: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("안 읽은 알림 행의 배경색은 admin-info-soft이고 borderLeft에 admin-accent가 적용된다", () => {
    render(<NotificationBell />);

    // 종 모양 버튼 클릭하여 드롭다운 열기
    const bellBtn = screen.getByRole("button", { name: "운영 알림 열기" });
    fireEvent.click(bellBtn);

    // 안 읽은 알림과 읽은 알림 항목 찾기
    const unreadItem = screen.getByText("새 리드 접수").closest('div[style*="cursor: pointer"]') as HTMLElement;
    const readItem = screen.getByText("SLA 경고").closest('div[style*="cursor: pointer"]') as HTMLElement;

    expect(unreadItem).toBeTruthy();
    expect(readItem).toBeTruthy();

    // 안 읽은 알림 스타일 검증
    expect(unreadItem.style.background).not.toContain("var(--admin-accent-glow)");
    expect(unreadItem.style.background).toBe("var(--admin-info-soft)");
    expect(unreadItem.style.borderLeft).toContain("var(--admin-accent)");

    // 읽은 알림 스타일 검증
    expect(readItem.style.background).toBe("transparent");
    expect(readItem.style.borderLeft).not.toContain("var(--admin-accent)");
  });
});
