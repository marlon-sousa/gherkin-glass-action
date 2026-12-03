// Tests rules 2, 19, 23 and 31: publish adds a version of the site to the branch Pages serves, and removes it.

import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { optionsOf } from "../../src/policies/ghg_options.ts";
import { PUBLISH_OPTIONS } from "../../src/policies/site_inputs.ts";
import type { PushOutcome } from "../../src/ports/site_branch.ts";
import { publishVersion, removeVersion } from "../../src/services/publishing_version.ts";
import { FakeGhgProcess, ghgReport } from "../support/fakes.ts";
import { publishingPorts, siteRequest } from "../support/publishing_fakes.ts";

const KEPT = ["--keep-in-output=/.nojekyll", "--keep-in-output=/CNAME"];

function publishing(outcomes: PushOutcome[] = ["pushed"], folder = "features", process = new FakeGhgProcess()) {
  const used = publishingPorts(outcomes, undefined, undefined, process);
  const request = { ...siteRequest({ folder }), versionName: "v1.2.0" };
  return { used, run: () => publishVersion("ghg", request, used) };
}

test("ghg version add adds the version to folder of the branch, and the log and the output say where it is published", async () => {
  const { used, run } = publishing();
  await run();
  assert.deepEqual(used.process.runs, [
    ["ghg", "version", "add", "v1.2.0", ...KEPT, `--output=${path.join("checkout-1", "features")}`, "--title=T", "--message-format=json"],
  ]);
  assert.deepEqual(used.siteBranch.steps, ["check out", "push Publish the site's version v1.2.0"]);
  assert.deepEqual(used.runner.logged, ["The site is published on gh-pages, at https://owner.github.io/repo/features/v1.2.0/."]);
  assert.equal(used.runner.outputs.get("address"), "https://owner.github.io/repo/features/v1.2.0/");
  assert.deepEqual(used.repository.written, []);
});

test("a folder left empty publishes into the branch's root", async () => {
  const { used, run } = publishing(["pushed"], "");
  await run();
  assert.equal(used.process.runs[0]?.[6], "--output=checkout-1");
  assert.equal(used.runner.outputs.get("address"), "https://owner.github.io/repo/v1.2.0/");
});

test("an empty input title is left out, so that the configuration file's applies", async () => {
  const used = publishingPorts(["pushed"]);
  await publishVersion("ghg", { ...siteRequest({ title: "" }), versionName: "v1.2.0" }, used);
  assert.ok(!used.process.runs[0]?.some((argument) => argument.startsWith("--title")));
});

// Rule 23: the input replace-existing-version, when not empty, decides instead of the configuration file.
test("replace-existing-version is passed to ghg version add", async () => {
  const used = publishingPorts(["pushed"]);
  await publishVersion("ghg", { ...siteRequest({ "replace-existing-version": "false" }), versionName: "v1.2.0" }, used);
  assert.ok(used.process.runs[0]?.includes("--replace-existing-version=false"));
});

test("a version already published gives its address all the same", async () => {
  const { used, run } = publishing(["unchanged"]);
  await run();
  assert.deepEqual(used.runner.logged, ["The site on gh-pages is already up to date."]);
  assert.equal(used.runner.outputs.get("address"), "https://owner.github.io/repo/features/v1.2.0/");
});

test("without the input keep-in-output, the configuration file's patterns follow the files Pages reads", async () => {
  const { used, run } = publishing();
  used.files.texts.set("ghg.toml", 'keep_in_output = ["README.md"]');
  await run();
  assert.deepEqual(used.process.runs[0]?.slice(4, 7), [...KEPT, "--keep-in-output=README.md"]);
});

test("nothing to build publishes nothing, and says so", async () => {
  const { used, run } = publishing(["pushed"], "features", new FakeGhgProcess(ghgReport({ outcome: "nothing-to-build", output: null })));
  await run();
  assert.deepEqual(used.siteBranch.steps, ["check out"]);
  assert.deepEqual(used.runner.logged, ["ghg read no feature file, so nothing is published."]);
  assert.equal(used.runner.outputs.get("address"), "");
});

// Rule 2: every option publish passes, but those of its inputs, is one it gives itself.
test("every option of the build is the publish action's own or one of its inputs", async () => {
  const { used, run } = publishing();
  await run();
  const own = [...PUBLISH_OPTIONS, "title"];
  assert.deepEqual(optionsOf(used.process.runs[0]?.slice(4) ?? []).filter((option) => !own.includes(option)), []);
});

test("a version stopped by ghg stops the action, naming the command", async () => {
  const process = new FakeGhgProcess(ghgReport({ outcome: "stopped", output: null }), 1);
  await assert.rejects(publishing(["pushed"], "features", process).run, { message: "ghg version add stopped with status 1." });
});

function removing(outcomes: PushOutcome[], report: string, inputs: Record<string, string> = {}) {
  const used = publishingPorts(outcomes, undefined, undefined, new FakeGhgProcess(report));
  const request = { ...siteRequest({ folder: "features", ...inputs }), versionName: "feature-login" };
  return { used, run: () => removeVersion("ghg", request, used) };
}

test("ghg version remove removes the version from folder of the branch, with config and keep-in-output alone of the inputs, and says so", async () => {
  const { used, run } = removing(["pushed"], ghgReport({ outcome: "removed" }), { config: "docs/ghg.toml", input: "specs", "keep-in-output": "README.md" });
  await run();
  assert.deepEqual(used.process.runs, [
    [
      "ghg",
      "version",
      "remove",
      "feature-login",
      "--config=docs/ghg.toml",
      ...KEPT,
      "--keep-in-output=README.md",
      `--output=${path.join("checkout-1", "features")}`,
      "--message-format=json",
    ],
  ]);
  assert.deepEqual(used.siteBranch.steps, ["check out", "push Remove the site's version feature-login"]);
  assert.deepEqual(used.runner.logged, ["The site's version feature-login is removed from gh-pages."]);
  assert.equal(used.runner.outputs.get("address"), "");
});

test("a version the site does not hold leaves the branch as it is, and the step passes", async () => {
  const { used, run } = removing(["unchanged"], ghgReport({ outcome: "nothing-to-remove", output: null }));
  await run();
  assert.deepEqual(used.runner.logged, ["The site on gh-pages is already up to date."]);
  assert.equal(used.runner.outputs.get("address"), "");
});
