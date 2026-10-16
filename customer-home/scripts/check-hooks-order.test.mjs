import { describe, expect, it } from "vitest";
import { findViolationsInSource } from "./check-hooks-order.mjs";

describe("check-hooks-order gate tests", () => {
  it("조기 반환 뒤 useState → 위반 1", () => {
    const code = `
      function BadComponent({ loading }) {
        if (loading) return null;
        const [state, setState] = useState(0);
        return <div>{state}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "BadComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].component).toBe("BadComponent");
    expect(violations[0].hook).toBe("useState");
  });

  it("조기 반환 앞이면 0", () => {
    const code = `
      function GoodComponent({ loading }) {
        const [state, setState] = useState(0);
        if (loading) return null;
        return <div>{state}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "GoodComponent.tsx");
    expect(violations.length).toBe(0);
  });

  it("중첩 함수 안 훅은 무시", () => {
    const code = `
      function NestedComponent({ loading }) {
        if (loading) return null;
        const handleClick = () => {
          useState(0);
        };
        return <button onClick={handleClick}>Click</button>;
      }
    `;
    const violations = findViolationsInSource(code, "NestedComponent.tsx");
    expect(violations.length).toBe(0);
  });

  it("소문자 함수 무시", () => {
    const code = `
      function helperFunction(loading) {
        if (loading) return null;
        const [state, setState] = useState(0);
        return state;
      }
    `;
    const violations = findViolationsInSource(code, "helper.tsx");
    expect(violations.length).toBe(0);
  });
});
