# Changelog

Every release of gherkin-glass-action, the GitHub Action that installs `ghg` and builds a site with it. Each section is written before its release, from the changelog entries its commits carry, as [CONTRIBUTING.md](CONTRIBUTING.md), "Releases", describes, and becomes the notes of its [GitHub release](https://github.com/marlon-sousa/gherkin-glass-action/releases). Versions follow [Semantic Versioning](https://semver.org/), and the major version is that of the `ghg` the action installs.

## [2.2.0]

### Changed

- `preview` always shows the pull request as a whole, its head against its base. When a later push leaves it nothing to preview, because with `changed-only` it adds or changes no feature file, or because no feature file is left in the input folder, the earlier preview is removed and its comment says why, rather than the preview of an earlier push staying. A later push that gives it feature files again brings the preview back.

## [2.1.0]

### Added

- `publish` and `preview` take every option of the command of ghg they run, as the root action takes those of `ghg build`: `source-link`, `allow-unnamed`, `collapse-rules`, `collapse-scenarios`, `show-tree`, `inline-backgrounds`, `accent-light`, `accent-dark` and `tag-link`, three lines for each link, and `publish` also `replace-existing-version`. So a version or a preview can link each feature file to its source at the commit it was built from, without writing `source_link` into the configuration file first.

## [2.0.0]

### Added

- The action, `marlon-sousa/gherkin-glass-action@v2`, installs ghg, by default the newest stable ghg 2.x, checked against the release's `SHA256SUMS`, and puts it on the `PATH`, on Linux and Windows on x86-64 or ARM64, and macOS on Intel or Apple silicon.
- With `build: true`, the action runs `ghg build`, with an input for each of its options: `config`, `input`, `output`, `title`, `front-page`, `only`, `keep-in-output`, one pattern on each line, `source-link`, `allow-unnamed`, `collapse-rules`, `collapse-scenarios`, `show-tree`, `inline-backgrounds`, `accent-light`, `accent-dark`, `tag-link`, three lines for each link, and `replace-existing-version`.
- When `ghg-version` names a ghg too old for an option the action would pass, the action stops before downloading it, with one error for each such option, such as `source-link needs ghg 2.0.0 or newer, not 1.1.0.`
- Each problem a command of ghg reports on a file and a line is an error annotation on that file and line, in a later step that runs `ghg build` itself too.
- A build that finds no feature file passes and writes nothing.
- The outputs `ghg-version` and `site` give the release of ghg installed and the folder the site was written into.
- The publish action, `marlon-sousa/gherkin-glass-action/publish@v2`, adds a version of the site to a folder of the branch GitHub Pages serves, its root included, with `ghg version add`, named by `version-name` or by the tag or branch that ran, and gives its address as the output `address`; on a `delete` event, it removes the version of the branch or tag deleted, with `ghg version remove`.
- The preview action, `marlon-sousa/gherkin-glass-action/preview@v2`, adds a pull request's preview beside the site's versions with `ghg preview add`, with the pull request's number in its title and its address in a comment and as the output `address`, removes it with `ghg preview remove` when the pull request closes, and leaves it as it is after a push that changes none of its files; with `changed-only: true`, it shows only the feature files the pull request changes; a pull request from a fork gets no preview, and the step passes.
- The publish and preview actions make the branch Pages serves when it is missing, and say how to set Pages to it, keep `.nojekyll` and `CNAME`, and what `keep-in-output` or the configuration file's `keep_in_output` names, publish nothing when there is no feature file to build, try a push again when another reached or held the branch first, and work on GitHub Enterprise Server with the workflow's own server and token.

### Changed

- The actions install and build with ghg 2.x only, and `@v2` replaces `@v1`, which is no longer released; ghg 2 refuses a folder that ghg 1 wrote, such as one v1 published, which must be emptied, or its branch made again, before v2 publishes there.
- The sentences a command of ghg stops with name the command that ran, such as `ghg version add stopped with status 1.`, rather than `ghg build` in every action.

### Removed

- The inputs `version-name` and `preview` of the root action, which ghg 2's `ghg build` no longer takes.
