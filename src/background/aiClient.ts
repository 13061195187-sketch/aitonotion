import { compileExcerptsToMarkdown, ORGANIZE_PRESETS } from '../shared/localOrganizer';
import type { AiOrganizePayload, AiOrganizeResult, AiSettings } from '../shared/types';

function stripMarkdownFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i);
  return match ? match[1].trim() : trimmed;
}

async function callGeminiApi(
  ai: AiSettings,
  systemPrompt: string,
  userContent: string
): Promise<AiOrganizeResult> {
  const base = (ai.baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const model = (ai.model || 'gemini-2.5-flash').trim();
  const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(ai.apiKey.trim())}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userContent }],
        },
      ],
      generationConfig: {
        temperature: 0.35,
      },
    }),
  });

  if (!res.ok) {
    const txt = await res.text();
    return { ok: false, error: `Gemini API 错误 (${res.status})：${txt.slice(0, 220)}` };
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim() || '';

  if (!text) {
    return { ok: false, error: 'Gemini 返回了空内容，请检查模型名称或稍后重试。' };
  }

  return { ok: true, markdown: stripMarkdownFence(text) };
}

async function callOpenAiCompatibleApi(
  ai: AiSettings,
  systemPrompt: string,
  userContent: string
): Promise<AiOrganizeResult> {
  const base = (ai.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const model = (ai.model || 'gpt-4o-mini').trim();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (ai.apiKey.trim()) {
    headers.Authorization = `Bearer ${ai.apiKey.trim()}`;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.35,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    const txt = await res.text();
    if (res.status === 401) {
      return { ok: false, error: 'API Key 无效或未授权，请检查「设置」中的 AI 配置。' };
    }
    return { ok: false, error: `AI API 错误 (${res.status})：${txt.slice(0, 220)}` };
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = data.choices?.[0]?.message?.content?.trim() || '';
  if (!text) {
    return { ok: false, error: 'AI 接口返回了空内容，请检查模型配置。' };
  }

  return { ok: true, markdown: stripMarkdownFence(text) };
}

export async function organizeWithAi(
  ai: AiSettings,
  payload: AiOrganizePayload
): Promise<AiOrganizeResult> {
  if (ai.provider !== 'custom' && !ai.apiKey.trim()) {
    return {
      ok: false,
      error: '未配置 AI API Key。你可以在「设置」中填入 Gemini / OpenAI / DeepSeek Key，或直接使用「本地智能整理」。',
    };
  }

  const systemPrompt =
    payload.preset === 'custom' && (payload.customPrompt || ai.customPrompt).trim()
      ? (payload.customPrompt || ai.customPrompt).trim()
      : ORGANIZE_PRESETS[payload.preset].systemPrompt;

  const userContent = compileExcerptsToMarkdown(payload.excerpts, {
    title: payload.noteTitle || '脑暴灵感整理',
    includeSourceHeader: true,
  });

  try {
    if (ai.provider === 'gemini') {
      return await callGeminiApi(ai, systemPrompt, userContent);
    }
    return await callOpenAiCompatibleApi(ai, systemPrompt, userContent);
  } catch (err) {
    return {
      ok: false,
      error: `请求 AI 接口失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function testAiConnection(
  ai: AiSettings
): Promise<{ ok: boolean; reply?: string; error?: string }> {
  if (ai.provider !== 'custom' && !ai.apiKey.trim()) {
    return { ok: false, error: '请先填写 API Key。' };
  }

  const res = await organizeWithAi(ai, {
    noteTitle: '连接测试',
    preset: 'custom',
    customPrompt: '只回复两个字：连接成功',
    excerpts: [
      {
        id: 'test',
        blockId: 'test',
        conversationId: 'test',
        conversationTitle: '测试',
        conversationUrl: '',
        platform: 'chatgpt',
        role: 'assistant',
        kind: 'paragraph',
        markdown: 'Ping',
        annotation: '',
        order: 0,
        createdAt: Date.now(),
      },
    ],
  });

  if (!res.ok) {
    return { ok: false, error: res.error };
  }
  return { ok: true, reply: res.markdown };
}
