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

function renderMathText(text: string, preserveNewlines = false): string {
  let result = text.replace(/\$([^$\n]+)\$/g, (_match, math: string) => {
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

  if (preserveNewlines) {
    result = result.replace(/\n/g, "<br />");
  }

  return result;
}
