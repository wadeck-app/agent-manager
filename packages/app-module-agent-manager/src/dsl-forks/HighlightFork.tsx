/**
 * @fork
 * @upstream HighlightedText
 * @lacks support for fuzzy multiple-term search with styled highlight spans and data-match tracking
 * @considered HighlightedText
 */

export function HighlightFork({ parts }: { parts: { text: string; lit: boolean }[] }) {
  return (
    <>
      {parts.map((part, index) =>
        part.lit ? (
          <span key={index} data-match="" className="font-semibold text-primary">
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </>
  );
}
