import { describe, expect, it } from 'vitest';
import { extractBlockMarkdown } from '../domToMarkdown';
import {
  buildSourceExcerptsToggleBlock,
  chunkArray,
  markdownToNotionBlocks,
  normalizeNotionLanguage,
  parseInlineToNotionRichText,
} from '../notionBlocks';
import {
  buildExternalAgentPrompt,
  compileExcerptsToMarkdown,
  localSmartOrganize,
} from '../localOrganizer';
import { scanConversationBlocks } from '../../content/scanner';
import { buildDatabaseProperties } from '../../background/notionClient';
import type { ExcerptItem } from '../types';

describe('domToMarkdown & conversation scanner', () => {
  it('extracts parent list-item lead text without dragging in nested sub-lists', () => {
    document.body.innerHTML = `
      <ul>
        <li id="parent">
          <strong>情感陪伴价值</strong>：无需高强度互动的低压寄托
          <ul>
            <li id="child">细碎细节：每天打开 10 秒即可</li>
          </ul>
        </li>
      </ul>
    `;
    const parentLi = document.getElementById('parent')!;
    const childLi = document.getElementById('child')!;

    const parentRes = extractBlockMarkdown(parentLi);
    expect(parentRes.kind).toBe('list-item');
    expect(parentRes.markdown).toBe('- **情感陪伴价值**：无需高强度互动的低压寄托');
    expect(parentRes.markdown).not.toContain('细碎细节');

    const childRes = extractBlockMarkdown(childLi);
    expect(childRes.markdown).toBe('  - 细碎细节：每天打开 10 秒即可');
  });

  it('scans ChatGPT user and assistant turns into granular blocks', () => {
    document.body.innerHTML = `
      <article data-testid="conversation-turn-1">
        <div data-message-author-role="user">
          <div class="whitespace-pre-wrap">为什么《旅行青蛙》当年会爆火？</div>
        </div>
      </article>
      <article data-testid="conversation-turn-2">
        <div data-message-author-role="assistant">
          <div class="markdown">
            <h2>三个核心产品价值</h2>
            <p>它抓住了都市人的<strong>轻度情感寄托</strong>命题。</p>
            <ul>
              <li><strong>反内卷节奏</strong>：不催促玩家上线</li>
              <li><strong>随机惊喜循环</strong>：明信片带来的社交货币</li>
            </ul>
            <pre><code class="language-ts">const joy = "postcard";</code></pre>
          </div>
        </div>
      </article>
    `;

    const blocks = scanConversationBlocks(document, 'chatgpt', 'chatgpt:abc');
    expect(blocks.length).toBe(6);
    expect(blocks[0].role).toBe('user');
    expect(blocks[0].markdown).toContain('旅行青蛙');
    expect(blocks[1].kind).toBe('heading');
    expect(blocks[1].markdown).toBe('## 三个核心产品价值');
    expect(blocks[2].kind).toBe('paragraph');
    expect(blocks[2].markdown).toContain('**轻度情感寄托**');
    expect(blocks[3].kind).toBe('list-item');
    expect(blocks[4].kind).toBe('list-item');
    expect(blocks[5].kind).toBe('code');
    expect(blocks[5].markdown).toBe('```ts\nconst joy = "postcard";\n```');
  });

  it('scans Gemini custom elements and strips code/table UI chrome', () => {
    document.body.innerHTML = `
      <user-query>
        <div class="query-text">
          <p class="query-text-line">帮我对比两种架构方案</p>
        </div>
      </user-query>
      <model-response>
        <message-content>
          <div class="markdown">
            <h3>架构对比</h3>
            <table-block>
              <table>
                <tr><th>方案</th><th>优势</th></tr>
                <tr><td>Side Panel</td><td>不侵入页面 CSS</td></tr>
              </table>
              <div class="table-footer"><button>Export to Sheets</button></div>
            </table-block>
            <code-block>
              <div class="code-block-decoration"><span>python</span><button>Copy</button></div>
              <pre><code>print("hello")</code></pre>
            </code-block>
          </div>
        </message-content>
      </model-response>
    `;

    const blocks = scanConversationBlocks(document, 'gemini', 'gemini:xyz');
    expect(blocks.length).toBe(4);
    expect(blocks[0].role).toBe('user');
    expect(blocks[1].markdown).toBe('### 架构对比');
    expect(blocks[2].kind).toBe('table');
    expect(blocks[2].markdown).toContain('| Side Panel | 不侵入页面 CSS |');
    expect(blocks[2].markdown).not.toContain('Export to Sheets');
    expect(blocks[3].kind).toBe('code');
    expect(blocks[3].markdown).toBe('```python\nprint("hello")\n```');
  });
});

