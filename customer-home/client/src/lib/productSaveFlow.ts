import { diffProductForm } from "./productFormDiff";

export type ProductSaveFlowStatus = "idle" | "confirming" | "saving";

export type ProductSaveFlowState<TSnapshot = unknown> =
  | { status: "idle" }
  | { status: "confirming"; snapshot: TSnapshot; changes: string[] }
  | { status: "saving"; snapshot: TSnapshot };

export interface ProductSaveFlowContext<TSnapshot = unknown> {
  isEditing: boolean;
  needConfirm: boolean;
  currentPayload: TSnapshot;
  initialPayload?: TSnapshot | null;
  changes?: string[];
}

export type ProductSaveSubmitAction = "none" | "no_changes" | "confirm" | "save";

export interface ProductSaveSubmitResult<TSnapshot = unknown> {
  nextState: ProductSaveFlowState<TSnapshot>;
  action: ProductSaveSubmitAction;
  snapshot: TSnapshot | null;
  changes: string[];
}

export interface ProductSaveConfirmResult<TSnapshot = unknown> {
  nextState: ProductSaveFlowState<TSnapshot>;
  snapshot: TSnapshot | null;
}

export function createInitialProductSaveFlowState<TSnapshot = unknown>(): ProductSaveFlowState<TSnapshot> {
  return { status: "idle" };
}

export function onSubmit<TSnapshot = unknown>(
  state: ProductSaveFlowState<TSnapshot>,
  ctx: ProductSaveFlowContext<TSnapshot>
): ProductSaveSubmitResult<TSnapshot> {
  if (state.status !== "idle") {
    return {
      nextState: state,
      action: "none",
      snapshot: null,
      changes: [],
    };
  }

  if (!ctx.isEditing) {
    const nextState: ProductSaveFlowState<TSnapshot> = {
      status: "saving",
      snapshot: ctx.currentPayload,
    };
    return {
      nextState,
      action: "save",
      snapshot: ctx.currentPayload,
      changes: [],
    };
  }

  const changes = ctx.changes ?? diffProductForm(
    ctx.initialPayload,
    ctx.currentPayload
  );

  if (changes.length === 0) {
    return {
      nextState: state,
      action: "no_changes",
      snapshot: null,
      changes: [],
    };
  }

  if (ctx.needConfirm) {
    const nextState: ProductSaveFlowState<TSnapshot> = {
      status: "confirming",
      snapshot: ctx.currentPayload,
      changes,
    };
    return {
      nextState,
      action: "confirm",
      snapshot: ctx.currentPayload,
      changes,
    };
  }

  const nextState: ProductSaveFlowState<TSnapshot> = {
    status: "saving",
    snapshot: ctx.currentPayload,
  };
  return {
    nextState,
    action: "save",
    snapshot: ctx.currentPayload,
    changes,
  };
}

export function onConfirm<TSnapshot = unknown>(
  state: ProductSaveFlowState<TSnapshot>
): ProductSaveConfirmResult<TSnapshot> {
  if (state.status === "confirming") {
    const nextState: ProductSaveFlowState<TSnapshot> = {
      status: "saving",
      snapshot: state.snapshot,
    };
    return {
      nextState,
      snapshot: state.snapshot,
    };
  }

  return {
    nextState: state,
    snapshot: null,
  };
}

export function onSettled<TSnapshot = unknown>(
  _state?: ProductSaveFlowState<TSnapshot>
): ProductSaveFlowState<TSnapshot> {
  return { status: "idle" };
}

export function onCancel<TSnapshot = unknown>(
  _state?: ProductSaveFlowState<TSnapshot>
): ProductSaveFlowState<TSnapshot> {
  return { status: "idle" };
}
