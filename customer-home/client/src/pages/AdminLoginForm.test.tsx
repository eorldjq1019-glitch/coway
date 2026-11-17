// @vitest-environment jsdom
import React from "react";
(globalThis as any).React = React;
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { AdminLoginForm } from "./AdminLoginForm";
import * as fs from "node:fs";
import * as path from "node:path";

const { mockSignInWithCustomToken, mockSetLocation } = vi.hoisted(() => ({
  mockSignInWithCustomToken: vi.fn(async () => ({})),
  mockSetLocation: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
  signInWithCustomToken: mockSignInWithCustomToken,
  signInWithEmailAndPassword: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({
  firebaseAuth: { name: "mock-firebase-auth" },
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/admin/login", mockSetLocation],
}));

describe("AdminLoginForm (client/src/pages/AdminLoginForm.test.tsx)", () => {
  beforeEach(() => {
    mockSignInWithCustomToken.mockClear();
    mockSetLocation.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("1. 성공({ customToken: 'ct' }) → POST /api/auth/password-login, body에 email/password, signInWithCustomToken 1회", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: any, opts: any) => {
        return new Response(JSON.stringify({ customToken: "ct" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      })
    );

    render(<AdminLoginForm />);
    const emailInput = screen.getByPlaceholderText("admin@coway.com");
    const passwordInput = screen.getByPlaceholderText("비밀번호 입력");
    const submitBtn = screen.getByRole("button", { name: /관리자 공간으로 들어가기/ });

    fireEvent.change(emailInput, { target: { value: "test@coway.test" } });
    fireEvent.change(passwordInput, { target: { value: "my-secret-pw" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/auth/password-login",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "test@coway.test", password: "my-secret-pw" }),
        })
      );
      expect(mockSignInWithCustomToken).toHaveBeenCalledWith(
        expect.anything(),
        "ct"
      );
    });
  });

  it("2. 429 { message: '...' } → role='alert' 에 그대로 표시, signInWithCustomToken 0회", async () => {
    const lockMsg = "로그인 시도가 너무 많아 잠겼습니다. 5분 뒤 다시 시도하세요.";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          JSON.stringify({ error: "LOCKED", message: lockMsg }),
          {
            status: 429,
            headers: { "Content-Type": "application/json" },
          }
        );
      })
    );

    render(<AdminLoginForm />);
    const emailInput = screen.getByPlaceholderText("admin@coway.com");
    const passwordInput = screen.getByPlaceholderText("비밀번호 입력");
    const submitBtn = screen.getByRole("button", { name: /관리자 공간으로 들어가기/ });

    fireEvent.change(emailInput, { target: { value: "locked@coway.test" } });
    fireEvent.change(passwordInput, { target: { value: "my-secret-pw" } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toBe(lockMsg);
      expect(mockSignInWithCustomToken).toHaveBeenCalledTimes(0);
    });
  });

  it("3. 소스 문자열 검사: AdminLoginForm.tsx 에 signInWithEmailAndPassword 가 없다", () => {
    const filePath = path.resolve(__dirname, "./AdminLoginForm.tsx");
    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).not.toContain("signInWithEmailAndPassword");
  });
});
