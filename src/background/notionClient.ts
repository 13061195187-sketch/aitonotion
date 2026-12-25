import {
  buildSourceExcerptsToggleBlock,
  chunkArray,
  markdownToNotionBlocks,
  type NotionBlock,
} from '../shared/notionBlocks';
import type { NotionPushPayload, NotionPushResult, NotionTarget } from '../shared/types';

const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

function notionHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
  };
}

function formatNotionError(status: number, bodyText: string): string {
  let msg = '';
  try {
    const parsed = JSON.parse(bodyText) as { message?: string; code?: string };
    msg = parsed.message || '';
  } catch {
    msg = bodyText.slice(0, 200);
  }

  if (status === 401) {
    return 'Notion Token 无效或已过期，请检查设置中的 Integration Token。';
  }
  if (status === 403 || status === 404) {
    return `Notion 无法访问该页面或数据库：请在 Notion 目标页面右上角「··· → Connections / 连接」中添加你的集成。(${msg || status})`;
  }
  if (status === 429) {
    return 'Notion API 请求过于频繁，请稍后几秒再试。';
  }
  return `Notion API 错误 (${status})：${msg || '未知错误'}`;
}

function extractTitleFromNotionObject(obj: Record<string, unknown>): string {
  // Database object has top-level `title` rich_text array
  if (obj.object === 'database' && Array.isArray(obj.title)) {
    const t = (obj.title as Array<{ plain_text?: string }>)
      .map((r) => r.plain_text || '')
      .join('')
      .trim();
    return t || '未命名数据库';
  }

  // Page object has `properties` with one entry of type === 'title'
  const props = obj.properties as Record<string, { type?: string; title?: Array<{ plain_text?: string }> }> | undefined;
  if (props) {
    for (const prop of Object.values(props)) {
      if (prop?.type === 'title' && Array.isArray(prop.title)) {
        const t = prop.title.map((r) => r.plain_text || '').join('').trim();
        if (t) return t;
      }
    }
  }

  return '未命名页面';
}

function extractIconFromNotionObject(obj: Record<string, unknown>): string | undefined {
  const icon = obj.icon as { type?: string; emoji?: string } | null | undefined;
  if (icon?.type === 'emoji' && icon.emoji) {
    return icon.emoji;
  }
  return undefined;
}

