// Service: the publish and preview actions from their inputs to their end.

import { orStop, stopSentencesOf } from "../action_stop.ts";
import { linesOf } from "../policies/build_arguments.ts";
import { optionsOf, type GhgOptions, type OptionsPassed } from "../policies/ghg_options.ts";
import { changedOnlyOf, PREVIEW_INPUTS, PREVIEW_OPTIONS, PUBLISH_INPUTS, PUBLISH_OPTIONS } from "../policies/site_inputs.ts";
import { previewEventOf, publishEventOf } from "../policies/workflow_event.ts";
import type { GitHubRepository } from "../ports/github_repository.ts";
import type { Runner } from "../ports/runner.ts";
import type { SiteBranch } from "../ports/site_branch.ts";
import { installGhg } from "./installing.ts";
import type { PublishingPorts } from "./publishing.ts";
import { publishPreview, removePreview } from "./publishing_preview.ts";
import { publishVersion, removeVersion } from "./publishing_version.ts";
import { readSiteRequest, type SiteRequest } from "./reading_site_inputs.ts";
import type { ActionPorts } from "./running_action.ts";

export interface SiteActionPorts extends ActionPorts {
  readonly repositoryWith: (token: string) => GitHubRepository;
  readonly siteBranchWith: (token: string) => SiteBranch;
}

interface Publishing {
  /** removes when the command of ghg removes from the site, which takes only config and keep-in-output of the inputs. */
  readonly removes: boolean;
  readonly byAction: readonly string[];
  run(ghg: string, ports: PublishingPorts): Promise<void>;
}

export async function runPublish(options: GhgOptions, ports: SiteActionPorts): Promise<void> {
  await runSiteAction(options, ports, PUBLISH_INPUTS, (request, runner) => {
    const event = publishEventOf(runner.workflowEvent(), runner.input("version-name"));
    const versionRequest = { ...request, versionName: event.versionName };
    if (event.kind === "remove") {
      return { removes: true, byAction: PUBLISH_OPTIONS, run: (ghg, publishingPorts) => removeVersion(ghg, versionRequest, publishingPorts) };
    }
    return { removes: false, byAction: PUBLISH_OPTIONS, run: (ghg, publishingPorts) => publishVersion(ghg, versionRequest, publishingPorts) };
  });
}

export async function runPreview(options: GhgOptions, ports: SiteActionPorts): Promise<void> {
  await runSiteAction(options, ports, PREVIEW_INPUTS, (request, runner) => {
    const changedOnly = orStop(changedOnlyOf(runner.input("changed-only")));
    const event = orStop(previewEventOf(runner.workflowEvent()));
    if (event.kind === "fork") {
      runner.notice("This pull request comes from a fork, whose token cannot push, so its preview is not published.");
      return undefined;
    }
    if (event.kind === "closed") {
      return { removes: true, byAction: PUBLISH_OPTIONS, run: (ghg, publishingPorts) => removePreview(ghg, event.pullRequest, request, publishingPorts) };
    }
    return {
      removes: false,
      byAction: PREVIEW_OPTIONS,
      run: (ghg, publishingPorts) => publishPreview(ghg, { ...request, changedOnly }, event, publishingPorts),
    };
  });
}

// Fails the step itself, so its promise never rejects; publishingOf gives undefined when there is nothing to do.
async function runSiteAction(
  options: GhgOptions,
  ports: SiteActionPorts,
  passedInputs: readonly string[],
  publishingOf: (request: SiteRequest, runner: Runner) => Publishing | undefined,
): Promise<void> {
  try {
    const request = readSiteRequest(ports.runner, passedInputs);
    const publishing = publishingOf(request, ports.runner);
    if (publishing === undefined) return;
    const passed = optionsPassed(request, publishing);
    const ghg = await installGhg(request.install.version, request.install.platform, passed, options, {
      ...ports,
      releases: ports.releasesWith(request.install.releasesToken),
    });
    await publishing.run(ghg.program, {
      ...ports,
      repository: ports.repositoryWith(request.token),
      siteBranch: ports.siteBranchWith(request.token),
    });
  } catch (error: unknown) {
    for (const sentence of stopSentencesOf(error)) ports.runner.fail(sentence);
  }
}

// A command that removes takes only config and keep-in-output of the inputs.
function optionsPassed(request: SiteRequest, publishing: Publishing): OptionsPassed {
  const keepInOutput = linesOf(request.keepInOutput).length === 0 ? [] : ["keep-in-output"];
  const config = request.config === "" ? [] : ["config"];
  if (publishing.removes) return { byInputs: [...config, ...keepInOutput], byAction: publishing.byAction };
  const title = request.title === "" ? [] : ["title"];
  return { byInputs: [...optionsOf(request.build.buildArguments), ...keepInOutput, ...title], byAction: publishing.byAction };
}
