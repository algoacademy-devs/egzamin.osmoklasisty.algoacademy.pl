import katex from "katex";

/**
 * Splits `text` on `$...$` delimiters and renders inline math segments
 * via KaTeX. Plain-text segments are rendered as-is. Falls back to the
 * raw `$...$` string if KaTeX throws (e.g. unknown command).
 *
 * Accepts an optional `className` applied to the wrapping `<span>`.
 */
export function MathText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const html = renderMathText(text);
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function renderMathText(text: string): string {
  return text.replace(/\$([^$\n]+)\$/g, (_match, math: string) => {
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