export async function testNotionConnection(
  token: string
): Promise<{ ok: boolean; botName?: string; workspaceName?: string; error?: string }> {
  if (!token.trim()) {
    return { ok: false, error: '请先填写 Notion Integration Token。' };
  }

  try {
    const res = await fetch(`${NOTION_API_BASE}/users/me`, {
      method: 'GET',
      headers: notionHeaders(token),
    });

    if (!res.ok) {
      return { ok: false, error: formatNotionError(res.status, await res.text()) };
    }

    const data = (await res.json()) as {
      name?: string;
      bot?: { workspace_name?: string };
    };

    return {
      ok: true,
      botName: data.name || 'Notion Integration',
      workspaceName: data.bot?.workspace_name || '',
    };
  } catch (err) {
    return {
      ok: false,
      error: `无法连接 Notion API：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function searchNotionTargets(
  token: string,
  query = ''
): Promise<{ ok: boolean; targets?: NotionTarget[]; error?: string }> {
  if (!token.trim()) {
    return { ok: false, error: '请先填写 Notion Integration Token。' };
  }

  try {
    const body: Record<string, unknown> = {
      page_size: 40,
      sort: { direction: 'descending', timestamp: 'last_edited_time' },
    };
    if (query.trim()) {
      body.query = query.trim();
    }

    const res = await fetch(`${NOTION_API_BASE}/search`, {
      method: 'POST',
      headers: notionHeaders(token),
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      return { ok: false, error: formatNotionError(res.status, await res.text()) };
    }

    const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
    const targets: NotionTarget[] = (data.results || [])
      .filter((item) => item.object === 'page' || item.object === 'database')
      .map((item) => ({
        id: String(item.id || ''),
        type: item.object === 'database' ? 'database' : 'page',
        title: extractTitleFromNotionObject(item),
        icon: extractIconFromNotionObject(item),
        url: typeof item.url === 'string' ? item.url : undefined,
        lastEditedTime:
          typeof item.last_edited_time === 'string' ? item.last_edited_time : undefined,
      }));

    // Sort databases first, then pages
    targets.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'database' ? -1 : 1;
      return 0;
    });

    return { ok: true, targets };
  } catch (err) {
    return {
      ok: false,
      error: `搜索 Notion 目标失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function buildDatabaseProperties(
  schemaProps: Record<string, { type?: string }>,
  payload: NotionPushPayload
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const titleText = payload.title.trim() || 'AI 脑暴沉淀笔记';

  let titlePropKey = 'Name';
  for (const [key, def] of Object.entries(schemaProps)) {
    if (def?.type === 'title') {
      titlePropKey = key;
      break;
    }
  }
  result[titlePropKey] = {
    title: [{ text: { content: titleText.slice(0, 200) } }],
  };

  const platformLabel =
    payload.platform === 'chatgpt'
      ? 'ChatGPT'
      : payload.platform === 'gemini'
        ? 'Gemini'
        : payload.platform === 'mixed'
          ? 'ChatGPT + Gemini'
          : 'AI 对话';

  const firstUrl = payload.sourceUrls.find((u) => /^https?:\/\//i.test(u));
  const todayIso = new Date().toISOString().slice(0, 10);

  let urlFilled = false;
  let tagsFilled = false;
  let platformFilled = false;
  let dateFilled = false;

  for (const [key, def] of Object.entries(schemaProps)) {
    if (!def?.type || key === titlePropKey) continue;
    const lower = key.toLowerCase();

    if (def.type === 'url' && firstUrl && !urlFilled) {
      result[key] = { url: firstUrl };
      urlFilled = true;
      continue;
    }

    if (
      def.type === 'select' &&
      !platformFilled &&
      /(platform|source|ai|来源|平台|工具)/i.test(lower)
    ) {
      result[key] = { select: { name: platformLabel } };
      platformFilled = true;
      continue;
    }

    if (
      def.type === 'multi_select' &&
      !tagsFilled &&
      payload.tags.length > 0 &&
      /(tag|topic|category|标签|分类|主题)/i.test(lower)
    ) {
      result[key] = {
        multi_select: payload.tags.slice(0, 8).map((name) => ({ name: name.replace(/,/g, ' ').trim() })).filter((t) => t.name),
      };
      tagsFilled = true;
      continue;
    }

    if (
      def.type === 'date' &&
      !dateFilled &&
      /(date|created|time|日期|时间)/i.test(lower)
    ) {
      result[key] = { date: { start: todayIso } };
      dateFilled = true;
    }
  }

  return result;
}

export async function pushToNotion(
  token: string,
  targetId: string,
  targetType: 'page' | 'database',
  payload: NotionPushPayload
): Promise<NotionPushResult> {
  if (!token.trim()) {
    return { ok: false, error: '请先在「设置」中配置 Notion Integration Token。' };
  }
  if (!targetId.trim()) {
    return { ok: false, error: '请先在「设置」中选择要保存到的 Notion 页面或数据库。' };
  }

  try {
    const blocks: NotionBlock[] = markdownToNotionBlocks(payload.markdown);

    if (payload.includeSourceToggle && payload.excerpts.length > 0) {
      const toggle = buildSourceExcerptsToggleBlock(payload.excerpts, payload.sourceUrls);
      if (toggle) {
        blocks.push({ object: 'block', type: 'divider', divider: {} });
        blocks.push(toggle);
      }
    }

    const batches = chunkArray(blocks, 100);
    const firstBatch = batches[0] || [];

    let parent: Record<string, string>;
    let properties: Record<string, unknown>;

    if (targetType === 'database') {
      // Inspect database schema first so we map the exact title & optional columns safely
      const dbRes = await fetch(`${NOTION_API_BASE}/databases/${targetId}`, {
        method: 'GET',
        headers: notionHeaders(token),
      });
      if (!dbRes.ok) {
        return { ok: false, error: formatNotionError(dbRes.status, await dbRes.text()) };
      }
      const dbData = (await dbRes.json()) as { properties?: Record<string, { type?: string }> };
      parent = { database_id: targetId };
      properties = buildDatabaseProperties(dbData.properties || {}, payload);
    } else {
      parent = { page_id: targetId };
      properties = {
        title: {
          title: [{ text: { content: (payload.title.trim() || 'AI 脑暴沉淀笔记').slice(0, 200) } }],
        },
      };
    }

    const createRes = await fetch(`${NOTION_API_BASE}/pages`, {
      method: 'POST',
      headers: notionHeaders(token),
      body: JSON.stringify({
        parent,
        icon: { type: 'emoji', emoji: '✨' },
        properties,
        children: firstBatch,
      }),
    });

    if (!createRes.ok) {
      return { ok: false, error: formatNotionError(createRes.status, await createRes.text()) };
    }

    const created = (await createRes.json()) as { id?: string; url?: string };
    const pageId = created.id;

    // Append remaining block batches if content exceeds 100 blocks
    if (pageId && batches.length > 1) {
      for (let i = 1; i < batches.length; i += 1) {
        const appendRes = await fetch(`${NOTION_API_BASE}/blocks/${pageId}/children`, {
          method: 'PATCH',
          headers: notionHeaders(token),
          body: JSON.stringify({ children: batches[i] }),
        });
        if (!appendRes.ok) {
          return {
            ok: false,
            pageId,
            url: created.url,
            error: `页面已创建，但追加后续内容失败：${formatNotionError(appendRes.status, await appendRes.text())}`,
          };
        }
      }
    }

    return {
      ok: true,
      pageId,
      url: created.url,
    };
  } catch (err) {
    return {
      ok: false,
      error: `推送到 Notion 失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
