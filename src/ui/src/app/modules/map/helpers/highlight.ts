import { splitHighlightedLines } from './node-panel.logic';

/** Loads the highlighter on first use (lazy chunk); null when it fails: the code stays plain. */
export async function highlight(text: string): Promise<string[] | null> {
  try {
    const [core, typescript] = await Promise.all([
      import('highlight.js/lib/core'),
      import('highlight.js/lib/languages/typescript'),
    ]);
    const hljs = core.default;
    if (!hljs.getLanguage('typescript')) hljs.registerLanguage('typescript', typescript.default);
    const result = hljs.highlight(text, { language: 'typescript', ignoreIllegals: true });
    return splitHighlightedLines(result.value);
  } catch {
    return null;
  }
}
