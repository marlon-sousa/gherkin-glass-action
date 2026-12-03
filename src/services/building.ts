// Service: runs a command of ghg that builds or removes, and annotates its report.

import { ActionStop, orStop } from "../action_stop.ts";
import { ghgReportOf, noReportProblem, type GhgReport } from "../policies/ghg_report.ts";
import { annotationOf } from "../policies/report_annotations.ts";
import { reportPathsOf } from "../policies/report_paths.ts";
import type { Files } from "../ports/files.ts";
import type { GhgProcess } from "../ports/ghg_process.ts";
import type { Runner } from "../ports/runner.ts";
import type { BuildRequest } from "./reading_inputs.ts";

export interface BuildingPorts {
  readonly runner: Runner;
  readonly process: GhgProcess;
  readonly files: Files;
}

export interface GhgCommand {
  /** As a sentence names it, such as version add. */
  readonly name: string;
  /** The arguments before the options, such as version, add and main. */
  readonly words: readonly string[];
}

export type GhgOutcome = Exclude<GhgReport, { readonly outcome: "stopped" }>;

const BUILD: GhgCommand = { name: "build", words: ["build"] };

export async function buildSite(ghg: string, request: BuildRequest, ports: BuildingPorts): Promise<GhgOutcome> {
  return runGhg(ghg, BUILD, request, ports);
}

/** request.buildArguments are the command's options. */
export async function runGhg(ghg: string, command: GhgCommand, request: BuildRequest, ports: BuildingPorts): Promise<GhgOutcome> {
  const run = await ports.process.run(ghg, [...command.words, ...request.buildArguments, "--message-format=json"]);
  const report = ghgReportOf(run.standardOutput, command.name);
  if ("outcome" in report && report.outcome === "stopped") {
    const paths = reportPathsOf({ ...request, configText: await ports.files.readText(request.configFile) });
    for (const problem of report.errors) {
      const annotation = annotationOf(problem, paths);
      if (annotation !== undefined) ports.runner.annotate(annotation);
    }
  }
  if (run.status !== 0) throw new ActionStop(`ghg ${command.name} stopped with status ${run.status}.`);
  const passed = orStop(report);
  if (passed.outcome === "stopped") throw new ActionStop(noReportProblem(command.name));
  return passed;
}
