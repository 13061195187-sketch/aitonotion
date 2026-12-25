import type { BlockKind } from './types';

const IGNORED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'BUTTON', 'INPUT', 'TEXTAREA']);

function shouldSkipElement(el: Element): boolean {
  if (IGNORED_TAGS.has(el.tagName)) return true;
  if (el.hasAttribute('data-atn-ui')) return true;
  if (el.getAttribute('aria-hidden') === 'true' && !el.querySelector('code, pre')) return true;
  const cls = typeof el.className === 'string' ? el.className : '';
  if (
    cls.includes('sr-only') ||
    cls.includes('copy-button') ||
    cls.includes('table-footer') ||
    cls.includes('export-sheets') ||
    cls.includes('code-block-decoration')
  ) {
    return true;
  }
  return false;
}

function escapeInlineCode(text: string): string {
  if (text.includes('`')) {
    return `\`\` ${text} \`\``;
  }
  return `\`${text}\``;
}

export function serializeInlineNodes(node: Node, excludeNestedLists = false): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u00a0/g, ' ');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const el = node as Element;
  if (shouldSkipElement(el)) return '';

  const tag = el.tagName.toUpperCase();

  if (excludeNestedLists && (tag === 'UL' || tag === 'OL')) {
    return '';
  }

  if (tag === 'BR') return '\n';

  if (tag === 'CODE') {
    const raw = el.textContent || '';
    if (!raw.trim()) return '';
    return escapeInlineCode(raw);
  }

  const inner = Array.from(el.childNodes)
    .map((child) => serializeInlineNodes(child, excludeNestedLists))
    .join('');

  if (tag === 'STRONG' || tag === 'B') {
    const trimmed = inner.trim();
    if (!trimmed) return '';
    return `**${trimmed}**`;
  }

  if (tag === 'EM' || tag === 'I') {
    const trimmed = inner.trim();
    if (!trimmed) return '';
    return `*${trimmed}*`;
  }

  if (tag === 'DEL' || tag === 'S' || tag === 'STRIKE') {
    const trimmed = inner.trim();
    if (!trimmed) return '';
    return `~~${trimmed}~~`;
  }

  if (tag === 'A') {
    const href = el.getAttribute('href') || '';
    const text = inner.trim() || href;
    if (!href || href.startsWith('javascript:')) return text;
    return `[${text}](${href})`;
  }

  if (tag === 'P' || tag === 'DIV') {
    const trimmed = inner.trim();
    return trimmed ? `${trimmed}\n` : '';
  }

  return inner;
}

export function extractCodeBlock(el: Element): string {
  const codeEl = el.querySelector('code') || el.querySelector('pre') || el;
  let lang = '';

  const classList = `${codeEl.className || ''} ${el.className || ''}`;
  const langMatch = classList.match(/language-([a-zA-Z0-9_+-]+)/);
  if (langMatch) {
    lang = langMatch[1].toLowerCase();
  }

  if (!lang) {
    // Check ChatGPT or Gemini code block header label
    const header =
      el.querySelector('.code-block-decoration span') ||
      el.querySelector('[class*="header"] span') ||
      el.querySelector('div > span');
    const candidate = header?.textContent?.trim().toLowerCase() || '';
    if (candidate && /^[a-z0-9#+-]{1,20}$/.test(candidate) && candidate !== 'copy') {
      lang = candidate;
    }
  }

  const rawCode = (codeEl.textContent || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
  return `\`\`\`${lang}\n${rawCode}\n\`\`\``;
}

export function extractTableMarkdown(el: Element): string {
  const table = el.tagName === 'TABLE' ? el : el.querySelector('table');
  if (!table) return '';

  const rows: string[][] = [];
  const trs = Array.from(table.querySelectorAll('tr'));
  for (const tr of trs) {
    const cells = Array.from(tr.querySelectorAll('th, td')).map((cell) =>
      serializeInlineNodes(cell)
        .replace(/\s*\n\s*/g, ' ')
        .replace(/\|/g, '\\|')
        .trim()
    );
    if (cells.length > 0) {
      rows.push(cells);
    }
  }

  if (rows.length === 0) return '';
  const colCount = Math.max(...rows.map((r) => r.length));
  const normalize = (row: string[]) => {
    const padded = [...row];
    while (padded.length < colCount) padded.push('');
    return `| ${padded.join(' | ')} |`;
  };

  const header = normalize(rows[0]);
  const separator = `| ${Array(colCount).fill('---').join(' | ')} |`;
  const body = rows.slice(1).map(normalize);
  return [header, separator, ...body].join('\n');
}

export function detectBlockKind(el: Element): { kind: BlockKind; headingLevel?: number } {
  const tag = el.tagName.toUpperCase();
  if (/^H[1-6]$/.test(tag)) {
    return { kind: 'heading', headingLevel: Number(tag[1]) };
  }
  if (tag === 'LI') {
    return { kind: 'list-item' };
  }
  if (tag === 'PRE' || tag === 'CODE-BLOCK' || el.matches('[class*="code-block"]')) {
    return { kind: 'code' };
  }
  if (tag === 'BLOCKQUOTE') {
    return { kind: 'blockquote' };
  }
  if (tag === 'TABLE' || tag === 'TABLE-BLOCK' || Boolean(el.querySelector(':scope > table'))) {
    return { kind: 'table' };
  }
  return { kind: 'paragraph' };
}

export function extractBlockMarkdown(el: Element): {
  markdown: string;
  kind: BlockKind;
  headingLevel?: number;
} {
  const { kind, headingLevel } = detectBlockKind(el);

  if (kind === 'code') {
    return { markdown: extractCodeBlock(el), kind };
  }

  if (kind === 'table') {
    return { markdown: extractTableMarkdown(el), kind };
  }

  if (kind === 'heading') {
    const level = headingLevel || 2;
    const text = serializeInlineNodes(el).replace(/\s+/g, ' ').trim();
    return {
      markdown: `${'#'.repeat(Math.min(level, 6))} ${text}`,
      kind,
      headingLevel: level,
    };
  }

  if (kind === 'blockquote') {
    const text = serializeInlineNodes(el)
      .trim()
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `> ${line}`)
      .join('\n');
    return { markdown: text, kind };
  }

  if (kind === 'list-item') {
    // Exclude nested UL/OL so users can selectively pick parent bullet headings
    // without pulling in all sub-details!
    const text = serializeInlineNodes(el, true)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ');

    const parent = el.parentElement;
    const isOrdered = parent?.tagName.toUpperCase() === 'OL';
    let prefix = '- ';
    if (isOrdered && parent) {
      const siblings = Array.from(parent.children).filter((c) => c.tagName === 'LI');
      const idx = siblings.indexOf(el);
      const startAttr = Number(parent.getAttribute('start') || '1');
      prefix = `${startAttr + Math.max(0, idx)}. `;
    }

    // Detect nesting depth for nested list items
    let depth = 0;
    let cur: Element | null = el.parentElement;
    while (cur) {
      if (cur.tagName === 'LI') depth += 1;
      cur = cur.parentElement;
    }
    const indent = '  '.repeat(Math.min(depth, 3));

    return {
      markdown: text ? `${indent}${prefix}${text}` : '',
      kind,
    };
  }

  // Paragraph / User query line
  const text = serializeInlineNodes(el)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { markdown: text, kind: 'paragraph' };
}

export function hashString(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}
