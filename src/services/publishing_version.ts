// Service: adds a version of the site to the branch Pages serves, and removes it.

import { posix } from "node:path";
import { addressOf } from "../policies/pages_source.ts";
import { buildIntoBranch, changeBranch, removeFromBranch, servedSiteOf, type PublishingPorts } from "./publishing.ts";
import type { SiteRequest } from "./reading_site_inputs.ts";

export interface VersionRequest extends SiteRequest {
  readonly versionName: string;
}

export async function publishVersion(ghg: string, request: VersionRequest, ports: PublishingPorts): Promise<void> {
  const served = await servedSiteOf(request, ports);
  const command = { name: "version add", words: ["version", "add", request.versionName] };
  const title = request.title === "" ? [] : [`--title=${request.title}`];
  const outcome = await changeBranch(
    request.branch,
    served,
    {
      message: `Publish the site's version ${request.versionName}`,
      apply: (checkout) => buildIntoBranch(ghg, command, request, { checkout, folder: request.folder }, title, ports),
    },
    ports,
  );
  if (outcome === "left") {
    ports.runner.log("ghg read no feature file, so nothing is published.");
    ports.runner.setOutput("address", "");
    return;
  }
  const address = addressOf(served, posix.join(request.folder, request.versionName));
  if (outcome === "pushed") ports.runner.log(`The site is published on ${request.branch}, at ${address}.`);
  ports.runner.setOutput("address", address);
}

export async function removeVersion(ghg: string, request: VersionRequest, ports: PublishingPorts): Promise<void> {
  const served = await servedSiteOf(request, ports);
  const command = { name: "version remove", words: ["version", "remove", request.versionName] };
  const outcome = await changeBranch(
    request.branch,
    served,
    {
      message: `Remove the site's version ${request.versionName}`,
      apply: async (checkout) => {
        await removeFromBranch(ghg, command, request, { checkout, folder: request.folder }, ports);
        return true;
      },
    },
    ports,
  );
  if (outcome === "pushed") ports.runner.log(`The site's version ${request.versionName} is removed from ${request.branch}.`);
  ports.runner.setOutput("address", "");
}
