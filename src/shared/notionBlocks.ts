import type { ExcerptItem } from './types';
import { getExcerptEffectiveMarkdown } from './localOrganizer';

export interface NotionRichText {
  type: 'text';
  text: {
    content: string;
    link?: { url: string } | null;
  };
  annotations?: {
    bold?: boolean;
    italic?: boolean;
    strikethrough?: boolean;
    underline?: boolean;
    code?: boolean;
    color?: string;
  };
}

export type NotionBlock = Record<string, unknown>;

const NOTION_TEXT_LIMIT = 1900;

const NOTION_CODE_LANGUAGES = new Set([
  'abap', 'arduino', 'bash', 'basic', 'c', 'clojure', 'coffeescript', 'c++', 'c#',
  'css', 'dart', 'diff', 'docker', 'elixir', 'elm', 'erlang', 'flow', 'fortran',
  'f#', 'gherkin', 'glsl', 'go', 'graphql', 'groovy', 'haskell', 'html', 'java',
  'javascript', 'json', 'julia', 'kotlin', 'latex', 'less', 'lisp', 'livescript',
  'lua', 'makefile', 'markdown', 'markup', 'matlab', 'mermaid', 'nix', 'objective-c',
  'ocaml', 'pascal', 'perl', 'php', 'plain text', 'powershell', 'prolog', 'protobuf',
  'python', 'r', 'reason', 'ruby', 'rust', 'sass', 'scala', 'scheme', 'scss',
  'shell', 'solidity', 'sql', 'swift', 'typescript', 'vb.net', 'verilog', 'vhdl',
  'visual basic', 'webassembly', 'xml', 'yaml', 'java/c/c++/c#',
]);

const LANG_ALIASES: Record<string, string> = {
  js: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  py: 'python',
  sh: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  cpp: 'c++',
  csharp: 'c#',
  cs: 'c#',
  md: 'markdown',
  txt: 'plain text',
  text: 'plain text',
  dockerfile: 'docker',
};

export function normalizeNotionLanguage(lang: string): string {
  const cleaned = lang.trim().toLowerCase();
  if (!cleaned) return 'plain text';
  if (NOTION_CODE_LANGUAGES.has(cleaned)) return cleaned;
  const alias = LANG_ALIASES[cleaned];
  if (alias && NOTION_CODE_LANGUAGES.has(alias)) return alias;
  return 'plain text';
}

function splitLongText(content: string, limit = NOTION_TEXT_LIMIT): string[] {
  if (content.length <= limit) return [content];
  const chunks: string[] = [];
  let offset = 0;
  while (offset < content.length) {
    chunks.push(content.slice(offset, offset + limit));
    offset += limit;
  }
  return chunks;
}

function pushRichText(
  list: NotionRichText[],
  content: string,
  annotations?: NotionRichText['annotations'],
  linkUrl?: string
): void {
  if (!content) return;
  for (const chunk of splitLongText(content)) {
    const item: NotionRichText = {
      type: 'text',
      text: linkUrl ? { content: chunk, link: { url: linkUrl } } : { content: chunk },
    };
    if (annotations && Object.keys(annotations).length > 0) {
      item.annotations = annotations;
    }
    list.push(item);
  }
}

/**
 * Parses inline Markdown (`**bold**`, `*italic*`, `` `code` ``, `~~strike~~`, `[label](url)`)
 * into valid Notion rich_text arrays respecting Notion's 2000-character limit per segment.
 */
