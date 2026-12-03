// Tests rule 19: the inputs the publish and preview actions share are checked before anything is downloaded.

import assert from "node:assert/strict";
import { test } from "node:test";
import { ActionStop } from "../../src/action_stop.ts";
import { PREVIEW_INPUTS, PUBLISH_INPUTS } from "../../src/policies/site_inputs.ts";
import { readSiteRequest } from "../../src/services/reading_site_inputs.ts";
import { FakeRunner } from "../support/fakes.ts";

const DEFAULTS = { to: "github-pages", branch: "gh-pages", token: "a-token" };

test("the shared inputs name the branch, the folder, the token and the build", () => {
  const request = readSiteRequest(
    new FakeRunner({
      ...DEFAULTS,
      folder: "features",
      "ghg-version": "1.2.0",
      title: "T",
      "front-page": "front.md",
      "keep-in-output": "README.md",
    }),
    PUBLISH_INPUTS,
  );
  assert.equal(request.branch, "gh-pages");
  assert.equal(request.folder, "features");
  assert.equal(request.token, "a-token");
  assert.equal(request.install.version, "1.2.0");
  assert.equal(request.install.releasesToken, "a-token");
  assert.deepEqual(request.build, {
    buildArguments: ["--front-page=front.md"],
    input: "",
    frontPage: "front.md",
    configFile: "ghg.toml",
  });
  assert.equal(request.keepInOutput, "README.md");
  assert.equal(request.title, "T");
});

test("the token reads Pages and pushes on any server, though it lists releases only on github.com", () => {
  const request = readSiteRequest(new FakeRunner(DEFAULTS, "Linux", "X64", false), PUBLISH_INPUTS);
  assert.equal(request.token, "a-token");
  assert.equal(request.install.releasesToken, undefined);
});

test("an input the action does not take is not passed to ghg build", () => {
  const request = readSiteRequest(new FakeRunner({ ...DEFAULTS, output: "public", preview: "yes", only: "list.txt" }), PUBLISH_INPUTS);
  assert.deepEqual(request.build.buildArguments, []);
  assert.equal(request.build.input, "");
});

test("an input that cannot be used stops the action", () => {
  assert.throws(
    () => readSiteRequest(new FakeRunner({ ...DEFAULTS, to: "s3" }), PUBLISH_INPUTS),
    (error) => error instanceof ActionStop && error.message === "to must be github-pages.",
  );
  assert.throws(
    () => readSiteRequest(new FakeRunner({ ...DEFAULTS, "ghg-version": "latest" }), PUBLISH_INPUTS),
    (error) => error instanceof ActionStop && error.message === "ghg-version must be a version of ghg, such as 2.1.0.",
  );
});

test("the inputs each action passes are given to its command of ghg as the root action gives them to ghg build", () => {
  const inputs = {
    ...DEFAULTS,
    "source-link": "https://example.com/blob/v1/{path}#L{line}",
    "collapse-rules": "true",
    "tag-link": "@wip\nhttps://example.com/wip\nWork in progress",
    "replace-existing-version": "false",
  };
  const source = "--source-link=https://example.com/blob/v1/{path}#L{line}";
  const links = ["--tag-link", "@wip", "https://example.com/wip", "Work in progress"];
  assert.deepEqual(readSiteRequest(new FakeRunner(inputs), PUBLISH_INPUTS).build.buildArguments, [
    source,
    "--collapse-rules=true",
    ...links,
    "--replace-existing-version=false",
  ]);
  assert.deepEqual(readSiteRequest(new FakeRunner(inputs), PREVIEW_INPUTS).build.buildArguments, [source, "--collapse-rules=true", ...links]);
});

test("a link of tag-link that is not three lines stops either action before anything is downloaded", () => {
  assert.throws(
    () => readSiteRequest(new FakeRunner({ ...DEFAULTS, "tag-link": "@wip\nhttps://example.com/wip" }), PREVIEW_INPUTS),
    (error) =>
      error instanceof ActionStop &&
      error.message === "tag-link must give each link as three lines, its pattern, its address and its text, but its link 1 has 2.",
  );
});
