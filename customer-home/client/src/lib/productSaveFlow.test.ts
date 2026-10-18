import { describe, it, expect } from "vitest";
import {
  createInitialProductSaveFlowState,
  onSubmit,
  onConfirm,
  onSettled,
  onCancel,
  type ProductSaveFlowState,
  type ProductSaveFlowContext,
} from "./productSaveFlow";

describe("productSaveFlow", () => {
  const initialPayload = {
    id: "prod-1",
    name: "정수기 A",
    sortOrder: 1,
    positions: { desktop: { left: 10, top: 20 } },
    monthlyFee: 30000,
  };

  const currentPayload = {
    ...initialPayload,
    name: "정수기 A 개량형",
    sortOrder: 2,
  };

  it("confirming 중 onSubmit 두 번 → 상태 그대로", () => {
    const idleState = createInitialProductSaveFlowState<typeof currentPayload>();
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: true,
      needConfirm: true,
      initialPayload,
      currentPayload,
    };

    const firstSubmit = onSubmit(idleState, ctx);
    expect(firstSubmit.nextState.status).toBe("confirming");
    const confirmingState = firstSubmit.nextState;

    // 첫 번째 onSubmit (confirming 중)
    const sub1 = onSubmit(confirmingState, ctx);
    expect(sub1.action).toBe("none");
    expect(sub1.nextState).toBe(confirmingState);

    // 두 번째 onSubmit (confirming 중)
    const sub2 = onSubmit(sub1.nextState, ctx);
    expect(sub2.action).toBe("none");
    expect(sub2.nextState).toBe(confirmingState);
  });

  it("onConfirm 두 번(첫 번째 후 saving) → 두 번째는 저장 지시 없음", () => {
    const confirmingState: ProductSaveFlowState<typeof currentPayload> = {
      status: "confirming",
      snapshot: currentPayload,
      changes: ["제품명", "정렬 순서"],
    };

    // 첫 번째 onConfirm: saving 전이 및 snapshot 반환
    const firstConfirm = onConfirm(confirmingState);
    expect(firstConfirm.nextState.status).toBe("saving");
    expect(firstConfirm.snapshot).toEqual(currentPayload);

    // 두 번째 onConfirm: saving 상태에서 호출 시 무시(mutate 0회, 저장 지시 없음)
    const secondConfirm = onConfirm(firstConfirm.nextState);
    expect(secondConfirm.nextState.status).toBe("saving");
    expect(secondConfirm.snapshot).toBeNull();
  });

  it("snapshot 이후 ctx 의 현재값이 바뀌어도 onConfirm 결과는 snapshot", () => {
    const idleState = createInitialProductSaveFlowState<typeof currentPayload>();
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: true,
      needConfirm: true,
      initialPayload,
      currentPayload: { ...currentPayload },
    };

    const submitRes = onSubmit(idleState, ctx);
    expect(submitRes.nextState.status).toBe("confirming");
    const confirmingState = submitRes.nextState;

    // snapshot 생성 이후 ctx 의 현재값이 바뀜
    ctx.currentPayload = {
      ...ctx.currentPayload,
      name: "다이얼로그 뒤에서 바뀐 이름",
      monthlyFee: 99999,
    };

    // onConfirm 결과는 다이얼로그 뒤에서 바뀐 값이 아니라 원래 캡처된 snapshot
    const confirmRes = onConfirm(confirmingState);
    expect(confirmRes.snapshot).toEqual(currentPayload);
    expect((confirmRes.snapshot as typeof currentPayload).name).toBe("정수기 A 개량형");
  });

  it("idle 에서 수정 시 변경사항 0건 → action: 'no_changes', 상태 그대로(idle)", () => {
    const idleState = createInitialProductSaveFlowState<typeof initialPayload>();
    const ctx: ProductSaveFlowContext<typeof initialPayload> = {
      isEditing: true,
      needConfirm: true,
      initialPayload,
      currentPayload: { ...initialPayload },
    };

    const res = onSubmit(idleState, ctx);
    expect(res.action).toBe("no_changes");
    expect(res.nextState.status).toBe("idle");
    expect(res.snapshot).toBeNull();
  });

  it("idle 에서 수정 시 변경사항 있음 + needConfirm: false → saving(snapshot)", () => {
    const idleState = createInitialProductSaveFlowState<typeof currentPayload>();
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: true,
      needConfirm: false,
      initialPayload,
      currentPayload,
    };

    const res = onSubmit(idleState, ctx);
    expect(res.action).toBe("save");
    expect(res.nextState.status).toBe("saving");
    expect(res.snapshot).toEqual(currentPayload);
  });

  it("새 제품 등록(!isEditing) → 비교 없이 saving(snapshot)", () => {
    const idleState = createInitialProductSaveFlowState<typeof currentPayload>();
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: false,
      needConfirm: true,
      initialPayload: null,
      currentPayload,
    };

    const res = onSubmit(idleState, ctx);
    expect(res.action).toBe("save");
    expect(res.nextState.status).toBe("saving");
    expect(res.snapshot).toEqual(currentPayload);
  });

  it("saving 중 onSubmit 은 무시", () => {
    const savingState: ProductSaveFlowState<typeof currentPayload> = {
      status: "saving",
      snapshot: currentPayload,
    };
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: true,
      needConfirm: true,
      initialPayload,
      currentPayload,
    };

    const res = onSubmit(savingState, ctx);
    expect(res.action).toBe("none");
    expect(res.nextState).toBe(savingState);
  });

  it("onSettled 및 onCancel → idle 상태로 복귀", () => {
    const confirmingState: ProductSaveFlowState<typeof currentPayload> = {
      status: "confirming",
      snapshot: currentPayload,
      changes: ["제품명"],
    };
    expect(onCancel(confirmingState)).toEqual({ status: "idle" });

    const savingState: ProductSaveFlowState<typeof currentPayload> = {
      status: "saving",
      snapshot: currentPayload,
    };
    expect(onSettled(savingState)).toEqual({ status: "idle" });
  });
});
