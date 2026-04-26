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

function renderMathLine(line: string): string {
  return line.replace(/\$([^$\n]+)\$/g, (_match, math: string) => {
    try {
      return katex.renderToString(math.trim(), {
        throwOnError: false,
        output: "html",
        trust: false,
      });
    } catch {
      return `$${math}$`;
    }
  });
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
