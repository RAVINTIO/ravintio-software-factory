export type SpendLimit = { readonly limitUsd: number; readonly windowHours: number };

export const SPEND_LIMIT_RANGES = Object.freeze({
  limitUsd: { min: 0, max: 100_000 },
  windowHours: { min: 1, max: 744 },
});

/** Empty when valid. Otherwise one line for each bad field. */
export function checkSpendLimit(limit: SpendLimit): readonly string[] {
  const { limitUsd, windowHours } = SPEND_LIMIT_RANGES;
  const problems: string[] = [];
  if (!(limit.limitUsd > limitUsd.min && limit.limitUsd <= limitUsd.max)) {
    problems.push(`limitUsd must be above ${limitUsd.min} and at most ${limitUsd.max}`);
  }
  const hours = limit.windowHours;
  if (!(Number.isInteger(hours) && hours >= windowHours.min && hours <= windowHours.max)) {
    problems.push(`windowHours must be a whole number from ${windowHours.min} to ${windowHours.max}`);
  }
  return problems;
}

export type SpendDecision = { readonly kind: "allowed" } | { readonly kind: "over-limit" };

/** A spend that is not a finite number counts as over the limit. */
export function decideSpend(spentUsd: number, limit: SpendLimit): SpendDecision {
  return Number.isFinite(spentUsd) && spentUsd < limit.limitUsd ? { kind: "allowed" } : { kind: "over-limit" };
}
