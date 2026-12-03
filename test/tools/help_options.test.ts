// Tests rule 9: reading the options of ghg build from its help.

import assert from "node:assert/strict";
import { test } from "node:test";
import { optionsOfHelp } from "../../tools/help_options.ts";

// ghg 2.0.0's help, as ghg build --help prints it.
const HELP = `ghg build: reads the feature files and writes a site without versions, or reports every file that cannot be read.

Usage: ghg build [options]

Options:
  --config <file>: the configuration file to read, instead of ghg.toml in the current folder.
  --input <folder>: the folder of feature files to read, instead of the configuration's input.
  --output <folder>: the folder to write the site into, instead of the configuration's output.
  --title <text>: the site's title, instead of the configuration's title.
  --front-page <file>: the Markdown template of the site's front page, instead of the configuration's front_page.
  --only <file>: builds the site from the feature files the file lists, one path on each line, alone. --only - reads the list from standard input.
  --keep-in-output <pattern>: leaves alone what the pattern matches in the output folder, in the gitignore syntax, instead of the configuration's keep_in_output. Give it once for each pattern.
  --source-link <address>: the address of each feature file's source, with {path} and {line}, instead of the configuration's source_link.
  --allow-unnamed <true or false>: whether features, rules and scenarios may have no name, instead of the configuration's allow_unnamed.
  --collapse-rules <true or false>: whether rules start collapsed, instead of the configuration's collapse_rules.
  --collapse-scenarios <true or false>: whether scenarios and backgrounds start collapsed, instead of the configuration's collapse_scenarios.
  --show-tree <true or false>: whether the folder tree is shown when a reader first opens the site, instead of the configuration's show_tree.
  --inline-backgrounds <true or false>: whether pages start with the backgrounds inside each scenario expanded, instead of the configuration's inline_backgrounds.
  --accent-light <colour>: the light theme's accent colour, such as "#0b4f9c", instead of the configuration's accent_light.
  --accent-dark <colour>: the dark theme's accent colour, such as "#8cc4ff", instead of the configuration's accent_dark.
  --tag-link <pattern> <address> <text>: links the tags the pattern matches to that address, with that text. Give it once for each link; the links given replace the configuration's tag_links.
  --replace-existing-version <true or false>: whether a build replaces the site or the version an earlier build wrote, instead of the configuration's replace_existing_version.
  --message-format <format>: human, the default, or json, which also prints one JSON object to standard output saying how the command ended, for a program to read.
  --help, -h: prints this help.
  --version, -V: prints the version.
`;

test("the options of ghg build are those under Options, in order, without --help and --version", () => {
  assert.deepEqual(optionsOfHelp(HELP), [
    "config",
    "input",
    "output",
    "title",
    "front-page",
    "only",
    "keep-in-output",
    "source-link",
    "allow-unnamed",
    "collapse-rules",
    "collapse-scenarios",
    "show-tree",
    "inline-backgrounds",
    "accent-light",
    "accent-dark",
    "tag-link",
    "replace-existing-version",
    "message-format",
  ]);
});

test("only the options under the heading Options count, whatever the line endings", () => {
  assert.deepEqual(optionsOfHelp("Options:\r\n  --watch: watches.\r\nOther:\r\n  --port <number>: a port."), ["watch"]);
});

test("a help without the heading lists none", () => {
  assert.deepEqual(optionsOfHelp("Usage: ghg <command>\n  --input <folder>: a folder.\n"), []);
});
