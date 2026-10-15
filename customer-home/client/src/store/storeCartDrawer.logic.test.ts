import { describe, expect, it } from "vitest";
import { cartTotalDisplay } from "./storeCartDrawer.logic";

describe("storeCartDrawer.logic (ST5D)", () => {
  it("(0, 1) -> amount null, unknownCount 0", () => {
    expect(cartTotalDisplay(0, 1)).toEqual({ amount: null, unknownCount: 0 });
  });

  it("(0, 0) -> null, 0", () => {
    expect(cartTotalDisplay(0, 0)).toEqual({ amount: null, unknownCount: 0 });
  });

  it("(39900, 0) -> '39,900', 0", () => {
    expect(cartTotalDisplay(39900, 0)).toEqual({ amount: "39,900", unknownCount: 0 });
  });

  it("(39900, 2) -> '39,900', 2", () => {
    expect(cartTotalDisplay(39900, 2)).toEqual({ amount: "39,900", unknownCount: 2 });
  });

  it("(NaN, 1) and (-5, 1) -> null, 0", () => {
    expect(cartTotalDisplay(NaN, 1)).toEqual({ amount: null, unknownCount: 0 });
    expect(cartTotalDisplay(-5, 1)).toEqual({ amount: null, unknownCount: 0 });
  });
});
