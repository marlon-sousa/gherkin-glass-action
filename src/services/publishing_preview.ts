// Service: publishes a pull request's preview on the branch Pages serves, and removes it.

import path from "node:path";
import { ActionStop } from "../action_stop.ts";
import { changesPreviewSources, filesToPreview } from "../policies/changed_files.ts";
import { addressOf } from "../policies/pages_source.ts";
import { previewTitleOf } from "../policies/preview_title.ts";
import {
  builtFromOf,
  emptyPreviewCommentOf,
  NO_CHANGED_FEATURE_FILE,
  NO_FEATURE_FILE_LEFT,
  type NoPreviewReason,
  previewCommentAmong,
  previewCommentOf,
  REMOVED_PREVIEW_COMMENT,
} from "../policies/preview_comment.ts";
import { reportPathsOf, type ReportPaths } from "../policies/report_paths.ts";
import { previewFolderOf, previewNameOf } from "../policies/site_inputs.ts";
import type { PreviewEvent } from "../policies/workflow_event.ts";
import type { PullRequestComment } from "../ports/github_repository.ts";
import { buildIntoBranch, changeBranch, removeFromBranch, servedSiteOf, type PublishingPorts, type ServedSite } from "./publishing.ts";
import type { SiteRequest } from "./reading_site_inputs.ts";

export interface PreviewRequest extends SiteRequest {
  readonly changedOnly: boolean;
}

export type OpenPullRequest = Extract<PreviewEvent, { readonly kind: "open" }>;

const COMMENT_PROBLEM = "The comment of the pull request's preview cannot be written.";

// The preview's shell, whose address ghg promises.
const PREVIEW_SHELL = "index.html";

export async function publishPreview(
  ghg: string,
  request: PreviewRequest,
  event: OpenPullRequest,
  ports: PublishingPorts,
): Promise<void> {
  const configText = await ports.files.readText(request.build.configFile);
  const paths = reportPathsOf({ ...request.build, configText });
  const title = `--title=${previewTitleOf(request.title, configText, event.pullRequest)}`;
  const only = request.changedOnly ? await changedOnlyArguments(event.pullRequest, paths, ports) : [];
  const served = await servedSiteOf(request, ports);
  const comment = await previewCommentOn(event.pullRequest, ports);
  const nothingToPreview: NothingToPreview = { ghg, served, comment, reason: request.changedOnly ? NO_CHANGED_FEATURE_FILE : NO_FEATURE_FILE_LEFT };
  if (only === undefined) {
    await removeEmptyPreview(event, request, nothingToPreview, ports);
    return;
  }
  const folder = previewFolderOf(request.folder, event.pullRequest);
  const command = { name: "preview add", words: ["preview", "add", previewNameOf(event.pullRequest)] };
  const builtFrom = comment === undefined ? undefined : builtFromOf(comment.body);
  const sourcesKept = await keepsSources(builtFrom, event.headCommit, paths, ports);
  let nothingToBuild = false;
  const outcome = await changeBranch(
    request.branch,
    served,
    {
      message: `Publish the preview of pull request #${event.pullRequest}`,
      apply: async (checkout) => {
        const shell = path.join(checkout, ...folder.split("/"), PREVIEW_SHELL);
        if (sourcesKept && (await ports.files.isFile(shell))) return false;
        const output = { checkout, folder: request.folder };
        nothingToBuild = !(await buildIntoBranch(ghg, command, request, output, [title, ...only], ports));
        return !nothingToBuild;
      },
    },
    ports,
  );
  if (nothingToBuild) {
    await removeEmptyPreview(event, request, nothingToPreview, ports);
    return;
  }
  const address = addressOf(served, folder);
  if (outcome === "left") {
    ports.runner.log("The commits since the preview was built change no file it is built from, so the preview is left as it is.");
  }
  if (outcome === "pushed") ports.runner.log(`The site is published on ${request.branch}, at ${address}.`);
  ports.runner.setOutput("address", address);
  await writeComment(event.pullRequest, comment, previewCommentOf(address, event.headCommit), ports);
}

