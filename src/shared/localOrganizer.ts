import type { ExcerptItem, OrganizePreset } from './types';

export function getExcerptEffectiveMarkdown(item: ExcerptItem): string {
  return (item.editedMarkdown !== undefined ? item.editedMarkdown : item.markdown).trim();
}

export function compileExcerptsToMarkdown(
  excerpts: ExcerptItem[],
  options: { title?: string; includeSourceHeader?: boolean } = {}
): string {
  const sections: string[] = [];

  if (options.title) {
    sections.push(`# ${options.title.trim()}`);
  }

  if (options.includeSourceHeader && excerpts.length > 0) {
    const platforms = Array.from(
      new Set(
        excerpts
          .map((e) => (e.platform === 'chatgpt' ? 'ChatGPT' : e.platform === 'gemini' ? 'Gemini' : 'AI'))
          .filter(Boolean)
      )
    );
    const urls = Array.from(new Set(excerpts.map((e) => e.conversationUrl).filter(Boolean)));
    const metaParts = [`来源：${platforms.join(' + ')}`];
    if (urls.length === 1) {
      metaParts.push(`[原始对话](${urls[0]})`);
    }
    sections.push(`> ${metaParts.join(' · ')}`);
  }

  for (const item of excerpts) {
    const body = getExcerptEffectiveMarkdown(item);
    if (!body && !item.annotation.trim()) continue;

    if (item.role === 'user') {
      const userLines = body
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => `> **我的提问**：${l}`)
        .join('\n');
      sections.push(userLines);
    } else if (body) {
      sections.push(body);
    }

    if (item.annotation.trim()) {
      const noteLines = item.annotation
        .trim()
        .split('\n')
        .map((l, idx) => (idx === 0 ? `> 💡 **我的批注**：${l}` : `> ${l}`))
        .join('\n');
      sections.push(noteLines);
    }
  }

  return sections.join('\n\n');
}

