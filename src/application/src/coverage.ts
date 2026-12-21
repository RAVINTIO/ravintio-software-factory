import { selectCoverage, type CoverageSelectionDecision } from "@ravintio/domain";
import type {
  CoverageSelection,
  Dependencies,
  SelectNextCoverageCommand,
  SelectNextCoverageOutcome,
} from "./ports.ts";

type SelectedDecision = Extract<CoverageSelectionDecision, { kind: "selected" }>;

const BLANK_CORRELATION_ID_DETAIL = "correlationId must not be blank";

export async function selectNextCoverage(
  deps: Dependencies,
  command: SelectNextCoverageCommand,
): Promise<SelectNextCoverageOutcome> {
  if (command.correlationId.trim() === "") {
    return Object.freeze({ kind: "invalid-command", detail: BLANK_CORRELATION_ID_DETAIL });
  }

  const selectedAt = deps.clock.now();
  const decision = selectCoverage(command.catalogue, await deps.coverage.latest(), selectedAt);
  if (decision.kind === "none") {
    return Object.freeze({ kind: "none", reason: decision.reason });
  }

  const selection = toSelection(deps, decision, command.correlationId, selectedAt);
  await deps.coverage.record(selection);
  return Object.freeze({ kind: "selected", selection });
}

// Assigns the id after the decision is made, so the id sequence only advances for a real selection.
function toSelection(
  deps: Dependencies,
  decision: SelectedDecision,
  correlationId: string,
  selectedAt: string,
): CoverageSelection {
  return Object.freeze({
    id: deps.ids.next(),
    entryId: decision.entryId,
    viewport: decision.viewport,
    browser: decision.browser,
    catalogueVersion: decision.catalogueVersion,
    rationale: decision.rationale,
    correlationId,
    selectedAt,
  });
}
