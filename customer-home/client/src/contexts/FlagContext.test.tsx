import React from "react";
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { FlagContext, useFlag } from "./FlagContext";

function Probe() {
  return <span>{String(useFlag("x"))}</span>;
}

describe("useFlag", () => {
  it("Provider 없으면 true", () => {
    expect(renderToString(<Probe />)).toContain("true");
  });
  it("주입된 값이 false 면 false", () => {
    expect(
      renderToString(
        <FlagContext.Provider value={() => false}>
          <Probe />
        </FlagContext.Provider>,
      ),
    ).toContain("false");
  });
});