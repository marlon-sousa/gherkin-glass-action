// Tests rules 7, 8 and 9: the arguments of ghg build, from every input of action.yml.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BUILD_OPTIONS, OWN_INPUTS, buildArguments, buildAsked, linesOf } from "../../src/policies/build_arguments.ts";

function argumentsOf(inputs: Record<string, string>) {
  return buildArguments((name) => inputs[name] ?? "");
}

test("build is false by default, and true only when it says so", () => {
  assert.equal(buildAsked(""), false);
  assert.equal(buildAsked("false"), false);
  assert.equal(buildAsked("true"), true);
  for (const input of ["yes", "True", "1"]) {
    assert.deepEqual(buildAsked(input), { problem: "build must be true or false." }, input);
  }
});

test("empty inputs are left out, so that the configuration file applies", () => {
  assert.deepEqual(argumentsOf({}), []);
  assert.deepEqual(argumentsOf({ "tag-link": "\n  \n" }), []);
});

test("each input that is not empty is passed as --<name>=<value>, in the order of ghg build --help", () => {
  assert.deepEqual(
    argumentsOf({
      "replace-existing-version": "false",
      "accent-dark": "#8cc4ff",
      "show-tree": "true",
      "source-link": "https://example.com/{path}#L{line}",
      only: "changed.txt",
      "front-page": "front.md",
      title: "The suite, = with an equals",
      output: "public",
      input: "specs folder",
      config: "docs/ghg.toml",
    }),
    [
      "--config=docs/ghg.toml",
      "--input=specs folder",
      "--output=public",
      "--title=The suite, = with an equals",
      "--front-page=front.md",
      "--only=changed.txt",
      "--source-link=https://example.com/{path}#L{line}",
      "--show-tree=true",
      "--accent-dark=#8cc4ff",
      "--replace-existing-version=false",
    ],
  );
});

test("keep-in-output is passed once for each line, in their order, without the empty ones", () => {
  assert.deepEqual(argumentsOf({ "keep-in-output": ".nojekyll\n\n  \r\nnotes/\r\n!notes/draft.md" }), [
    "--keep-in-output=.nojekyll",
    "--keep-in-output=notes/",
    "--keep-in-output=!notes/draft.md",
  ]);
  assert.deepEqual(linesOf(""), []);
});

test("a value that is neither true nor false is passed as it is, for ghg to refuse", () => {
  assert.deepEqual(argumentsOf({ "allow-unnamed": "yes" }), ["--allow-unnamed=yes"]);
});

test("tag-link passes each link of three lines as --tag-link and its three values, in their order", () => {
  const input = "@issue-(\\d+)\nhttps://github.com/owner/repo/issues/$1\nIssue $1\n  \r\n\n@jira-(\\w+)\r\nhttps://jira.example.com/$1\r\nTicket $1\n";
  assert.deepEqual(argumentsOf({ "tag-link": input }), [
    "--tag-link",
    "@issue-(\\d+)",
    "https://github.com/owner/repo/issues/$1",
    "Issue $1",
    "--tag-link",
    "@jira-(\\w+)",
    "https://jira.example.com/$1",
    "Ticket $1",
  ]);
});

test("a link of tag-link that is not three lines stops the action, naming the link", () => {
  const sentence = (link: number, count: number) => ({
    problem: `tag-link must give each link as three lines, its pattern, its address and its text, but its link ${link} has ${count}.`,
  });
  assert.deepEqual(argumentsOf({ "tag-link": "a\nb\nc\n\nd\ne" }), sentence(2, 2));
  assert.deepEqual(argumentsOf({ "tag-link": "a\nb\nc\nd" }), sentence(1, 4));
});

test("every input of action.yml is passed to the build, or is one of the action's own", () => {
  const actionYml = readFileSync(new URL("../../action.yml", import.meta.url), "utf8");
  const inputsSection = actionYml.split(/^inputs:$/m)[1]?.split(/^\S/m)[0] ?? "";
  const inputs = [...inputsSection.matchAll(/^ {2}([a-z-]+):$/gm)].map((match) => match[1]);
  assert.deepEqual(inputs, [...OWN_INPUTS, ...BUILD_OPTIONS.map((option) => option.name)]);
  const every = Object.fromEntries(BUILD_OPTIONS.map((option) => [option.name, option.takes === "links" ? "a\nb\nc" : "x"]));
  const passed = argumentsOf(every);
  assert.ok(Array.isArray(passed));
  assert.deepEqual(new Set(passed.flatMap((argument) => /^--([a-z-]+)/.exec(argument)?.[1] ?? [])), new Set(BUILD_OPTIONS.map((option) => option.name)));
});
