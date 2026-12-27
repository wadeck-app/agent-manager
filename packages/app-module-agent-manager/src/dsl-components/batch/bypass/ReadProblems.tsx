import { Banner, type BannerVariant, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { mergeReadProblems, type ReadProblemLine } from './batchBypass.js';

/**
 * The reads that failed in a batch dialog, in ONE banner: what the dialog does about them, a line per failed read (the sessions, the server's words), then the
 * fix they all share once. Nothing is shown without a problem.
 */
export function ReadProblems({ variant, intro, outro, problems }: { variant: BannerVariant; intro: string; outro: string; problems: readonly ReadProblemLine[] }) {
  if (problems.length === 0) {
    return null;
  }
  const merged = mergeReadProblems(problems);
  return (
    <Banner variant={variant}>
      <VerticalStack data-read-problems="" gap="gap-1">
        {intro === '' ? null : <Text text={intro} />}
        <VerticalStack as="ul" gap="gap-1">
          {merged.lines.map((line) => (
            <VerticalStack key={`${line.who}|${line.text}`} as="li" gap="gap-0">
              <Text text="">
                <Text text={line.who} weight="medium" />
                <Text text={`: ${line.text}`} />
              </Text>
            </VerticalStack>
          ))}
        </VerticalStack>
        {merged.shared === '' ? null : <Text text={merged.shared} />}
        {outro === '' ? null : <Text text={outro} />}
      </VerticalStack>
    </Banner>
  );
}