const TRANSITIONAL_FLUFF_RE =
  /^(好的[，,。！!]?|当然[，,。！!]?|没问题[，,。！!]?|这是一个非常好的问题[，,。！!]?|以下是我为你整理的[：:]?|总结一下[，,。：:]?|Sure[!,.]?|Of course[!,.]?|Great question[!,.]?|Here(?:'s| is) (?:a|the)[^:]*:)\s*/i;

/**
 * Deterministic zero-API smart organizer.
 * Cleans conversational filler, groups user questions + AI insights + personal annotations
 * into a clean structured Markdown document ready for Notion / Feishu / local notes.
 */
export function localSmartOrganize(excerpts: ExcerptItem[], title: string): string {
  if (excerpts.length === 0) return '';

  const noteTitle = title.trim() || 'AI 脑暴沉淀笔记';
  const lines: string[] = [`# ${noteTitle}`];

  const uniqueConversations = Array.from(
    new Map(
      excerpts
        .filter((e) => e.conversationUrl)
        .map((e) => [e.conversationUrl, { title: e.conversationTitle, platform: e.platform, url: e.conversationUrl }])
    ).values()
  );

  const platforms = Array.from(
    new Set(
      excerpts.map((e) =>
        e.platform === 'chatgpt' ? 'ChatGPT' : e.platform === 'gemini' ? 'Gemini' : 'AI 对话'
      )
    )
  );

  const dateStr = new Date().toISOString().slice(0, 10);
  lines.push(`> 整理日期：${dateStr} · 来源：${platforms.join(' / ')} · 共摘录 ${excerpts.length} 条精华`);

  // Extract personal annotations as highlights if there are multiple
  const annotations = excerpts
    .map((e) => e.annotation.trim())
    .filter(Boolean);

  if (annotations.length > 0) {
    lines.push('## 核心思考与批注');
    for (const note of annotations) {
      lines.push(`> 💡 ${note.replace(/\n+/g, ' ')}`);
    }
  }

  lines.push('## 精华内容梳理');

  let pendingListBuffer: string[] = [];
  const flushList = () => {
    if (pendingListBuffer.length > 0) {
      lines.push(pendingListBuffer.join('\n'));
      pendingListBuffer = [];
    }
  };

  for (const item of excerpts) {
    let body = getExcerptEffectiveMarkdown(item);
    if (!body && !item.annotation.trim()) continue;

    // Strip light conversational filler at start of paragraphs
    if (item.kind === 'paragraph' && item.role === 'assistant') {
      body = body.replace(TRANSITIONAL_FLUFF_RE, '').trim();
    }

    if (item.role === 'user') {
      flushList();
      const question = body.replace(/\n+/g, ' ').trim();
      if (question) {
        lines.push(`### 思考命题：${question.length > 60 ? `${question.slice(0, 60)}…` : question}`);
        if (question.length > 60) {
          lines.push(`> ${question}`);
        }
      }
    } else if (item.kind === 'list-item') {
      pendingListBuffer.push(body);
    } else if (item.kind === 'heading') {
      flushList();
      // Normalize H1 inside body to H3 so document hierarchy stays clean
      const normalized = body.replace(/^#{1,2}\s+/, '### ');
      lines.push(normalized);
    } else {
      flushList();
      if (body) lines.push(body);
    }

    if (item.annotation.trim()) {
      flushList();
      const note = item.annotation
        .trim()
        .split('\n')
        .map((l, idx) => (idx === 0 ? `> 💡 **批注**：${l}` : `> ${l}`))
        .join('\n');
      lines.push(note);
    }
  }

  flushList();

  if (uniqueConversations.length > 0) {
    lines.push('---');
    lines.push('### 原始对话溯源');
    for (const conv of uniqueConversations) {
      const label = conv.title || conv.url;
      const plat = conv.platform === 'chatgpt' ? 'ChatGPT' : conv.platform === 'gemini' ? 'Gemini' : 'AI';
      lines.push(`- [${plat}] [${label}](${conv.url})`);
    }
  }

  return lines.join('\n\n');
}

export const ORGANIZE_PRESETS: Record<
  OrganizePreset,
  { label: string; shortDesc: string; systemPrompt: string }
> = {
  structured: {
    label: '结构化沉淀',
    shortDesc: '提炼核心观点与逻辑框架，自然融入你的批注',
    systemPrompt: `你是一位顶级的知识管理编辑与产品思考整理专家。
用户刚刚在 ChatGPT / Gemini 网页版完成了头脑风暴，并边读边筛选出了下面这些认可的摘录片段以及自己的批注。

请将这些相对零碎的摘录整理成一篇可以直接沉淀到 Notion 的高质量结构化笔记：
1. 去除对话中的过渡废话和重复铺垫，保留高信息密度的核心观点、案例、循环/框架与结论。
2. 重新梳理段落间的逻辑衔接，用清晰的二级/三级标题、要点列表、加粗关键词让文档极易扫读与回看。
3. 高度重视用户的「我的批注」：将其自然融入对应章节的分析中，或用 \`> 💡 **我的思考**：...\` 的高亮块突出呈现，不要丢失用户的原创想法。
4. 开头给出一段 2-3 句话的「核心结论 / TL;DR」。
5. 直接输出干净的 Markdown 正文（以 \`# 标题\` 开头），不要输出任何解释性前后缀。`,
  },
  concise: {
    label: '极简要点',
    shortDesc: '压榨干货，高密度 Bullet 要点速览',
    systemPrompt: `你是一位极简主义笔记整理师。请将用户筛选的 AI 对话摘录与个人批注，压缩提炼成高密度、极易扫读的 Markdown 要点笔记：
1. 以 \`# 标题\` 开头，紧跟一句核心洞察摘要。
2. 按主题分 2-4 个 \`##\` 小节，每节下使用简洁有力的无序列表（\`- **关键词**：精炼结论\`）。
3. 将用户的批注以 \`> 💡 ...\` 保留在最相关的位置。
4. 删除所有客套话和冗余解释，只保留干货。直接输出 Markdown。`,
  },
  synthesis: {
    label: '非线性逻辑串联',
    shortDesc: '把跳跃发散的多段/多对话灵感编织成完整逻辑链',
    systemPrompt: `你是一位擅长把发散、非线性思考重构为严密逻辑链条的深度写作搭档。
用户提供的摘录可能来自多轮跳跃思考甚至多个不同对话，片段之间存在视角切换。

请执行以下重构：
1. 识别所有片段背后的核心命题与隐含逻辑主线（如：现象 → 底层原因 → 核心机制 → 行动启发）。
2. 打破原始对话的碎片顺序，重新编排成一条流畅连贯的论证/思考脉络，补足必要的过渡衔接句，但不要凭空编造未提及的事实。
3. 突出用户自己的批注和判断（\`> 💡 ...\`），使其成为文章的灵魂视角。
4. 结尾附带「待进一步探索的问题 / 下一步行动」清单。
5. 直接输出高质量 Markdown（以 \`# 标题\` 开头）。`,
  },
  custom: {
    label: '自定义',
    shortDesc: '使用你自己的专属整理提示词',
    systemPrompt: `请将以下我从 AI 对话中筛选的摘录和个人批注，整理成一篇结构清晰、逻辑连贯、适合沉淀到 Notion 的高质量 Markdown 笔记。保留我的个人批注（用 > 💡 标注），去除冗余废话，直接输出 Markdown。`,
  },
};

export function buildExternalAgentPrompt(
  excerpts: ExcerptItem[],
  noteTitle: string,
  preset: OrganizePreset,
  customPrompt?: string
): string {
  const system =
    preset === 'custom' && customPrompt?.trim()
      ? customPrompt.trim()
      : ORGANIZE_PRESETS[preset].systemPrompt;

  const rawContent = compileExcerptsToMarkdown(excerpts, {
    title: noteTitle || '未命名脑暴主题',
    includeSourceHeader: true,
  });

  return `${system}\n\n---\n\n以下是我的原始摘录与批注：\n\n${rawContent}`;
}
