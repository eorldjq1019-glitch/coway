import { describe, it, expect } from "vitest";
import { decideMarker } from "./marker.js";
import { ReplayMarkerMismatchError } from "./types.js";

const VALID_HASH_1 = "a".repeat(64);
const VALID_HASH_2 = "b".repeat(64);

describe("ds.replay.marker (단위)", () => {
  it("마커 없음: create 반환", () => {
    expect(decideMarker({ existingHash: null, inboxHash: VALID_HASH_1 })).toEqual({ op: "create" });
    expect(decideMarker({ existingHash: undefined, inboxHash: VALID_HASH_1 })).toEqual({ op: "create" });
  });

  it("마커 있고 hash 일치: already_applied 반환", () => {
    expect(decideMarker({ existingHash: VALID_HASH_1, inboxHash: VALID_HASH_1 })).toEqual({
      op: "already_applied",
    });
  });

  it("마커 있고 hash 불일치: ReplayMarkerMismatchError 예외", () => {
    expect(() =>
      decideMarker({ existingHash: VALID_HASH_2, inboxHash: VALID_HASH_1 })
    ).toThrow(ReplayMarkerMismatchError);
  });

  it("inboxHash 유효성 검사 (64자 소문자 hex 아니면 throws)", () => {
    expect(() => decideMarker({ existingHash: null, inboxHash: "short" })).toThrow();
    expect(() => decideMarker({ existingHash: null, inboxHash: "A".repeat(64) })).toThrow();
    expect(() => decideMarker({ existingHash: null, inboxHash: "z".repeat(64) })).toThrow();
    expect(() => decideMarker({ existingHash: null, inboxHash: 123 as any })).toThrow();
  });
});