export async function removePreview(ghg: string, pullRequest: number, request: SiteRequest, ports: PublishingPorts): Promise<void> {
  const served = await servedSiteOf(request, ports);
  const comment = await previewCommentOn(pullRequest, ports);
  const outcome = await removeFromSite(ghg, pullRequest, request, served, ports);
  if (outcome === "pushed") ports.runner.log(`The preview of pull request #${pullRequest} is removed from ${request.branch}.`);
  if (comment !== undefined) await writeComment(pullRequest, comment, REMOVED_PREVIEW_COMMENT, ports);
}

interface NothingToPreview {
  readonly ghg: string;
  readonly served: ServedSite;
  readonly comment: PullRequestComment | undefined;
  readonly reason: NoPreviewReason;
}

async function removeEmptyPreview(event: OpenPullRequest, request: SiteRequest, nothing: NothingToPreview, ports: PublishingPorts): Promise<void> {
  const outcome = await removeFromSite(nothing.ghg, event.pullRequest, request, nothing.served, ports);
  ports.runner.log(outcome === "pushed" ? `${nothing.reason} Its preview is removed from ${request.branch}.` : nothing.reason);
  ports.runner.setOutput("address", "");
  if (nothing.comment !== undefined) {
    await writeComment(event.pullRequest, nothing.comment, emptyPreviewCommentOf(nothing.reason, event.headCommit), ports);
  }
}

async function removeFromSite(ghg: string, pullRequest: number, request: SiteRequest, served: ServedSite, ports: PublishingPorts) {
  const command = { name: "preview remove", words: ["preview", "remove", previewNameOf(pullRequest)] };
  return changeBranch(
    request.branch,
    served,
    {
      message: `Remove the preview of pull request #${pullRequest}`,
      apply: async (checkout) => {
        await removeFromBranch(ghg, command, request, { checkout, folder: request.folder }, ports);
        return true;
      },
    },
    ports,
  );
}

// Undefined when the pull request changes no file of the input folder.
async function changedOnlyArguments(pullRequest: number, paths: ReportPaths, ports: PublishingPorts) {
  const changed = await ports.repository.listChangedFiles(pullRequest);
  if (changed === undefined) throw new ActionStop("The files the pull request changes cannot be listed.");
  const files = filesToPreview(changed, paths.inputFolder, ports.runner.workspace);
  if (files.length === 0) return undefined;
  return [`--only=${await ports.files.writeTemporary("changed-files.txt", files.map((file) => `${file}\n`).join(""))}`];
}

// False when either commit is not known or they cannot be compared.
async function keepsSources(
  builtFrom: string | undefined,
  headCommit: string | undefined,
  paths: ReportPaths,
  ports: PublishingPorts,
): Promise<boolean> {
  if (builtFrom === undefined || headCommit === undefined) return false;
  const changed = await ports.repository.compareCommits(builtFrom, headCommit);
  return changed !== undefined && !changesPreviewSources(changed, paths, ports.runner.workspace);
}

async function previewCommentOn(pullRequest: number, ports: PublishingPorts): Promise<PullRequestComment | undefined> {
  const comments = await ports.repository.listComments(pullRequest);
  if (comments === undefined) throw new ActionStop(COMMENT_PROBLEM);
  return previewCommentAmong(comments);
}

async function writeComment(
  pullRequest: number,
  comment: PullRequestComment | undefined,
  body: string,
  ports: PublishingPorts,
): Promise<void> {
  if (comment?.body === body) return;
  const written =
    comment === undefined
      ? await ports.repository.addComment(pullRequest, body)
      : await ports.repository.editComment(comment.id, body);
  if (!written) throw new ActionStop(COMMENT_PROBLEM);
}
