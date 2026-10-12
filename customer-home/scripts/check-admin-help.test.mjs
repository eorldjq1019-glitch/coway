import { describe, expect, it } from "vitest";
import { judgeAdminHelp } from "./check-admin-help.mjs";
import { computeFilesHash } from "./admin-help-hash.mjs";

describe("judgeAdminHelp", () => {
  const mockNavRoutes = [
    "/admin",
    "/admin/products",
    "/admin/scenes",
  ];

  it("빈 원장 통과", () => {
    const res = judgeAdminHelp({
      screens: {},
      helpComplete: false,
      actions: {},
      navRoutes: mockNavRoutes,
      fileReader: () => "",
      tsxHelpIds: new Set(),
    });

    expect(res.pass).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("존재하지 않는 경로 키 실패", () => {
    const res = judgeAdminHelp({
      screens: {
        "/admin/non-existent": {
          route: "/admin/non-existent",
          summary: "테스트 요약",
          tasks: [{ text: "할 일" }],
          sourceFiles: ["f1.ts"],
          sourceHash: "dummy",
          reviewedAt: "2026-10-13",
        },
      },
      helpComplete: false,
      actions: {},
      navRoutes: mockNavRoutes,
      fileReader: () => "content",
      tsxHelpIds: new Set(),
    });

    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("존재하지 않는 화면 경로 키"))).toBe(true);
  });

  it("HELP_COMPLETE true 인데 29개 미만 실패", () => {
    const res = judgeAdminHelp({
      screens: {},
      helpComplete: true,
      actions: {},
      navRoutes: mockNavRoutes,
      fileReader: () => "",
      tsxHelpIds: new Set(),
    });

    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("도움말 누락된 경로"))).toBe(true);
  });

  it("해시 불일치 실패", () => {
    const fakeFiles = {
      "file1.ts": "const x = 1;\n",
    };
    const realHash = computeFilesHash(["file1.ts"], undefined, (f) => fakeFiles[f]);

    const res = judgeAdminHelp({
      screens: {
        "/admin": {
          route: "/admin",
          summary: "대시보드",
          tasks: [{ text: "현황 확인" }],
          sourceFiles: ["file1.ts"],
          sourceHash: "wrong_hash_1",
          reviewedAt: "2026-10-13",
        },
      },
      helpComplete: false,
      actions: {},
      navRoutes: mockNavRoutes,
      fileReader: (f) => fakeFiles[f],
      tsxHelpIds: new Set(),
    });

    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("도움말 낡음: /admin"))).toBe(true);
  });

  it("영문 12자 실패", () => {
    const fakeFiles = {
      "file1.ts": "content",
    };
    const hash = computeFilesHash(["file1.ts"], undefined, (f) => fakeFiles[f]);

    const res = judgeAdminHelp({
      screens: {
        "/admin": {
          route: "/admin",
          summary: "대시보드 internationalization 안내", // 20 chars English
          tasks: [{ text: "현황 확인" }],
          sourceFiles: ["file1.ts"],
          sourceHash: hash,
          reviewedAt: "2026-10-13",
        },
      },
      helpComplete: false,
      actions: {},
      navRoutes: mockNavRoutes,
      fileReader: (f) => fakeFiles[f],
      tsxHelpIds: new Set(),
    });

    expect(res.pass).toBe(false);
    expect(res.errors.some((e) => e.includes("12자 이상 연속 영문 포함"))).toBe(true);
  });

  it("helpId 미사용 실패 및 TSX 미정의 helpId 실패", () => {
    const fakeFiles = {
      "btn.tsx": "button code",
    };
    const hash = computeFilesHash(["btn.tsx"], undefined, (f) => fakeFiles[f]);

    // 1) ACTION_HELP id가 TSX에서 안 쓰임
    const res1 = judgeAdminHelp({
      screens: {},
      helpComplete: false,
      actions: {
        action1: {
          id: "action1",
          route: "/admin",
          title: "버튼 제목",
          result: "저장 완료",
          reversible: true,
          sourceFiles: ["btn.tsx"],
          sourceHash: hash,
          reviewedAt: "2026-10-13",
        },
      },
      navRoutes: mockNavRoutes,
      fileReader: (f) => fakeFiles[f],
      tsxHelpIds: new Set(), // not used
    });

    expect(res1.pass).toBe(false);
    expect(res1.errors.some((e) => e.includes("ACTION_HELP id가 사용되지 않음: action1"))).toBe(true);

    // 2) TSX에서 썼는데 ACTION_HELP에 없음
    const res2 = judgeAdminHelp({
      screens: {},
      helpComplete: false,
      actions: {},
      navRoutes: mockNavRoutes,
      fileReader: (f) => fakeFiles[f],
      tsxHelpIds: new Set(["unknownAction"]),
    });

    expect(res2.pass).toBe(false);
    expect(res2.errors.some((e) => e.includes("TSX에서 사용된 helpId가 ACTION_HELP에 없음: unknownAction"))).toBe(true);
  });
});
