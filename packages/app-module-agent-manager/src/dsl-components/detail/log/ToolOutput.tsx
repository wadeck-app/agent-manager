import { useState } from 'react';
import { ButtonAction } from '@wadeck-app/dsl-ui';
import { CopyButton } from './CopyButton.js';
import { capOutput, formatBytes } from './format.js';
import { LOG_META, LOG_MONO, OUTPUT_CAP_CHARS, OUTPUT_CAP_LINES } from './sizes.js';

export function ToolOutput({ text, bytes }: { text: string; bytes?: number }) {
  const [all, setAll] = useState(false);
  const capped = capOutput(text, OUTPUT_CAP_CHARS, OUTPUT_CAP_LINES);
  const shown = all || !capped.cut ? text : capped.text;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className={`${LOG_META} text-muted`}>Output{bytes === undefined ? '' : ` (${formatBytes(bytes)})`}</span>
        <CopyButton text={text} label="Copy output" />
      </div>
      <pre className={`max-h-96 overflow-auto whitespace-pre-wrap break-words bg-surface-deeper rounded p-2 ${LOG_MONO}`}>{shown}</pre>
      {capped.cut ? (
        <div className="self-start">
          <ButtonAction variant="link" size="xs" onClick={() => setAll(!all)} label={all ? 'Show less' : `Show more (${capped.hiddenChars} more characters)`} />
        </div>
      ) : null}
    </div>
  );
}
