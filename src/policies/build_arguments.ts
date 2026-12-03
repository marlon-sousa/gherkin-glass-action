// Policy: the arguments of ghg build, from the action's inputs.

export interface BuildOption {
  readonly name: string;
  /** lines takes one value on each line, and links three lines for each link, an empty line between links. */
  readonly takes: "value" | "lines" | "links";
}

/** In the order ghg build --help lists them. */
export const BUILD_OPTIONS: readonly BuildOption[] = [
  { name: "config", takes: "value" },
  { name: "input", takes: "value" },
  { name: "output", takes: "value" },
  { name: "title", takes: "value" },
  { name: "front-page", takes: "value" },
  { name: "only", takes: "value" },
  { name: "keep-in-output", takes: "lines" },
  { name: "source-link", takes: "value" },
  { name: "allow-unnamed", takes: "value" },
  { name: "collapse-rules", takes: "value" },
  { name: "collapse-scenarios", takes: "value" },
  { name: "show-tree", takes: "value" },
  { name: "inline-backgrounds", takes: "value" },
  { name: "accent-light", takes: "value" },
  { name: "accent-dark", takes: "value" },
  { name: "tag-link", takes: "links" },
  { name: "replace-existing-version", takes: "value" },
];

export const ACTION_OPTIONS: readonly string[] = ["message-format"];

export const OWN_INPUTS: readonly string[] = ["ghg-version", "build", "token"];

// The parts of a link of --tag-link: its pattern, its address and its text.
const LINK_PARTS = 3;

/** Or the sentence the action stops with. */
export function buildAsked(input: string): boolean | { readonly problem: string } {
  if (input === "true") return true;
  if (input === "false" || input === "") return false;
  return { problem: "build must be true or false." };
}

/** The arguments after build itself, or the sentence the action stops with for a link of tag-link that is not three lines. */
export function buildArguments(
  inputOf: (name: string) => string,
): readonly string[] | { readonly problem: string } {
  const passed: string[] = [];
  for (const option of BUILD_OPTIONS) {
    const value = inputOf(option.name);
    if (option.takes === "value") {
      if (value !== "") passed.push(`--${option.name}=${value}`);
      continue;
    }
    if (option.takes === "lines") {
      passed.push(...linesOf(value).map((line) => `--${option.name}=${line}`));
      continue;
    }
    const links = linksOf(value);
    const wrong = links.findIndex((link) => link.length !== LINK_PARTS);
    const wrongLink = links[wrong];
    if (wrongLink !== undefined) {
      return {
        problem: `${option.name} must give each link as three lines, its pattern, its address and its text, but its link ${wrong + 1} has ${wrongLink.length}.`,
      };
    }
    passed.push(...links.flatMap((link) => [`--${option.name}`, ...link]));
  }
  return passed;
}

/** Without the lines that are empty or of white space only. */
export function linesOf(input: string): readonly string[] {
  return input.split(/\r?\n/).filter((line) => line.trim() !== "");
}

// The groups of lines between lines that are empty or of white space only.
function linksOf(input: string): readonly (readonly string[])[] {
  return input
    .split(/\r?\n[^\S\r\n]*(?=\r?\n|$)/)
    .map(linesOf)
    .filter((link) => link.length > 0);
}
