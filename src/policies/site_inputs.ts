// Policy: the inputs of the publish and preview actions, and the options of ghg each passes from them.

import { posix } from "node:path";
import { ACTION_OPTIONS } from "./build_arguments.ts";

export interface SiteInputs {
  readonly branch: string;
  /** Relative to the branch's root and written with /, empty for the root itself. */
  readonly folder: string;
}

/** The inputs the preview action passes unchanged to ghg preview add, as options of the same names. */
export const PREVIEW_INPUTS: readonly string[] = [
  "config",
  "input",
  "front-page",
  "source-link",
  "allow-unnamed",
  "collapse-rules",
  "collapse-scenarios",
  "show-tree",
  "inline-backgrounds",
  "accent-light",
  "accent-dark",
  "tag-link",
];

/** The inputs the publish action passes unchanged to ghg version add, as options of the same names. */
export const PUBLISH_INPUTS: readonly string[] = [...PREVIEW_INPUTS, "replace-existing-version"];

/** The options of ghg version add that the publish action neither passes nor gives. */
export const PUBLISH_LEAVES_OUT: readonly string[] = ["only"];

/** The options the publish action gives ghg itself, and the preview action when it removes a preview. */
export const PUBLISH_OPTIONS: readonly string[] = [...ACTION_OPTIONS, "output", "keep-in-output"];

/** The options the preview action gives ghg itself when it adds a preview. */
export const PREVIEW_OPTIONS: readonly string[] = [...PUBLISH_OPTIONS, "title", "only"];

/** Or the sentence the action stops with. */
export function siteInputsOf(inputOf: (name: string) => string): SiteInputs | { readonly problem: string } {
  if (inputOf("to") !== "github-pages") return { problem: "to must be github-pages." };
  const branch = inputOf("branch");
  if (branch === "") return { problem: "branch must name a branch." };
  const folder = folderOf(inputOf("folder"));
  if (folder === undefined) return { problem: "folder must be a folder of branch, such as features." };
  return { branch, folder };
}

/** Or the sentence the action stops with. */
export function changedOnlyOf(input: string): boolean | { readonly problem: string } {
  if (input === "true") return true;
  if (input === "false" || input === "") return false;
  return { problem: "changed-only must be true or false." };
}

export function previewNameOf(pullRequest: number): string {
  return `pr-${pullRequest}`;
}

/** The folder of the preview's pages, which ghg names after the preview. */
export function previewFolderOf(folder: string, pullRequest: number): string {
  return posix.join(folder === "" ? "." : folder, "previews", previewNameOf(pullRequest));
}

// Undefined when it is a whole path, or has an empty, . or .. folder in it.
function folderOf(input: string): string | undefined {
  if (input.startsWith("/") || input.includes("\\") || /^[A-Za-z]:/.test(input)) return undefined;
  const folder = input.replace(/\/+$/, "");
  if (folder === "") return "";
  return folder.split("/").every((name) => name !== "" && name !== "." && name !== "..") ? folder : undefined;
}
