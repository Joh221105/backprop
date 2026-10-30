/** Small text fixes applied before content markdown is rendered. */

/** A line that holds nothing but a $$...$$ formula. */
const ONE_LINE_DISPLAY_MATH = /^([ \t]*)\$\$(.+?)\$\$[ \t]*$/gm;

/**
 * remark-math only treats $$...$$ as display math when the $$ fences sit on
 * their own lines. Authors often write a display formula on one line, so a
 * line that is nothing but $$...$$ is split into the fenced form. Inline
 * $$...$$ inside a sentence is left alone.
 */
export function displayMathOnOwnLines(text: string): string {
  const fence = "$$";
  return text.replace(ONE_LINE_DISPLAY_MATH, (_match, indent: string, body: string) =>
    [indent + fence, indent + body.trim(), indent + fence].join("\n"),
  );
}
