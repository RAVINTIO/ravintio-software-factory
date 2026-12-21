import { selectCoverage } from "@ravintio/domain";
import type {
  CoverageSelection,
  Dependencies,
  SelectNextCoverageCommand,
  SelectNextCoverageOutcome,
} from "./ports.ts";

export async function selectNextCoverage(
  deps: Dependencies,
  command: SelectNextCoverageCommand,
): Promise<SelectNextCoverageOutcome> {
  if (command.correlationId.trim() === "") {
    return Object.freeze({ kind: "invalid-command", detail: "correlationId must not be blank" });
  }

  const selectedAt = deps.clock.now();
  const latest = await deps.coverage.latest();
  const decision = selectCoverage(command.catalogue, latest, selectedAt);
  if (decision.kind === "none") {
    return Object.freeze({ kind: "none", reason: decision.reason });
  }

  const selection: CoverageSelection = Object.freeze({
    id: deps.ids.next(),
    entryId: decision.entryId,
    viewport: decision.viewport,
    browser: decision.browser,
    catalogueVersion: decision.catalogueVersion,
    rationale: decision.rationale,
    correlationId: command.correlationId,
    selectedAt,
  });
  await deps.coverage.record(selection);
  return Object.freeze({ kind: "selected", selection });
}
