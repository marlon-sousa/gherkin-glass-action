Feature: Publishing a version of the site
  The publish action adds a version of the site beside the versions already on the branch Pages
  serves, and removes it when its branch or tag is deleted (docs/BEHAVIOUR.md, "The publish
  action").

  Background:
    Given the repository holds the feature file "features/shop/basket.feature"
    And Pages deploys from the branch "gh-pages", serving "/"

  @rule-19 @rule-22 @rule-23
  Scenario: A version goes into its folder, beside what the branch already holds
    Given the branch "gh-pages" holds:
      | .nojekyll  |
      | CNAME      |
      | index.html |
    When a push runs the publish action with:
      | ghg-version | 2.0.0    |
      | folder      | features |
    Then the action passes
    And the branch "gh-pages" holds "features/main/index.html"
    And the branch "gh-pages" holds "index.html"
    And the newest commit of "gh-pages" says "Publish the site's version main"
    And the log says "The site is published on gh-pages, at https://owner.github.io/repo/features/main/."
    And the output "address" is "https://owner.github.io/repo/features/main/"

  @rule-19
  Scenario: Each option of ghg version add that sets how a version is built is an input
    Given the branch "gh-pages" holds:
      | .nojekyll |
    When a push runs the publish action with:
      | ghg-version    | 2.0.0                                       |
      | source-link    | https://example.com/blob/main/{path}#L{line} |
      | collapse-rules | true                                        |
      | tag-link       | @wip\nhttps://example.com/wip\nWork in progress |
    Then the action passes
    And the file "data/versions/main.json" of the branch "gh-pages" says "https://example.com/blob/main/"
    And the file "data/versions/main.json" of the branch "gh-pages" says "https://example.com/wip"

  @rule-19
  Scenario: A link of tag-link that is not three lines stops the action before anything is downloaded
    When a push runs the publish action with:
      | ghg-version | 2.0.0                          |
      | tag-link    | @wip\nhttps://example.com/wip |
    Then the action fails with "tag-link must give each link as three lines, its pattern, its address and its text, but its link 1 has 2."
    And the log does not say "ghg 2.0.0 is installed."

  @rule-23
  Scenario: replace-existing-version false keeps a version already published, and stops the action
    Given the branch "gh-pages" holds:
      | .nojekyll |
    And a push has published the site
    When a push runs the publish action with:
      | ghg-version              | 2.0.0 |
      | replace-existing-version | false |
    Then the action fails with "ghg version add stopped with status 1."
    And the branch "gh-pages" has 2 commits

  @rule-23
  Scenario: A folder that holds what ghg did not write is refused
    Given the branch "gh-pages" holds:
      | .nojekyll |
      | README.md |
    When a push runs the publish action with:
      | ghg-version | 2.0.0 |
    Then the action fails with "ghg version add stopped with status 1."
    And the branch "gh-pages" has 1 commit

  @rule-23
  Scenario: Nothing to build publishes nothing
    Given the repository holds the file "docs/notes.md" with "Not a feature file."
    And the branch "gh-pages" holds:
      | .nojekyll |
    When a push runs the publish action with:
      | ghg-version | 2.0.0 |
      | input       | docs  |
    Then the action passes
    And the log says "ghg read no feature file, so nothing is published."
    And the output "address" is ""
    And the branch "gh-pages" has 1 commit

  @rule-23
  Scenario: A branch with / in its name is a version named with -
    Given the branch "gh-pages" holds:
      | .nojekyll |
    When a push of the branch "feature/login" runs the publish action with:
      | ghg-version | 2.0.0 |
    Then the action passes
    And the branch "gh-pages" holds "feature-login/index.html"
    And the newest commit of "gh-pages" says "Publish the site's version feature-login"

  @rule-31
  Scenario: A deleted branch's version is removed
    Given the branch "gh-pages" holds:
      | .nojekyll |
    And a push of the branch "feature/login" has published the site
    And a push has published the site
    When the branch "feature/login" is deleted, and runs the publish action with:
      | ghg-version | 2.0.0 |
    Then the action passes
    And the log says "ghg 2.0.0 is installed."
    And the branch "gh-pages" does not hold "feature-login"
    And the branch "gh-pages" holds "main/index.html"
    And the newest commit of "gh-pages" says "Remove the site's version feature-login"
    And the log says "The site's version feature-login is removed from gh-pages."
    And the output "address" is ""

  @rule-31
  Scenario: A deleted branch without a version leaves the branch as it is
    Given the branch "gh-pages" holds:
      | .nojekyll |
    And a push has published the site
    When the branch "feature/login" is deleted, and runs the publish action with:
      | ghg-version | 2.0.0 |
    Then the action passes
    And the log says "The site on gh-pages is already up to date."
    And the branch "gh-pages" has 2 commits
