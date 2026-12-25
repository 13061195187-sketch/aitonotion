import { extractBlockMarkdown, hashString } from '../shared/domToMarkdown';
import type { BlockKind, ConversationContext, ExcerptItem, MessageRole, Platform } from '../shared/types';

export interface ScannedBlock {
  blockId: string;
  element: Element;
  turnElement: Element;
  turnIndex: number;
  role: MessageRole;
  kind: BlockKind;
  headingLevel?: number;
  markdown: string;
  order: number;
}

export function detectPlatform(urlStr: string = window.location.href): Platform {
  try {
    const url = new URL(urlStr);
    const host = url.hostname.toLowerCase();
    if (host.includes('chatgpt.com') || host.includes('chat.openai.com')) {
      return 'chatgpt';
    }
    if (host.includes('gemini.google.com')) {
      return 'gemini';
    }
  } catch {
    // ignore
  }
  return 'unknown';
}

export function extractConversationId(urlStr: string, platform: Platform): string {
  try {
    const url = new URL(urlStr);
    const parts = url.pathname.split('/').filter(Boolean);
    if (platform === 'chatgpt') {
      const cIdx = parts.indexOf('c');
      if (cIdx !== -1 && parts[cIdx + 1]) return `chatgpt:${parts[cIdx + 1]}`;
    }
    if (platform === 'gemini') {
      const appIdx = parts.indexOf('app');
      if (appIdx !== -1 && parts[appIdx + 1]) return `gemini:${parts[appIdx + 1]}`;
      const gemIdx = parts.indexOf('gem');
      if (gemIdx !== -1 && parts[gemIdx + 2]) return `gemini:${parts[gemIdx + 2]}`;
    }
    return `${platform}:${url.pathname || 'home'}`;
  } catch {
    return `${platform}:default`;
  }
}

export function extractConversationTitle(doc: Document, platform: Platform): string {
  if (platform === 'gemini') {
    const gemTitle =
      doc.querySelector('.conversation-title')?.textContent?.trim() ||
      doc.querySelector('[data-test-id="conversation-title"]')?.textContent?.trim();
    if (gemTitle) return gemTitle;
  }

  if (platform === 'chatgpt') {
    const raw = (doc.title || '')
      .replace(/\s*[|\-–]\s*ChatGPT\s*$/i, '')
      .replace(/^ChatGPT\s*[|\-–]\s*/i, '')
      .trim();
    if (raw && raw.toLowerCase() !== 'chatgpt') return raw;
  }

  const fallbackTitle = (doc.title || '')
    .replace(/\s*[|\-–]\s*(ChatGPT|Google Gemini|Gemini)\s*$/i, '')
    .trim();

  if (fallbackTitle && !/^(chatgpt|gemini|google gemini)$/i.test(fallbackTitle)) {
    return fallbackTitle;
  }

  // Fallback to first user prompt snippet
  const firstUser =
    doc.querySelector('[data-message-author-role="user"]') ||
    doc.querySelector('user-query .query-text') ||
    doc.querySelector('user-query');
  const firstText = firstUser?.textContent?.trim().replace(/\s+/g, ' ') || '';
  if (firstText) {
    return firstText.length > 36 ? `${firstText.slice(0, 36)}…` : firstText;
  }

  return platform === 'chatgpt'
    ? 'ChatGPT 脑暴笔记'
    : platform === 'gemini'
      ? 'Gemini 脑暴笔记'
      : 'AI 对话摘录';
}

export function getConversationContext(
  doc: Document = document,
  urlStr: string = window.location.href,
  platformOverride?: Platform
): ConversationContext {
  const platform = platformOverride ?? detectPlatform(urlStr);
  return {
    platform,
    conversationId: extractConversationId(urlStr, platform),
    title: extractConversationTitle(doc, platform),
    url: urlStr,
  };
}

interface RawTurn {
  role: MessageRole;
  turnElement: Element;
  contentRoot: Element;
}

function findChatGPTTurns(root: ParentNode): RawTurn[] {
  const turns: RawTurn[] = [];
  const roleEls = Array.from(root.querySelectorAll('[data-message-author-role]'));

  for (const roleEl of roleEls) {
    const roleAttr = roleEl.getAttribute('data-message-author-role');
    if (roleAttr !== 'user' && roleAttr !== 'assistant') continue;

    const turnElement = roleEl.closest('article') || roleEl;
    let contentRoot: Element = roleEl;
    if (roleAttr === 'assistant') {
      contentRoot =
        roleEl.querySelector('.markdown') ||
        roleEl.querySelector('.prose') ||
        roleEl;
    } else {
      contentRoot =
        roleEl.querySelector('.whitespace-pre-wrap') ||
        roleEl;
    }

    turns.push({ role: roleAttr, turnElement, contentRoot });
  }

  return turns;
}

