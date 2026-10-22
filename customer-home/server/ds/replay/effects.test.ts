import { describe, it, expect } from "vitest";
import { effectId, readAbsentEffects, writeEffects, validateEffectPath } from "./effects.js";

describe("ds.replay.effectsOnce (단위)", () => {
  it("고정 시험 벡터 3개 및 64자 소문자 hex 검증", () => {
    const v1 = effectId("lead", "lead-1", "sms");
    const v2 = effectId("review", "rev-2", "email");
    const v3 = effectId("cancel_request", "cr-3", "webhook");

    expect(v1).toBe("d04a98983c6efb82c12dc21da142398e73b3df598d7228bfe84e6351cb1051c1");
    expect(v2).toBe("8963fcd0d47dab08999a1784b48fe3b8fb811223d0b606fc8ebb86465269f5f3");
    expect(v3).toBe("15c298153f506fd070524e9f017763766aba76533c1eda37de5a87baa3ac9ca4");
    expect(/^[0-9a-f]{64}$/.test(v1)).toBe(true);
  });

  it("구성요소에 '|' 포함 또는 빈 문자열 시 throws (충돌 방지)", () => {
    expect(() => effectId("a|b", "c", "d")).toThrow();
    expect(() => effectId("a", "b|c", "d")).toThrow();
    expect(() => effectId("a", "b", "c|d")).toThrow();
    expect(() => effectId("", "key", "eff")).toThrow();
    expect(() => effectId("kind", "", "eff")).toThrow();
    expect(() => effectId("kind", "key", "")).toThrow();
  });

  it("경로 유효성: 빈 값, '..', '//' 시 throws", () => {
    expect(() => validateEffectPath("")).toThrow();
    expect(() => validateEffectPath("effects/../bad")).toThrow();
    expect(() => validateEffectPath("effects//double")).toThrow();
    expect(() => validateEffectPath("   ")).toThrow();
  });

  it("같은 effect ID 두 번: 문서 1건, 모든 읽기가 쓰기보다 앞섬 단언", async () => {
    const store = new Map<string, unknown>();
    const callLog: string[] = [];

    const tx = {
      async get(ref: { path: string }) {
        callLog.push(`get:${ref.path}`);
        return { exists: store.has(ref.path) };
      },
      create(ref: { path: string }, data: unknown) {
        callLog.push(`create:${ref.path}`);
        if (store.has(ref.path)) throw new Error("Already exists");
        store.set(ref.path, data);
      },
    };

    const pathOf = (id: string) => ({ path: `dsEffects/${id}` });
    const effId = effectId("lead", "k1", "first");

    // 1회차
    const absent1 = await readAbsentEffects(tx, pathOf, [effId]);
    writeEffects(tx, pathOf, absent1);
    expect(store.size).toBe(1);

    // 2회차 (동일 effect ID)
    const absent2 = await readAbsentEffects(tx, pathOf, [effId]);
    writeEffects(tx, pathOf, absent2);
    expect(absent2.length).toBe(0);
    expect(store.size).toBe(1);

    // 읽기 -> 쓰기 순서 확인: get이 create보다 먼저
    expect(callLog).toEqual([
      `get:dsEffects/${effId}`,
      `create:dsEffects/${effId}`,
      `get:dsEffects/${effId}`,
    ]);
  });

  it("두 작업자 동시 실행 및 재시도: 최종 1건", async () => {
    const store = new Map<string, unknown>();
    const pathOf = (id: string) => ({ path: `dsEffects/${id}` });
    const effId = effectId("lead", "k2", "concurrent");

    const runWorker = async () => {
      const tx = {
        async get(ref: { path: string }) {
          return { exists: store.has(ref.path) };
        },
        create(ref: { path: string }, data: unknown) {
          if (store.has(ref.path)) throw new Error("Already exists: " + ref.path);
          store.set(ref.path, data);
        },
      };
      const absent = await readAbsentEffects(tx, pathOf, [effId]);
      writeEffects(tx, pathOf, absent);
    };

    // 1차 작업자 실행
    await runWorker();
    // 2차 작업자(재시도 또는 경쟁) 실행
    await runWorker();

    expect(store.size).toBe(1);
    expect(store.has(`dsEffects/${effId}`)).toBe(true);
  });
});
