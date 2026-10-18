import { describe, it, expect, vi } from "vitest";
import {
  createInitialProductSaveFlowState,
  onSubmit, onConfirm, onSettled, onCancel, createSaveFlowController,
  type ProductSaveFlowState, type ProductSaveFlowContext,
} from "./productSaveFlow";

const initialPayload = {
  id: "prod-1", name: "정수기 A", sortOrder: 1,
  positions: { desktop: { left: 10, top: 20 } }, monthlyFee: 30000,
};
const currentPayload = { ...initialPayload, name: "정수기 A 개량형", sortOrder: 2 };

describe("productSaveFlow", () => {
  it("confirming 중 onSubmit 두 번 → 상태 그대로", () => {
    const idleState = createInitialProductSaveFlowState<typeof currentPayload>();
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: true, needConfirm: true, initialPayload, currentPayload,
    };
    const firstSubmit = onSubmit(idleState, ctx);
    expect(firstSubmit.nextState.status).toBe("confirming");
    const confirmingState = firstSubmit.nextState;

    const sub1 = onSubmit(confirmingState, ctx);
    expect(sub1.action).toBe("none"); expect(sub1.nextState).toBe(confirmingState);

    const sub2 = onSubmit(sub1.nextState, ctx);
    expect(sub2.action).toBe("none"); expect(sub2.nextState).toBe(confirmingState);
  });

  it("onConfirm 두 번(첫 번째 후 saving) → 두 번째는 저장 지시 없음", () => {
    const confirmingState: ProductSaveFlowState<typeof currentPayload> = {
      status: "confirming", snapshot: currentPayload, changes: ["제품명", "정렬 순서"],
    };
    const firstConfirm = onConfirm(confirmingState);
    expect(firstConfirm.nextState.status).toBe("saving");
    expect(firstConfirm.snapshot).toEqual(currentPayload);

    const secondConfirm = onConfirm(firstConfirm.nextState);
    expect(secondConfirm.nextState.status).toBe("saving");
    expect(secondConfirm.snapshot).toBeNull();
  });

  it("snapshot 이후 ctx 의 현재값이 바뀌어도 onConfirm 결과는 snapshot", () => {
    const idleState = createInitialProductSaveFlowState<typeof currentPayload>();
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: true, needConfirm: true, initialPayload, currentPayload: { ...currentPayload },
    };
    const submitRes = onSubmit(idleState, ctx);
    expect(submitRes.nextState.status).toBe("confirming");
    const confirmingState = submitRes.nextState;

    ctx.currentPayload = { ...ctx.currentPayload, name: "다이얼로그 뒤에서 바뀐 이름", monthlyFee: 99999 };
    const confirmRes = onConfirm(confirmingState);
    expect(confirmRes.snapshot).toEqual(currentPayload);
    expect((confirmRes.snapshot as typeof currentPayload).name).toBe("정수기 A 개량형");
  });

  it("idle 에서 수정 시 변경사항 0건 → action: 'no_changes', 상태 그대로(idle)", () => {
    const idleState = createInitialProductSaveFlowState<typeof initialPayload>();
    const ctx: ProductSaveFlowContext<typeof initialPayload> = {
      isEditing: true, needConfirm: true, initialPayload, currentPayload: { ...initialPayload },
    };
    const res = onSubmit(idleState, ctx);
    expect(res.action).toBe("no_changes"); expect(res.nextState.status).toBe("idle");
    expect(res.snapshot).toBeNull();
  });

  it("idle 에서 수정 시 변경사항 있음 + needConfirm: false → saving(snapshot)", () => {
    const idleState = createInitialProductSaveFlowState<typeof currentPayload>();
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: true, needConfirm: false, initialPayload, currentPayload,
    };
    const res = onSubmit(idleState, ctx);
    expect(res.action).toBe("save"); expect(res.nextState.status).toBe("saving");
    expect(res.snapshot).toEqual(currentPayload);
  });

  it("새 제품 등록(!isEditing) → 비교 없이 saving(snapshot)", () => {
    const idleState = createInitialProductSaveFlowState<typeof currentPayload>();
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: false, needConfirm: true, initialPayload: null, currentPayload,
    };
    const res = onSubmit(idleState, ctx);
    expect(res.action).toBe("save"); expect(res.nextState.status).toBe("saving");
    expect(res.snapshot).toEqual(currentPayload);
  });

  it("saving 중 onSubmit 은 무시", () => {
    const savingState: ProductSaveFlowState<typeof currentPayload> = {
      status: "saving", snapshot: currentPayload,
    };
    const ctx: ProductSaveFlowContext<typeof currentPayload> = {
      isEditing: true, needConfirm: true, initialPayload, currentPayload,
    };
    const res = onSubmit(savingState, ctx);
    expect(res.action).toBe("none"); expect(res.nextState).toBe(savingState);
  });

  it("onSettled 및 onCancel → idle 상태로 복귀", () => {
    const confirmingState: ProductSaveFlowState<typeof currentPayload> = {
      status: "confirming", snapshot: currentPayload, changes: ["제품명"],
    };
    expect(onCancel(confirmingState)).toEqual({ status: "idle" });

    const savingState: ProductSaveFlowState<typeof currentPayload> = {
      status: "saving", snapshot: currentPayload,
    };
    expect(onSettled(savingState)).toEqual({ status: "idle" });
  });
});