function findGeminiTurns(root: ParentNode): RawTurn[] {
  const turns: RawTurn[] = [];
  const nodes = Array.from(
    root.querySelectorAll('user-query, model-response, [data-atn-turn-role]')
  );

  for (const node of nodes) {
    const tag = node.tagName.toLowerCase();
    const explicitRole = node.getAttribute('data-atn-turn-role');

    if (tag === 'user-query' || explicitRole === 'user') {
      const contentRoot =
        node.querySelector('.query-text') ||
        node.querySelector('query-text') ||
        node;
      turns.push({ role: 'user', turnElement: node, contentRoot });
    } else if (tag === 'model-response' || explicitRole === 'assistant') {
      const contentRoot =
        node.querySelector('.markdown-main-panel') ||
        node.querySelector('.markdown') ||
        node.querySelector('message-content') ||
        node;
      turns.push({ role: 'assistant', turnElement: node, contentRoot });
    }
  }

  return turns;
}

function collectAssistantBlocks(contentRoot: Element): Element[] {
  const selector = 'h1, h2, h3, h4, h5, h6, p, li, pre, code-block, blockquote, table-block, table';
  const candidates = Array.from(contentRoot.querySelectorAll(selector));
  const picked: Element[] = [];
  const seen = new Set<Element>();

  for (const el of candidates) {
    if (el.hasAttribute('data-atn-ui')) continue;

    const tag = el.tagName.toUpperCase();

    // Skip <pre> inside <code-block> (keep the outer code-block so we get language header cleanly)
    if (tag === 'PRE' && el.closest('code-block')) continue;

    // Skip <table> inside <table-block>
    if (tag === 'TABLE' && el.closest('table-block')) continue;

    // Skip <p> nested inside <li>, <blockquote>, <td>, <th>, <pre>
    if (tag === 'P') {
      const ancestor = el.parentElement?.closest('li, blockquote, td, th, pre, code-block');
      if (ancestor && contentRoot.contains(ancestor)) continue;
    }

    // Skip headings or elements inside code blocks or tables
    if (tag !== 'TABLE' && tag !== 'TABLE-BLOCK' && tag !== 'PRE' && tag !== 'CODE-BLOCK') {
      const insideSpecial = el.parentElement?.closest('pre, code-block, table, table-block');
      if (insideSpecial && contentRoot.contains(insideSpecial)) continue;
    }

    if (seen.has(el)) continue;
    seen.add(el);
    picked.push(el);
  }

  // Fallback if the AI response is plain text inside a single div without semantic children
  if (picked.length === 0 && (contentRoot.textContent || '').trim()) {
    picked.push(contentRoot);
  }

  return picked;
}

function collectUserBlocks(contentRoot: Element): Element[] {
  const lines = Array.from(contentRoot.querySelectorAll('p, .query-text-line')).filter(
    (el) => (el.textContent || '').trim().length > 0
  );
  if (lines.length > 0) return lines;
  if ((contentRoot.textContent || '').trim().length > 0) {
    return [contentRoot];
  }
  return [];
}

export function scanConversationBlocks(
  root: ParentNode,
  platform: Platform,
  conversationId: string
): ScannedBlock[] {
  let turns: RawTurn[] = [];
  if (platform === 'chatgpt') {
    turns = findChatGPTTurns(root);
  } else if (platform === 'gemini') {
    turns = findGeminiTurns(root);
  } else {
    // Generic fallback for preview/testing
    turns = findChatGPTTurns(root);
    if (turns.length === 0) {
      turns = findGeminiTurns(root);
    }
  }

  const result: ScannedBlock[] = [];
  let order = 0;

  turns.forEach((turn, turnIndex) => {
    const blockEls =
      turn.role === 'assistant'
        ? collectAssistantBlocks(turn.contentRoot)
        : collectUserBlocks(turn.contentRoot);

    blockEls.forEach((el, localIdx) => {
      const { markdown, kind, headingLevel } = extractBlockMarkdown(el);
      if (!markdown.trim()) return;

      const fingerprint = hashString(`${turn.role}|${kind}|${markdown.slice(0, 120)}`);
      const blockId = `${conversationId}::t${turnIndex}::b${localIdx}::${fingerprint}`;

      result.push({
        blockId,
        element: el,
        turnElement: turn.turnElement,
        turnIndex,
        role: turn.role,
        kind,
        headingLevel,
        markdown,
        order: order++,
      });
    });
  });

  return result;
}

export function blockToExcerpt(block: ScannedBlock, context: ConversationContext): ExcerptItem {
  return {
    id: block.blockId,
    blockId: block.blockId,
    conversationId: context.conversationId,
    conversationTitle: context.title,
    conversationUrl: context.url,
    platform: context.platform,
    role: block.role,
    kind: block.kind,
    headingLevel: block.headingLevel,
    markdown: block.markdown,
    annotation: '',
    order: block.order,
    createdAt: Date.now(),
  };
}
