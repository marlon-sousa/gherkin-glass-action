// Tests rules 7, 10, 18 and 19: how a command of ghg ended, from the JSON object it prints.

import assert from "node:assert/strict";
import { test } from "node:test";
import { ghgReportOf } from "../../src/policies/ghg_report.ts";

const NO_REPORT = { problem: "ghg build gave no report of how it ended." };

test("a site built gives the folder it was written into", () => {
  const printed =
    '{"outcome":"built","output":"docs/site","version":null,"features":1,"scenarios":2,"notes":[],"errors":[]}\n';
  assert.deepEqual(ghgReportOf(printed, "build"), { outcome: "built", output: "docs/site" });
});

test("nothing to build is told apart", () => {
  const printed = '{"outcome":"nothing-to-build","output":null,"version":null,"features":null,"scenarios":null,"notes":[],"errors":[]}';
  assert.deepEqual(ghgReportOf(printed, "build"), { outcome: "nothing-to-build" });
});

test("a build stopped gives its problems, a line or none", () => {
  const errors = '[{"path":"a.feature","line":3,"message":"Syntax error."},{"path":"b.feature","line":null,"message":"cannot be read: denied"}]';
  assert.deepEqual(ghgReportOf(`{"outcome":"stopped","output":null,"errors":${errors}}\r\n`, "build"), {
    outcome: "stopped",
    errors: [
      { path: "a.feature", line: 3, message: "Syntax error." },
      { path: "b.feature", line: undefined, message: "cannot be read: denied" },
    ],
  });
});

test("the object is read from the last line, whatever came before it", () => {
  assert.deepEqual(ghgReportOf('something else\n{"outcome":"built","output":"site"}\n', "build"), { outcome: "built", output: "site" });
});

test("anything else is no report", () => {
  for (const printed of ["", "\n", "not json", "[]", "null", '{"outcome":"built"}', '{"outcome":"stopped"}', '{"outcome":"done"}']) {
    assert.deepEqual(ghgReportOf(printed, "build"), NO_REPORT, printed);
  }
});

test("a version or a preview removed, or none to remove, is told apart", () => {
  for (const outcome of ["removed", "nothing-to-remove"]) {
    assert.deepEqual(ghgReportOf(`{"outcome":"${outcome}","output":"site","errors":[]}`, "version remove"), { outcome });
  }
});

test("no report names the command run", () => {
  assert.deepEqual(ghgReportOf("", "preview remove"), { problem: "ghg preview remove gave no report of how it ended." });
});
