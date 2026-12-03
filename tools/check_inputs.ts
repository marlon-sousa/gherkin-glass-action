// Tool: fails when the inputs of an action, ghg-options.json and the options of the command of ghg the action runs differ.
// Usage: node tools/check_inputs.ts, with ghg on the PATH.

import { execFileSync } from "node:child_process";
import ghgOptions from "../ghg-options.json" with { type: "json" };
import { ACTION_OPTIONS, BUILD_OPTIONS } from "../src/policies/build_arguments.ts";
import { PUBLISH_LEAVES_OUT, PREVIEW_INPUTS, PREVIEW_OPTIONS, PUBLISH_INPUTS, PUBLISH_OPTIONS } from "../src/policies/site_inputs.ts";
import { optionsOfHelp } from "./help_options.ts";

interface ActionCommand {
  readonly action: string;
  readonly command: readonly string[];
  readonly inputs: readonly string[];
  /** The options the action gives itself, or leaves out, rather than taking from an input. */
  readonly notInputs: readonly string[];
}

const ACTIONS: readonly ActionCommand[] = [
  { action: "The root action", command: ["build"], inputs: BUILD_OPTIONS.map((option) => option.name), notInputs: ACTION_OPTIONS },
  { action: "publish", command: ["version", "add"], inputs: [...PUBLISH_INPUTS, "title"], notInputs: [...PUBLISH_OPTIONS, ...PUBLISH_LEAVES_OUT] },
  { action: "preview", command: ["preview", "add"], inputs: PREVIEW_INPUTS, notInputs: PREVIEW_OPTIONS },
  { action: "publish", command: ["version", "remove"], inputs: ["config"], notInputs: PUBLISH_OPTIONS },
  { action: "preview", command: ["preview", "remove"], inputs: ["config"], notInputs: PUBLISH_OPTIONS },
];

const problems: string[] = [];
for (const { action, command, inputs, notInputs } of ACTIONS) {
  const name = `ghg ${command.join(" ")}`;
  const options = optionsOfHelp(execFileSync("ghg", [...command, "--help"], { encoding: "utf8" }));
  if (options.length === 0) problems.push(`${name} --help lists no option.`);
  for (const option of options.filter((option) => !inputs.includes(option) && !notInputs.includes(option))) {
    problems.push(`${action} has no input for the option --${option} of ${name}.`);
  }
  for (const input of inputs.filter((input) => !options.includes(input))) problems.push(`${action} passes ${input}, which ${name} --help does not list.`);
}

const buildOptions = optionsOfHelp(execFileSync("ghg", ["build", "--help"], { encoding: "utf8" }));
const named = Object.keys(ghgOptions.since);
for (const option of buildOptions.filter((option) => !named.includes(option))) problems.push(`The option --${option} of ghg build is not in ghg-options.json.`);
for (const option of named.filter((option) => !buildOptions.includes(option))) problems.push(`ghg-options.json names ${option}, which ghg build --help does not list.`);

for (const problem of problems) console.log(`::error::${problem}`);
process.exitCode = problems.length > 0 ? 1 : 0;
if (problems.length === 0) console.log("Every option of each command of ghg an action runs is an input, or one the action gives itself or leaves out, and ghg-options.json names every option of ghg build.");