export function parseInlineToNotionRichText(text: string): NotionRichText[] {
  const result: NotionRichText[] = [];
  const tokenRe =
    /(\*\*([^*]+)\*\*|`([^`]+)`|~~([^~]+)~~|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*([^*\n]+)\*)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      pushRichText(result, text.slice(lastIndex, match.index));
    }

    if (match[2] !== undefined) {
      pushRichText(result, match[2], { bold: true });
    } else if (match[3] !== undefined) {
      pushRichText(result, match[3], { code: true });
    } else if (match[4] !== undefined) {
      pushRichText(result, match[4], { strikethrough: true });
    } else if (match[5] !== undefined && match[6] !== undefined) {
      pushRichText(result, match[5], undefined, match[6]);
    } else if (match[7] !== undefined) {
      pushRichText(result, match[7], { italic: true });
    }

    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < text.length) {
    pushRichText(result, text.slice(lastIndex));
  }

  if (result.length === 0) {
    return [{ type: 'text', text: { content: '' } }];
  }

  return result;
}

/**
 * Converts Markdown into an array of official Notion API Block objects.
 */
export function markdownToNotionBlocks(markdown: string): NotionBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: NotionBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^```([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const language = normalizeNotionLanguage(fenceMatch[1] || '');
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].match(/^```\s*$/)) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      const codeText = codeLines.join('\n');
      blocks.push({
        object: 'block',
        type: 'code',
        code: {
          rich_text: splitLongText(codeText).map((chunk) => ({
            type: 'text',
            text: { content: chunk },
          })),
          language,
        },
      });
      continue;
    }

    // Divider
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      blocks.push({
        object: 'block',
        type: 'divider',
        divider: {},
      });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length, 3);
      const key = `heading_${level}`;
      blocks.push({
        object: 'block',
        type: key,
        [key]: {
          rich_text: parseInlineToNotionRichText(headingMatch[2].trim()),
        },
      });
      i += 1;
      continue;
    }

    // GFM Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headerRow = parseRow(line);
      i += 2;
      const allRows: string[][] = [headerRow];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        allRows.push(parseRow(lines[i]));
        i += 1;
      }

      const tableWidth = Math.max(...allRows.map((r) => r.length), 1);
      const tableChildren = allRows.map((row) => {
        const cells = Array.from({ length: tableWidth }, (_, idx) =>
          parseInlineToNotionRichText(row[idx] || '')
        );
        return {
          object: 'block',
          type: 'table_row',
          table_row: { cells },
        };
      });

      blocks.push({
        object: 'block',
        type: 'table',
        table: {
          table_width: tableWidth,
          has_column_header: true,
          has_row_header: false,
          children: tableChildren,
        },
      });
      continue;
    }

    // Blockquote or Callout (for user annotations starting with 💡)
    if (line.trimStart().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      const joined = quoteLines.join('\n').trim();
      if (/^💡/.test(joined)) {
        const cleaned = joined.replace(/^💡\s*/, '');
        blocks.push({
          object: 'block',
          type: 'callout',
          callout: {
            icon: { type: 'emoji', emoji: '💡' },
            color: 'yellow_background',
            rich_text: parseInlineToNotionRichText(cleaned),
          },
        });
      } else {
        blocks.push({
          object: 'block',
          type: 'quote',
          quote: {
            rich_text: parseInlineToNotionRichText(joined),
          },
        });
      }
      continue;
    }

    // Unordered list item
    if (/^\s*[-*+]\s+/.test(line)) {
      const content = line.replace(/^\s*[-*+]\s+/, '').trim();
      blocks.push({
        object: 'block',
        type: 'bulleted_list_item',
        bulleted_list_item: {
          rich_text: parseInlineToNotionRichText(content),
        },
      });
      i += 1;
      continue;
    }

    // Ordered list item
    if (/^\s*\d+\.\s+/.test(line)) {
      const content = line.replace(/^\s*\d+\.\s+/, '').trim();
      blocks.push({
        object: 'block',
        type: 'numbered_list_item',
        numbered_list_item: {
          rich_text: parseInlineToNotionRichText(content),
        },
      });
      i += 1;
      continue;
    }

    // Regular paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,6}\s+|```|\s*[-*+]\s+|\s*\d+\.\s+|\s*>|(-{3,}|\*{3,})\s*$)/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    const text = paraLines.join('\n');
    blocks.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: parseInlineToNotionRichText(text),
      },
    });
  }

  return blocks;
}

/**
 * Builds an optional Notion Toggle block containing verbatim original excerpts + source URLs.
 */
export function buildSourceExcerptsToggleBlock(
  excerpts: ExcerptItem[],
  sourceUrls: string[]
): NotionBlock | null {
  if (excerpts.length === 0 && sourceUrls.length === 0) return null;

  const children: NotionBlock[] = [];

  for (const url of sourceUrls.slice(0, 5)) {
    children.push({
      object: 'block',
      type: 'paragraph',
      paragraph: {
        rich_text: [
          { type: 'text', text: { content: '原始对话链接：' } },
          { type: 'text', text: { content: url, link: { url } } },
        ],
      },
    });
  }

  // Notion allows max 100 children inside a toggle block at creation time
  for (const item of excerpts.slice(0, 40)) {
    const roleLabel = item.role === 'user' ? '🙋 我的提问' : '🤖 AI 原文';
    const body = getExcerptEffectiveMarkdown(item);
    if (body) {
      children.push({
        object: 'block',
        type: 'bulleted_list_item',
        bulleted_list_item: {
          rich_text: parseInlineToNotionRichText(`**${roleLabel}**：${body.replace(/\n+/g, ' ')}`),
        },
      });
    }
    if (item.annotation.trim()) {
      children.push({
        object: 'block',
        type: 'callout',
        callout: {
          icon: { type: 'emoji', emoji: '💡' },
          color: 'gray_background',
          rich_text: parseInlineToNotionRichText(`我的批注：${item.annotation.trim()}`),
        },
      });
    }
  }

  return {
    object: 'block',
    type: 'toggle',
    toggle: {
      rich_text: [
        {
          type: 'text',
          text: { content: `📎 原始摘录与对话溯源（共 ${excerpts.length} 条）` },
          annotations: { bold: true, color: 'gray' },
        },
      ],
      children: children.slice(0, 95),
    },
  };
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}
