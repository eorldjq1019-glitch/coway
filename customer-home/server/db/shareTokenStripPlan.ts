export interface EventProps {
  [k: string]: unknown;
}

export type PlanShareTokenStripResult =
  | { change: false }
  | { change: true; next: EventProps };

export function planShareTokenStrip(
  props: EventProps | null | undefined
): PlanShareTokenStripResult {
  if (!props || typeof props !== "object" || Array.isArray(props)) {
    return { change: false };
  }
  if (!Object.prototype.hasOwnProperty.call(props, "shareToken")) {
    return { change: false };
  }
  const { shareToken: _removed, ...rest } = props;
  const next: EventProps = {
    ...rest,
    viaShare: true,
  };
  return { change: true, next };
}
