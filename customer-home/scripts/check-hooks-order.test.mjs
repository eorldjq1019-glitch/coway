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

  it("겉·속 분리 형태(겉은 조건 return + <Body/>, Body 는 훅만) → 위반 0", () => {
    const code = `
      export function OuterComponent(props) {
        if (!props.valid) return null;
        return <OuterComponentBody {...props} />;
      }

      function OuterComponentBody(props) {
        const [state, setState] = useState(0);
        useEffect(() => {}, []);
        return <div>{state}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "OuterComponent.tsx");
    expect(violations.length).toBe(0);
  });

  it("if (x) { return <div/>; } 블록 반환 뒤 const u = trpc.useUtils();(멤버 호출 훅) → 위반 1", () => {
    const code = `
      function BlockReturnComponent(props) {
        if (props.disabled) {
          return <div>Disabled</div>;
        }
        const u = trpc.useUtils();
        return <div>Enabled</div>;
      }
    `;
    const violations = findViolationsInSource(code, "BlockReturnComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].component).toBe("BlockReturnComponent");
    expect(violations[0].hook).toBe("useUtils");
  });

  it("else 블록 return 뒤 훅 → 1", () => {
    const code = `
      function ElseComponent({ cond }) {
        if (cond) {
          console.log("ok");
        } else {
          return null;
        }
        const [state, setState] = useState(0);
        return <div>{state}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "ElseComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].component).toBe("ElseComponent");
    expect(violations[0].hook).toBe("useState");
  });

  it("wrap(useState(0)) → 1", () => {
    const code = `
      function WrappedHookComponent({ loading }) {
        if (loading) return null;
        const state = wrap(useState(0));
        return <div>{state}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "WrappedHookComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].component).toBe("WrappedHookComponent");
    expect(violations[0].hook).toBe("useState");
  });

  it("memo(forwardRef(() => {…})) 안 조기 반환 뒤 훅 → 1", () => {
    const code = `
      const MemoForwardComponent = memo(forwardRef((props, ref) => {
        if (props.loading) return null;
        const [state, setState] = useState(0);
        return <div ref={ref}>{state}</div>;
      }));
    `;
    const violations = findViolationsInSource(code, "MemoForwardComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].component).toBe("MemoForwardComponent");
    expect(violations[0].hook).toBe("useState");
  });

  it("export default memo(function () {…}) → 1", () => {
    const code = `
      export default memo(function ({ loading }) {
        if (loading) return null;
        const [state, setState] = useState(0);
        return <div>{state}</div>;
      });
    `;
    const violations = findViolationsInSource(code, "DefaultMemoComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].component).toBe("default");
    expect(violations[0].hook).toBe("useState");
  });
});
