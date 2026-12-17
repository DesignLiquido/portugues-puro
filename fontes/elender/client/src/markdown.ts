import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import {
  createOnigScanner,
  createOnigString,
  loadWASM
} from 'vscode-oniguruma';
import {
  IGrammar,
  parseRawGrammar,
  Registry
} from 'vscode-textmate';

const scopeName = 'source.escopo.pop';

export interface MarkdownIt {
  options: {
    highlight?: (
      code: string,
      language: string,
      attributes: string
    ) => string | null | undefined;
  };
}

export interface MarkdownItExtension {
  extendMarkdownIt(markdown: MarkdownIt): MarkdownIt;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, character => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

function tokenClass(scopes: string[]): string | undefined {
  for (const scope of scopes.toReversed()) {
    if (scope.startsWith('comment')) {
      return 'comment';
    }
    if (scope.startsWith('string')) {
      return 'string';
    }
    if (scope.startsWith('constant.numeric')) {
      return 'number';
    }
    if (scope.startsWith('constant.language')) {
      return 'constant';
    }
    if (scope.startsWith('support.type')) {
      return 'type';
    }
    if (
      scope.startsWith('keyword') ||
      scope.startsWith('storage') ||
      scope.startsWith('invalid')
    ) {
      return 'keyword';
    }
    if (scope.startsWith('variable') || scope.startsWith('entity.name')) {
      return 'variable';
    }
    if (scope.startsWith('punctuation')) {
      return 'punctuation';
    }
    if (scope.startsWith('markup.underline.link')) {
      return 'link';
    }
  }
  return undefined;
}

function highlight(grammar: IGrammar, code: string): string {
  const lines = code.split(/\r?\n/);
  let state = null;
  const html = lines.map((line, lineIndex) => {
    const result = grammar.tokenizeLine(line, state);
    state = result.ruleStack;
    const tokens = result.tokens.map(token => {
      const text = escapeHtml(line.slice(token.startIndex, token.endIndex));
      const style = tokenClass(token.scopes);
      return style
        ? `<span class="pop-token pop-${style}">${text}</span>`
        : text;
    }).join('');
    return lineIndex < lines.length - 1 ? `${tokens}\n` : tokens;
  });
  return html.join('');
}

export async function createMarkdownExtension(
  extensionPath: string
): Promise<MarkdownItExtension> {
  const wasmPath = path.join(extensionPath, 'client', 'out', 'onig.wasm');
  const grammarPath = path.join(
    extensionPath,
    'syntaxes',
    'portugues-puro.tmLanguage.json'
  );
  await loadWASM(await readFile(wasmPath));

  const registry = new Registry({
    onigLib: Promise.resolve({ createOnigScanner, createOnigString }),
    loadGrammar: async requestedScope => {
      if (requestedScope !== scopeName) {
        return null;
      }
      return parseRawGrammar(await readFile(grammarPath, 'utf8'), grammarPath);
    }
  });
  const grammar = await registry.loadGrammar(scopeName);
  if (!grammar) {
    throw new Error(`Could not load the Português Puro grammar: ${grammarPath}`);
  }

  return {
    extendMarkdownIt(markdown: MarkdownIt): MarkdownIt {
      const originalHighlight = markdown.options.highlight;
      markdown.options.highlight = (code, language, attributes) => {
        if (language.trim().split(/\s+/, 1)[0]?.toLowerCase() === 'pop') {
          return highlight(grammar, code);
        }
        return originalHighlight?.(code, language, attributes);
      };
      return markdown;
    }
  };
}
