// Policy: how a command of ghg ended, from the JSON object --message-format=json prints.

import { fieldOf } from "./json_field.ts";

export interface BuildProblem {
  readonly path: string;
  readonly line: number | undefined;
  readonly message: string;
}

export type GhgReport =
  | { readonly outcome: "built"; readonly output: string }
  | { readonly outcome: "nothing-to-build" | "removed" | "nothing-to-remove" }
  | { readonly outcome: "stopped"; readonly errors: readonly BuildProblem[] };

/** command is as a sentence names it, such as version add. */
export function noReportProblem(command: string): string {
  return `ghg ${command} gave no report of how it ended.`;
}

/** The JSON object on the output's last line, or the sentence the action stops with when there is none. */
export function ghgReportOf(standardOutput: string, command: string): GhgReport | { readonly problem: string } {
  const lastLine = standardOutput.trimEnd().split(/\r?\n/).at(-1) ?? "";
  const noReport = { problem: noReportProblem(command) };
  let report: unknown;
  try {
    report = JSON.parse(lastLine);
  } catch {
    return noReport;
  }
  const [outcome, output, errors] = ["outcome", "output", "errors"].map((name) => fieldOf(report, name));
  if (outcome === "built" && typeof output === "string") return { outcome, output };
  if (outcome === "nothing-to-build" || outcome === "removed" || outcome === "nothing-to-remove") return { outcome };
  if (outcome === "stopped" && Array.isArray(errors)) return { outcome, errors: errors.flatMap(problemOf) };
  return noReport;
}

function problemOf(error: unknown): BuildProblem[] {
  const [path, line, message] = ["path", "line", "message"].map((name) => fieldOf(error, name));
  if (typeof path !== "string" || typeof message !== "string") return [];
  return [{ path, line: typeof line === "number" ? line : undefined, message }];
}
