/**
 * @fork
 * @upstream none
 * @lacks HighlightedText takes one query, not fuzzy terms or explicit ranges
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
