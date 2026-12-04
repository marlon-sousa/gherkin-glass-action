// Policy: the comment that gives a pull request its preview's address, or says why it has none.

/** The comment's first line, by which the action finds it again. */
export const PREVIEW_COMMENT_MARKER = "<!-- gherkin-glass-action preview -->";

export function previewCommentOf(address: string, builtFrom: string | undefined): string {
  const commitLine = builtFrom === undefined ? "" : `<!-- built from ${builtFrom} -->\n`;
  return `${PREVIEW_COMMENT_MARKER}\n${commitLine}The preview of this pull request's feature files is at ${address}.`;
}

/** Undefined when the comment names no commit. */
export function builtFromOf(body: string): string | undefined {
  return /^<!-- built from ([0-9a-f]+) -->$/m.exec(body)?.[1];
}

export const NO_CHANGED_FEATURE_FILE = "This pull request adds or changes no feature file, so it has no preview.";

export const NO_FEATURE_FILE_LEFT = "This pull request leaves no feature file in the input folder, so it has no preview.";

export type NoPreviewReason = typeof NO_CHANGED_FEATURE_FILE | typeof NO_FEATURE_FILE_LEFT;

export function emptyPreviewCommentOf(reason: NoPreviewReason, builtFrom: string | undefined): string {
  const commitLine = builtFrom === undefined ? "" : `<!-- built from ${builtFrom} -->\n`;
  return `${PREVIEW_COMMENT_MARKER}\n${commitLine}${reason}`;
}

export const REMOVED_PREVIEW_COMMENT = `${PREVIEW_COMMENT_MARKER}\nThe preview of this pull request was removed when it closed.`;

export function previewCommentAmong<T extends { readonly body: string }>(comments: readonly T[]): T | undefined {
  return comments.find((comment) => comment.body.startsWith(PREVIEW_COMMENT_MARKER));
}