describe('notionBlocks converter', () => {
  it('parses inline styles, callouts, tables, and normalizes code languages', () => {
    const md = [
      '# 脑暴沉淀',
      '',
      '这是 **加粗**、*斜体*、`行内代码` 和 [Notion](https://notion.so)。',
      '',
      '> 💡 **我的批注**：这个核心循环非常值得借鉴。',
      '',
      '- 要点一',
      '1. 步骤一',
      '',
      '```tsx',
      'export const x = 1;',
      '```',
      '',
      '| 维度 | 结论 |',
      '| --- | --- |',
      '| 体验 | 轻量无打断 |',
    ].join('\n');

    const blocks = markdownToNotionBlocks(md);
    const types = blocks.map((b) => b.type);
    expect(types).toEqual([
      'heading_1',
      'paragraph',
      'callout',
      'bulleted_list_item',
      'numbered_list_item',
      'code',
      'table',
    ]);

    const codeBlock = blocks[5].code as { language: string };
    expect(codeBlock.language).toBe('typescript');
    expect(normalizeNotionLanguage('unknownlang')).toBe('plain text');
  });

  it('splits long text segments and chunks arrays over 100 blocks safely', () => {
    const huge = 'A'.repeat(4200);
    const rt = parseInlineToNotionRichText(huge);
    expect(rt.length).toBe(3);
    expect(rt.every((seg) => seg.text.content.length <= 1900)).toBe(true);

    const batches = chunkArray(Array.from({ length: 245 }, (_, i) => i), 100);
    expect(batches.map((b) => b.length)).toEqual([100, 100, 45]);
  });

  it('builds collapsible source toggle block and maps Notion database properties dynamically', () => {
    const sampleExcerpt: ExcerptItem = {
      id: '1',
      blockId: '1',
      conversationId: 'chatgpt:1',
      conversationTitle: '产品命题',
      conversationUrl: 'https://chatgpt.com/c/1',
      platform: 'chatgpt',
      role: 'assistant',
      kind: 'paragraph',
      markdown: '核心价值在于低摩擦。',
      annotation: '可以做成浏览器侧边栏插件',
      order: 0,
      createdAt: 1,
    };

    const toggle = buildSourceExcerptsToggleBlock([sampleExcerpt], ['https://chatgpt.com/c/1']);
    expect(toggle?.type).toBe('toggle');

    const props = buildDatabaseProperties(
      {
        标题: { type: 'title' },
        来源平台: { type: 'select' },
        标签: { type: 'multi_select' },
        原始链接: { type: 'url' },
        日期: { type: 'date' },
      },
      {
        title: '产品思考',
        markdown: '# 产品思考',
        excerpts: [sampleExcerpt],
        platform: 'chatgpt',
        sourceUrls: ['https://chatgpt.com/c/1'],
        tags: ['脑暴', '产品'],
        includeSourceToggle: true,
      }
    );

    expect(props['标题']).toBeDefined();
    expect(props['来源平台']).toEqual({ select: { name: 'ChatGPT' } });
    expect(props['原始链接']).toEqual({ url: 'https://chatgpt.com/c/1' });
    expect(props['标签']).toEqual({ multi_select: [{ name: '脑暴' }, { name: '产品' }] });
    expect(props['日期']).toBeDefined();
  });
});

describe('localOrganizer', () => {
  it('cleans conversational fluff, preserves annotations, and builds external agent prompt', () => {
    const excerpts: ExcerptItem[] = [
      {
        id: '1',
        blockId: '1',
        conversationId: 'gemini:1',
        conversationTitle: '增长飞轮',
        conversationUrl: 'https://gemini.google.com/app/1',
        platform: 'gemini',
        role: 'assistant',
        kind: 'paragraph',
        markdown: '好的，这是一个非常好的问题！核心在于建立低摩擦的正反馈闭环。',
        annotation: '落地到我们的插件就是：边读边勾选 + 一键同步 Notion',
        order: 0,
        createdAt: 1,
      },
    ];

    const compiled = compileExcerptsToMarkdown(excerpts, { title: '增长飞轮' });
    expect(compiled).toContain('💡 **我的批注**');

    const organized = localSmartOrganize(excerpts, '增长飞轮');
    expect(organized).toContain('# 增长飞轮');
    expect(organized).toContain('核心思考与批注');
    expect(organized).toContain('核心在于建立低摩擦的正反馈闭环');
    expect(organized).not.toContain('好的，这是一个非常好的问题');

    const agentPrompt = buildExternalAgentPrompt(excerpts, '增长飞轮', 'synthesis');
    expect(agentPrompt).toContain('非线性思考');
    expect(agentPrompt).toContain('落地到我们的插件');
  });
});
