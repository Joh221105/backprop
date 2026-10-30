/**
 * Renders content text: markdown + KaTeX math, with every mention of another
 * written concept's term turned into a link that shows its definition on
 * hover or focus (PRD: Navigation).
 */
import { type ReactNode, useId, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { displayMathOnOwnLines } from "../../core/markdown.ts";
import { splitByTerms, type TermMatcher } from "../../core/term-links.ts";
import { href } from "../router.ts";
import { useApp } from "../state.tsx";

interface MarkdownProps {
  text: string;
  /** Concepts never to link (normally the concept whose page this is). */
  skip?: string[];
  /** Render without a wrapping block (for short inline text such as option labels). */
  inline?: boolean;
  /** Turn off term linking (e.g. for flashcard fronts, where a link could give the answer away). */
  noLinks?: boolean;
}

export function Markdown({ text, skip = [], inline = false, noLinks = false }: MarkdownProps) {
  const { matcher, content } = useApp();
  const skipKey = skip.join(",");
  const remarkPlugins = useMemo(
    () => [remarkGfm, remarkMath, ...(noLinks ? [] : [[remarkTermLinks, { matcher, skip: new Set(skip) }]])],
    // skip is compared by value (skipKey) so a new array each render does not rebuild the plugins.
    [matcher, skipKey, noLinks],
  );

  const Wrapper = inline ? "span" : "div";
  const source = inline ? text : displayMathOnOwnLines(text);
  return (
    <Wrapper className={inline ? "md md-inline" : "md"}>
      <ReactMarkdown
        // react-markdown's plugin list type is loose; our plugin follows the unified API.
        remarkPlugins={remarkPlugins as never}
        rehypePlugins={[rehypeKatex]}
        components={{
          a: ({ href: target, children, ...rest }) => {
            const conceptId = (rest as Record<string, unknown>)["data-concept"];
            if (typeof conceptId === "string") {
              return <TermLink conceptId={conceptId} definition={content.concepts[conceptId]?.definition ?? ""}>{children}</TermLink>;
            }
            // External links are not expected offline; render them as plain text if present.
            return target?.startsWith("#") ? <a href={target}>{children}</a> : <span>{children}</span>;
          },
          p: ({ children }) => (inline ? <span>{children}</span> : <p>{children}</p>),
        }}
      >
        {source}
      </ReactMarkdown>
    </Wrapper>
  );
}

/** A link to a concept with a small definition preview on hover and keyboard focus. */
function TermLink({ conceptId, definition, children }: { conceptId: string; definition: string; children: ReactNode }) {
  const tooltipId = useId();
  return (
    <span className="term">
      <a href={href.concept(conceptId)} className="term-link" aria-describedby={tooltipId}>
        {children}
      </a>
      <span role="tooltip" id={tooltipId} className="term-tip">
        {definition}
      </span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// remark plugin: turn term mentions in text nodes into links
// ---------------------------------------------------------------------------

/** Just the parts of an mdast node this plugin touches. */
interface MdNode {
  type: string;
  value?: string;
  url?: string;
  children?: MdNode[];
  data?: { hProperties?: Record<string, string> };
}

/** Never link inside these (code, math, existing links, raw HTML). */
const NO_LINK_INSIDE = new Set(["link", "linkReference", "inlineCode", "code", "inlineMath", "math", "definition", "html"]);

function remarkTermLinks(options: { matcher: TermMatcher; skip: Set<string> }) {
  return (tree: MdNode) => {
    const linked = new Set<string>(); // each concept links once per text block
    const walk = (node: MdNode) => {
      if (!node.children || NO_LINK_INSIDE.has(node.type)) return;
      const next: MdNode[] = [];
      for (const child of node.children) {
        if (child.type === "text" && child.value) {
          for (const segment of splitByTerms(child.value, options.matcher, linked, options.skip)) {
            next.push(
              segment.conceptId
                ? {
                    type: "link",
                    url: href.concept(segment.conceptId),
                    data: { hProperties: { "data-concept": segment.conceptId } },
                    children: [{ type: "text", value: segment.text }],
                  }
                : { type: "text", value: segment.text },
            );
          }
        } else {
          walk(child);
          next.push(child);
        }
      }
      node.children = next;
    };
    walk(tree);
  };
}
