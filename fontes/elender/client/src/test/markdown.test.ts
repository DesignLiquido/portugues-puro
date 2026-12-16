import * as assert from 'assert';
import * as path from 'node:path';
import type { MarkdownIt } from '../markdown';
import { createMarkdownExtension } from '../markdown';

suite('Português Puro Markdown preview', () => {
  test('Highlights POP fences with the language grammar and escapes source text', async () => {
    const extension = await createMarkdownExtension(
      path.resolve(__dirname, '../../../')
    );
    let fallbackCalls = 0;
    const markdown: MarkdownIt = {
      options: {
        highlight: () => {
          fallbackCalls += 1;
          return 'fallback';
        }
      }
    };
    extension.extendMarkdownIt(markdown);

    const html = markdown.options.highlight('Retorne 42.', 'PoP', '');
    assert.match(html ?? '', /pop-keyword/);
    assert.match(html ?? '', /pop-number/);
    const escaped = markdown.options.highlight("\"<script>\"", 'pop', '');
    assert.match(escaped ?? '', /&lt;script&gt;/);
    assert.doesNotMatch(escaped ?? '', /<script>/);
    assert.equal(markdown.options.highlight('code', 'javascript', ''), 'fallback');
    assert.equal(fallbackCalls, 1);
  });
});
