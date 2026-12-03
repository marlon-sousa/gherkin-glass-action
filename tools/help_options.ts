// Tool: the options of a command of ghg that its --help lists.

/** ghg 2.0.0 lists them, with --help and --version, which are left out, under the heading "Options:", one a line, such as "  --input <folder>: the folder of feature files to read". */
export function optionsOfHelp(help: string): readonly string[] {
  const options: string[] = [];
  let inside = false;
  for (const line of help.split(/\r?\n/)) {
    if (/^\S/.test(line)) inside = line.startsWith("Options:");
    const option = inside ? /^\s+--([a-z][a-z-]*)[\s:,]/.exec(line) : null;
    if (option?.[1] !== undefined && option[1] !== "help" && option[1] !== "version") options.push(option[1]);
  }
  return options;
}
