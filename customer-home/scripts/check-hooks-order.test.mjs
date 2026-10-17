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

  it("if (x) return null; else { useState(0); } → 1", () => {
    const code = `
      function IfElseComponent({ x }) {
        if (x) return null;
        else { useState(0); }
        return <div>test</div>;
      }
    `;
    const violations = findViolationsInSource(code, "IfElseComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useState");
    expect(violations[0].kind).toBe("conditional");
  });

  it("if (a) { useEffect(() => {}); } → 1", () => {
    const code = `
      function IfComponent({ a }) {
        if (a) {
          useEffect(() => {});
        }
        return <div>test</div>;
      }
    `;
    const violations = findViolationsInSource(code, "IfComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useEffect");
    expect(violations[0].kind).toBe("conditional");
  });

  it("const v = a ? useMemo(...) : 0 → 1", () => {
    const code = `
      function TernaryComponent({ a }) {
        const v = a ? useMemo(() => 1, []) : 0;
        return <div>{v}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "TernaryComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useMemo");
    expect(violations[0].kind).toBe("conditional");
  });

  it("switch (k) { case 1: useState(0); } → 1", () => {
    const code = `
      function SwitchComponent({ k }) {
        switch (k) {
          case 1:
            useState(0);
        }
        return <div>test</div>;
      }
    `;
    const violations = findViolationsInSource(code, "SwitchComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useState");
    expect(violations[0].kind).toBe("conditional");
  });

  it("훅 안 콜백의 if(예: useEffect(() => { if (x) {...} })) → 0", () => {
    const code = `
      function CallbackIfComponent({ x }) {
        useEffect(() => {
          if (x) {
            console.log(x);
          }
        }, [x]);
        return <div>test</div>;
      }
    `;
    const violations = findViolationsInSource(code, "CallbackIfComponent.tsx");
    expect(violations.length).toBe(0);
  });

  it("조건부 훅: 훅 함수 자체 존재 확인 삼항 → 위반 1", () => {
    const code = `
      function HookCheckComponent() {
        const q1 = trpc.a?.b?.useQuery ? trpc.a.b.useQuery() : null;
        return <div>test</div>;
      }
    `;
    const violations = findViolationsInSource(code, "HookCheckComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useQuery");
    expect(violations[0].kind).toBe("conditional");
  });

  it("조건부 훅: 옵셔널 호출 trpc.a?.useQuery?.() → 위반 1", () => {
    const code = `
      function OptionalCallComponent() {
        const q = trpc.a?.useQuery?.();
        return <div>test</div>;
      }
    `;
    const violations = findViolationsInSource(code, "OptionalCallComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useQuery");
    expect(violations[0].kind).toBe("conditional");
  });

  it("try 블록 안의 훅 호출 → 위반 1", () => {
    const code = `
      function TryHookComponent() {
        let theme = null;
        try {
          theme = useTheme();
        } catch {
          return null;
        }
        return <div>{theme}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "TryHookComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useTheme");
    expect(violations[0].kind).toBe("conditional");
  });

  it("finally 블록 안의 훅 호출 → 위반 1", () => {
    const code = `
      function FinallyHookComponent() {
        try {
          console.log(1);
        } finally {
          useEffect(() => {});
        }
        return <div>test</div>;
      }
    `;
    const violations = findViolationsInSource(code, "FinallyHookComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useEffect");
    expect(violations[0].kind).toBe("conditional");
  });

  it("cond ? useA() : 0 (조건이 훅 존재 확인이 아님) → 1", () => {
    const code = `
      function NonHookCondComponent({ cond }) {
        const v = cond ? useA() : 0;
        return <div>{v}</div>;
      }
    `;
    const violations = findViolationsInSource(code, "NonHookCondComponent.tsx");
    expect(violations.length).toBe(1);
    expect(violations[0].hook).toBe("useA");
    expect(violations[0].kind).toBe("conditional");
  });

  it(".ts 커스텀 훅 function useX(){ try { useQuery(); } catch {} } → 1", () => {
    const code = `
      function useX() {
        try {
          useQuery();
        } catch {}
      }
    `;
    const violations = findViolationsInSource(code, "useX.ts");
    expect(violations.length).toBe(1);
    expect(violations[0].component).toBe("useX");
    expect(violations[0].hook).toBe("useQuery");
    expect(violations[0].kind).toBe("conditional");
  });

  it(".ts 커스텀 훅 const useY = () => { if (a) return null; useState(0); } → 1", () => {
    const code = `
      const useY = () => {
        if (a) return null;
        useState(0);
      };
    `;
    const violations = findViolationsInSource(code, "useY.ts");
    expect(violations.length).toBe(1);
    expect(violations[0].component).toBe("useY");
    expect(violations[0].hook).toBe("useState");
    expect(violations[0].kind).toBe("after-return");
  });

  it(".ts 정상 커스텀 훅 → 0", () => {
    const code = `
      export function useGood() {
        const [state, setState] = useState(0);
        const double = useMemo(() => state * 2, [state]);
        return { state, double };
      }
    `;
    const violations = findViolationsInSource(code, "useGood.ts");
    expect(violations.length).toBe(0);
  });
});

