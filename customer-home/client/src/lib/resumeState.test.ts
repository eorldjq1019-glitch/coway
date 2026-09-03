import { describe, expect, it, beforeEach } from "vitest";
import { saveResumeState, loadResumeState, clearResumeState, ResumeState } from "./resumeState";

// Mock localStorage
const memoryStore = new Map<string, string>();
const mockLocalStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, val: string) => memoryStore.set(key, val),
  removeItem: (key: string) => memoryStore.delete(key),
  clear: () => memoryStore.clear(),
};

Object.defineProperty(globalThis, "localStorage", {
  value: mockLocalStorage,
  writable: true,
});

describe("M21: 쇼룸 이어보기 상태 관리 검증 (resumeState.test.ts)", () => {
  beforeEach(() => {
    clearResumeState();
  });

  it("1. 정상 저장 및 복원: 저장된 상태가 loadResumeState에서 온전히 반환된다", () => {
    saveResumeState({
      housingId: "family",
      housingLabel: "다가구",
      sceneId: "living",
      sceneLabel: "거실",
      cartProductIds: ["p-icon", "p-noble-air"],
      productNames: ["아이콘 정수기", "노블 공기청정기"],
    });

    const loaded = loadResumeState();
    expect(loaded).toBeDefined();
    expect(loaded?.housingId).toBe("family");
    expect(loaded?.sceneId).toBe("living");
    expect(loaded?.cartProductIds).toHaveLength(2);
  });

  it("2. 만료: 30일이 경과한 상태는 폐기되고 null을 반환한다", () => {
    const expiredTime = Date.now() - 31 * 24 * 60 * 60 * 1000;
    const expiredData: ResumeState = {
      housingId: "studio",
      housingLabel: "원룸",
      sceneId: "kitchen",
      sceneLabel: "주방",
      cartProductIds: ["p-icon"],
      productNames: ["아이콘 정수기"],
      savedAt: expiredTime,
    };

    localStorage.setItem("coway_resume_state", JSON.stringify(expiredData));

    const loaded = loadResumeState();
    expect(loaded).toBeNull();
    expect(localStorage.getItem("coway_resume_state")).toBeNull();
  });

  it("3. 손상된 JSON 무시: 파싱 불가능한 데이터는 크래시 없이 null을 반환한다", () => {
    localStorage.setItem("coway_resume_state", "{invalid_json_string...");

    const loaded = loadResumeState();
    expect(loaded).toBeNull();
  });
});
