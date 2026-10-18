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
    return { nextState: state, action: "none", snapshot: null, changes: [] };
  }

  if (!ctx.isEditing) {
    const nextState: ProductSaveFlowState<TSnapshot> = { status: "saving", snapshot: ctx.currentPayload };
    return { nextState, action: "save", snapshot: ctx.currentPayload, changes: [] };
  }

  const changes = ctx.changes ?? diffProductForm(ctx.initialPayload, ctx.currentPayload);
  if (changes.length === 0) {
    return { nextState: state, action: "no_changes", snapshot: null, changes: [] };
  }

  if (ctx.needConfirm) {
    const nextState: ProductSaveFlowState<TSnapshot> = { status: "confirming", snapshot: ctx.currentPayload, changes };
    return { nextState, action: "confirm", snapshot: ctx.currentPayload, changes };
  }

  const nextState: ProductSaveFlowState<TSnapshot> = { status: "saving", snapshot: ctx.currentPayload };
  return { nextState, action: "save", snapshot: ctx.currentPayload, changes };
}

export function onConfirm<TSnapshot = unknown>(
  state: ProductSaveFlowState<TSnapshot>
): ProductSaveConfirmResult<TSnapshot> {
  if (state.status === "confirming") {
    const nextState: ProductSaveFlowState<TSnapshot> = { status: "saving", snapshot: state.snapshot };
    return { nextState, snapshot: state.snapshot };
  }
  return { nextState: state, snapshot: null };
}

export function onSettled<TSnapshot = unknown>(_state?: ProductSaveFlowState<TSnapshot>): ProductSaveFlowState<TSnapshot> {
  return { status: "idle" };
}

export function onCancel<TSnapshot = unknown>(_state?: ProductSaveFlowState<TSnapshot>): ProductSaveFlowState<TSnapshot> {
  return { status: "idle" };
}

export interface SaveFlowControllerOptions<TSnapshot, TForm = void> {
  mutate: (snapshot: TSnapshot) => void;
  buildPayload: (
    form?: TForm
  ) =>
    | TSnapshot
    | {
        currentPayload: TSnapshot;
        initialPayload?: TSnapshot | null;
        isEditing?: boolean;
        changes?: string[];
      };
  needsConfirm?: boolean | ((payload: TSnapshot, form?: TForm) => boolean);
  onStateChange?: (state: ProductSaveFlowState<TSnapshot>) => void;
}

export interface ProductSaveFlowController<TSnapshot = unknown, TForm = void> {
  getState: () => ProductSaveFlowState<TSnapshot>;
  submit: (form?: TForm) => ProductSaveSubmitResult<TSnapshot>;
  confirm: () => ProductSaveConfirmResult<TSnapshot>;
  cancel: () => void;
  settled: () => void;
}

export function createSaveFlowController<TSnapshot = unknown, TForm = void>({
  mutate,
  buildPayload,
  needsConfirm,
  onStateChange,
}: SaveFlowControllerOptions<TSnapshot, TForm>): ProductSaveFlowController<TSnapshot, TForm> {
  let state: ProductSaveFlowState<TSnapshot> = { status: "idle" };

  const submit = (form?: TForm): ProductSaveSubmitResult<TSnapshot> => {
    if (state.status !== "idle") {
      return { nextState: state, action: "none", snapshot: null, changes: [] };
    }
    const res = buildPayload(form);
    let currentPayload: TSnapshot;
    let initialPayload: TSnapshot | null = null;
    let isEditing = false;
    let changes: string[] | undefined;

    if (res && typeof res === "object" && "currentPayload" in res) {
      const obj = res as {
        currentPayload: TSnapshot;
        initialPayload?: TSnapshot | null;
        isEditing?: boolean;
        changes?: string[];
      };
      currentPayload = obj.currentPayload;
      initialPayload = obj.initialPayload ?? null;
      isEditing = obj.isEditing ?? Boolean(initialPayload);
      changes = obj.changes;
    } else {
      currentPayload = res as TSnapshot;
    }

    const needConfirm =
      typeof needsConfirm === "function"
        ? Boolean(needsConfirm(currentPayload, form))
        : Boolean(needsConfirm);

    if (needConfirm && !isEditing && initialPayload === null && changes === undefined) {
      isEditing = true;
      changes = ["product"];
    }

    const prev = state;
    const result = onSubmit(state, { isEditing, needConfirm, currentPayload, initialPayload, changes });
    state = result.nextState;
    if (state !== prev) onStateChange?.(state);
    if (result.action === "save" && result.snapshot) {
      mutate(result.snapshot);
    }
    return result;
  };

  const confirm = (): ProductSaveConfirmResult<TSnapshot> => {
    const prev = state;
    const result = onConfirm(state);
    state = result.nextState;
    if (state !== prev) onStateChange?.(state);
    if (result.snapshot) {
      mutate(result.snapshot);
    }
    return result;
  };

  const cancel = (): void => {
    const prev = state;
    state = onCancel(state);
    if (state !== prev) onStateChange?.(state);
  };

  const settled = (): void => {
    const prev = state;
    state = onSettled(state);
    if (state !== prev) onStateChange?.(state);
  };

  return {
    getState: () => state,
    submit,
    confirm,
    cancel,
    settled,
  };
}
