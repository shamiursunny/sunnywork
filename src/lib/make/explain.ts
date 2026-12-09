import type { Execution } from "./types";

/** A short report of a run. Deterministic, so it does not call a model. */
export function explainRun(execution: Execution): string {
  const lines: string[] = [];
  if (execution.dry) lines.push("Dry run. Messages, pages, and data-store writes were not sent.");
  const failed = execution.steps.find((step) => step.status === "error");
  if (execution.status === "success") {
    lines.push(`Finished ${execution.steps.length} steps and used ${execution.operations} operations.`);
  } else if (failed) {
    lines.push(`Stopped at ${failed.moduleName}: ${failed.error || "the module failed"}.`);
  } else if (execution.status === "incomplete") {
    lines.push("Stopped with an incomplete execution. Retry from the failed module to continue.");
  } else {
    lines.push(`Ended as ${execution.status}.`);
  }
  const skipped = execution.steps.filter((step) => step.status === "skipped").length;
  if (skipped) lines.push(`${skipped} step${skipped === 1 ? "" : "s"} did not run because a filter did not match.`);
  const resumed = execution.steps.filter((step) => step.status === "success" && step.error).length;
  if (resumed) lines.push(`${resumed} error${resumed === 1 ? " was" : "s were"} replaced with a substitute bundle.`);
  return lines.join(" ");
}