describe("createSaveFlowController", () => {
  it("같은 틱에 confirm() 두 번 → mutate 1회", () => {
    const mutate = vi.fn();
    const onStateChange = vi.fn();
    const ctrl = createSaveFlowController({
      mutate,
      buildPayload: () => ({ currentPayload, initialPayload, isEditing: true }),
      needsConfirm: true,
      onStateChange,
    });

    ctrl.submit();
    expect(ctrl.getState().status).toBe("confirming");

    ctrl.confirm();
    ctrl.confirm();

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(mutate).toHaveBeenCalledWith(currentPayload);
    expect(ctrl.getState().status).toBe("saving");
  });

  it("submit() 두 번(공개 제품) → 확인 대화상자 1번·mutate 0회", () => {
    const mutate = vi.fn();
    const onStateChange = vi.fn();
    const ctrl = createSaveFlowController({
      mutate,
      buildPayload: () => ({ currentPayload, initialPayload, isEditing: true }),
      needsConfirm: true,
      onStateChange,
    });

    ctrl.submit();
    ctrl.submit();

    expect(mutate).toHaveBeenCalledTimes(0);
    expect(ctrl.getState().status).toBe("confirming");
    expect(onStateChange).toHaveBeenCalledTimes(1);
    expect(onStateChange).toHaveBeenCalledWith(expect.objectContaining({ status: "confirming" }));
  });

  it("confirm 뒤 settled 전 submit → mutate 1회 유지", () => {
    const mutate = vi.fn();
    const ctrl = createSaveFlowController({
      mutate,
      buildPayload: () => ({ currentPayload, initialPayload, isEditing: true }),
      needsConfirm: true,
    });

    ctrl.submit();
    ctrl.confirm();
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(ctrl.getState().status).toBe("saving");

    ctrl.submit();
    expect(mutate).toHaveBeenCalledTimes(1);
    expect(ctrl.getState().status).toBe("saving");
  });

  it("settled 뒤 다시 저장 가능", () => {
    const mutate = vi.fn();
    const ctrl = createSaveFlowController({
      mutate,
      buildPayload: () => ({ currentPayload, initialPayload, isEditing: true }),
      needsConfirm: true,
    });

    ctrl.submit();
    ctrl.confirm();
    expect(mutate).toHaveBeenCalledTimes(1);

    ctrl.settled();
    expect(ctrl.getState().status).toBe("idle");

    ctrl.submit();
    expect(ctrl.getState().status).toBe("confirming");
    ctrl.confirm();
    expect(mutate).toHaveBeenCalledTimes(2);
  });
});
