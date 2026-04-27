import katex from "katex";
import "katex/dist/katex.min.css";

/**
 * Splits `text` on `$...$` delimiters and renders inline math segments
 * via KaTeX. Plain-text segments are rendered as-is. Falls back to the
 * raw `$...$` string if KaTeX throws (e.g. unknown command).
 *
 * `preserveNewlines` — converts \n to <br /> so pre-wrap rubric text
 * keeps its line breaks when rendered via dangerouslySetInnerHTML.
 */
export function MathText({
  text,
  className,
  preserveNewlines,
}: {
  text: string;
  className?: string;
  preserveNewlines?: boolean;
}) {
  const html = renderMathText(text, preserveNewlines);
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

// Plain-text segments are injected as raw HTML by the wrapping span, so any
// `<`/`>`/`&` in the source (e.g. cleaned rubrics with `0<x<100`) would break
// HTML parsing. Escape plain text; KaTeX output is already valid HTML and
// safe under `trust: false` (no \href, no \htmlClass, etc).
function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderMathLine(line: string): string {
  const parts: string[] = [];
  let cursor = 0;
  for (const match of line.matchAll(/\$([^$\n]+)\$/g)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      parts.push(escapeHtml(line.slice(cursor, start)));
    }
    const math = match[1] ?? "";
    try {
      parts.push(
        katex.renderToString(math.trim(), {
          throwOnError: false,
          output: "html",
          trust: false,
        }),
      );
    } catch {
      parts.push(escapeHtml(`$${math}$`));
    }
    cursor = start + match[0].length;
  }
  if (cursor < line.length) {
    parts.push(escapeHtml(line.slice(cursor)));
  }
  return parts.join("");
}

function renderMathText(text: string, preserveNewlines = false): string {
  if (preserveNewlines) {
    // Collapse PDF soft-wraps: a newline followed by a lowercase Polish letter
    // is a word-wrap artifact, not a structural break — join with a space.
    const joined = text.replace(/([^\n])\n([a-ząćęłńóśźż])/g, "$1 $2");
    return joined.split("\n").map(renderMathLine).join("<br />");
  }
  return renderMathLine(text);
}
