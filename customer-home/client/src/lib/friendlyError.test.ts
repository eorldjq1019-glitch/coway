// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { toFriendlyMessage, FRIENDLY_FALLBACK_MESSAGE } from "./friendlyError";
import { UNAUTHED_ERR_MSG } from "@shared/const";
import { TRPCClientError } from "@trpc/client";
import { redirectToLoginIfUnauthorized } from "./createAppClient";
import * as constModule from "../const";

describe("friendlyError toFriendlyMessage", () => {
  it("Rule 1: removes leading [EnglishName] prefix", () => {
    const raw = "[LeadStageGuard] 상담 상태를 변경할 수 없습니다.";
    expect(toFriendlyMessage(raw)).toBe("상담 상태를 변경할 수 없습니다.");

    const rawWithCode = "[Auth_Guard-1] 접근 권한이 없습니다.";
    expect(toFriendlyMessage(rawWithCode)).toBe("접근 권한이 없습니다.");
  });

  it("Rule 2: returns fallback message if remaining text has no Korean characters", () => {
    expect(toFriendlyMessage("Internal Server Error")).toBe(FRIENDLY_FALLBACK_MESSAGE);
    expect(toFriendlyMessage("[DatabaseError] Connection timeout 500")).toBe(
      FRIENDLY_FALLBACK_MESSAGE
    );
    expect(toFriendlyMessage("404 Not Found")).toBe(FRIENDLY_FALLBACK_MESSAGE);
  });

  it("Rule 3: replaces quoted English stage codes with Korean labels in Korean sentences", () => {
    const raw = "[LeadStageGuard] 상태를 'won'에서 'lost'(으)로 변경할 수 없습니다.";
    const result = toFriendlyMessage(raw);
    expect(result).toBe("상태를 '계약 완료'에서 '실패'(으)로 변경할 수 없습니다.");
    expect(result).not.toContain("won");
    expect(result).not.toContain("lost");
    expect(result).not.toContain("[");

    const doubleQuoted = '상태가 "quote_sent"에서 "won"으로 변경되었습니다.';
    expect(toFriendlyMessage(doubleQuoted)).toBe(
      '상태가 "견적 발송"에서 "계약 완료"으로 변경되었습니다.'
    );
  });

  it("keeps already friendly Korean message intact", () => {
    const friendly =
      "상담 상태를 '계약 완료'에서 '실패'(으)로 바꿀 수 없습니다. 계약 완료·종료된 상담은 되돌릴 수 없어요 — 정정이 필요하면 팀장에게 요청해 주세요.";
    expect(toFriendlyMessage(friendly)).toBe(friendly);

    const normal = "고객 상담 정보가 정상적으로 업데이트되었습니다.";
    expect(toFriendlyMessage(normal)).toBe(normal);
  });

  it("maintains UNAUTHED raw error detection in createAppClient", () => {
    const startLoginSpy = vi.spyOn(constModule, "startLogin").mockImplementation(() => {});

    // TRPCClientError with UNAUTHED_ERR_MSG
    const unauthedError = new TRPCClientError(UNAUTHED_ERR_MSG);
    expect(unauthedError.message).toBe(UNAUTHED_ERR_MSG);

    // Prior to friendly transformation, raw message matches UNAUTHED_ERR_MSG
    redirectToLoginIfUnauthorized(unauthedError);
    expect(startLoginSpy).toHaveBeenCalledTimes(1);

    // If already transformed to fallback, it would not match raw UNAUTHED_ERR_MSG
    const transformed = toFriendlyMessage(UNAUTHED_ERR_MSG);
    expect(transformed).toBe(FRIENDLY_FALLBACK_MESSAGE);
    const transformedError = new TRPCClientError(transformed);
    redirectToLoginIfUnauthorized(transformedError);
    // Still 1, did not call startLogin again with transformed text
    expect(startLoginSpy).toHaveBeenCalledTimes(1);

    startLoginSpy.mockRestore();
  });
});
