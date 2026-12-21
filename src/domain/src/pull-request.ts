import type { CheckRun } from "./fix-policy.ts";
import { redactText } from "./redaction.ts";
import type { SignalCategory } from "./signals.ts";

export type PullRequestInput = {
  readonly findingId: string;
  readonly entryId: string;
  readonly category: SignalCategory;
  readonly route: string;
  readonly observationIds: readonly string[];
  readonly diagnosis: string;
  readonly sourcePath: string;
  readonly testPath: string;
  readonly changedLines: number;
  readonly checkCommand: readonly string[];
  readonly before: CheckRun;
  readonly after: CheckRun;
  readonly risk: string;
  readonly uncertainty: string;
  readonly confidence: number;
};

export type PullRequestText = { readonly title: string; readonly body: string };

export const MAX_PULL_REQUEST_TITLE = 120;
export const MAX_PULL_REQUEST_BODY = 60_000;

const CUT_LINE = "(cut at 60000 characters)";

function safeText(text: string): string {
  return redactText(text).value.replaceAll("@", "@\u200B");
}

function runLine(label: string, run: CheckRun): string {
  return `- ${label}: exit ${run.exitCode === null ? "none" : String(run.exitCode)}, timed out ${String(run.timedOut)}`;
}

export function renderPullRequest(input: PullRequestInput): PullRequestText {
  const title = `Fix ${input.category} on ${input.route} (${input.findingId})`.slice(0, MAX_PULL_REQUEST_TITLE);
  const body = [
    "## Finding",
    `- Finding: ${input.findingId}`,
    `- Entry: ${input.entryId}`,
    `- Category: ${input.category}`,
    `- Route: ${input.route}`,
    "",
    "## Evidence",
    ...input.observationIds.map((id) => `observation:${id}`),
    "",
    "## Diagnosis",
    safeText(input.diagnosis),
    "",
    "## Change",
    `- Source: ${input.sourcePath}`,
    `- Test: ${input.testPath}`,
    `- Changed lines: ${input.changedLines}`,
    "",
    "## Tests",
    `- Command: ${input.checkCommand.join(" ")}`,
    runLine("Without the fix", input.before),
    runLine("With the fix", input.after),
    "",
    "## Risk",
    safeText(input.risk),
    "",
    "## Uncertainty",
    safeText(input.uncertainty),
    `- Confidence: ${input.confidence.toFixed(2)}`,
    "",
    "## Review",
    "A human must review and merge this pull request. The fixer never merges or approves it.",
  ].join("\n");
  if (body.length <= MAX_PULL_REQUEST_BODY) return Object.freeze({ title, body });
  const tail = `\n${CUT_LINE}`;
  return Object.freeze({ title, body: body.slice(0, MAX_PULL_REQUEST_BODY - tail.length) + tail });
}
