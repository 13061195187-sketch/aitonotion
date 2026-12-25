const x = {
  notion: {
    token: "",
    targetId: "",
    targetType: "page",
    targetTitle: "",
    includeSourceToggle: !0,
    defaultTags: "AI脑暴,灵感摘录"
  },
  ai: {
    provider: "gemini",
    apiKey: "",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    model: "gemini-2.5-flash",
    customPrompt: ""
  },
  ui: {
    showFloatingButton: !0,
    theme: "system"
  }
}, O = {
  SETTINGS: "atn_settings_v1",
  SESSION: "atn_session_v1"
};
function D() {
  var t;
  return typeof chrome < "u" && !!((t = chrome.storage) != null && t.local);
}
async function $(t, e) {
  if (D())
    return (await chrome.storage.local.get(t))[t] ?? e;
  try {
    const r = window.localStorage.getItem(t);
    return r ? JSON.parse(r) : e;
  } catch {
    return e;
  }
}
async function I() {
  const t = await $(O.SETTINGS, {});
  return {
    notion: { ...x.notion, ...t.notion || {} },
    ai: { ...x.ai, ...t.ai || {} },
    ui: { ...x.ui, ...t.ui || {} }
  };
}
const U = {
  collectionMode: "single",
  noteTitle: "",
  excerpts: [],
  draftMarkdown: "",
  preset: "structured"
};
async function B() {
  const t = await $(O.SESSION, {});
  return {
    ...U,
    ...t,
    excerpts: Array.isArray(t.excerpts) ? t.excerpts : []
  };
}
function P(t) {
  return (t.editedMarkdown !== void 0 ? t.editedMarkdown : t.markdown).trim();
}
function R(t, e = {}) {
  const r = [];
  if (e.title && r.push(`# ${e.title.trim()}`), e.includeSourceHeader && t.length > 0) {
    const o = Array.from(
      new Set(
        t.map((i) => i.platform === "chatgpt" ? "ChatGPT" : i.platform === "gemini" ? "Gemini" : "AI").filter(Boolean)
      )
    ), n = Array.from(new Set(t.map((i) => i.conversationUrl).filter(Boolean))), s = [`来源：${o.join(" + ")}`];
    n.length === 1 && s.push(`[原始对话](${n[0]})`), r.push(`> ${s.join(" · ")}`);
  }
  for (const o of t) {
    const n = P(o);
    if (!(!n && !o.annotation.trim())) {
      if (o.role === "user") {
        const s = n.split(`
`).map((i) => i.trim()).filter(Boolean).map((i) => `> **我的提问**：${i}`).join(`
`);
        r.push(s);
      } else n && r.push(n);
      if (o.annotation.trim()) {
        const s = o.annotation.trim().split(`
`).map((i, p) => p === 0 ? `> 💡 **我的批注**：${i}` : `> ${i}`).join(`
`);
        r.push(s);
      }
    }
  }
  return r.join(`

`);
}
const K = {
  structured: {
    label: "结构化沉淀",
    shortDesc: "提炼核心观点与逻辑框架，自然融入你的批注",
    systemPrompt: `你是一位顶级的知识管理编辑与产品思考整理专家。
用户刚刚在 ChatGPT / Gemini 网页版完成了头脑风暴，并边读边筛选出了下面这些认可的摘录片段以及自己的批注。

请将这些相对零碎的摘录整理成一篇可以直接沉淀到 Notion 的高质量结构化笔记：
1. 去除对话中的过渡废话和重复铺垫，保留高信息密度的核心观点、案例、循环/框架与结论。
2. 重新梳理段落间的逻辑衔接，用清晰的二级/三级标题、要点列表、加粗关键词让文档极易扫读与回看。
3. 高度重视用户的「我的批注」：将其自然融入对应章节的分析中，或用 \`> 💡 **我的思考**：...\` 的高亮块突出呈现，不要丢失用户的原创想法。
4. 开头给出一段 2-3 句话的「核心结论 / TL;DR」。
5. 直接输出干净的 Markdown 正文（以 \`# 标题\` 开头），不要输出任何解释性前后缀。`
  },
  concise: {
    label: "极简要点",
    shortDesc: "压榨干货，高密度 Bullet 要点速览",
    systemPrompt: "你是一位极简主义笔记整理师。请将用户筛选的 AI 对话摘录与个人批注，压缩提炼成高密度、极易扫读的 Markdown 要点笔记：\n1. 以 `# 标题` 开头，紧跟一句核心洞察摘要。\n2. 按主题分 2-4 个 `##` 小节，每节下使用简洁有力的无序列表（`- **关键词**：精炼结论`）。\n3. 将用户的批注以 `> 💡 ...` 保留在最相关的位置。\n4. 删除所有客套话和冗余解释，只保留干货。直接输出 Markdown。"
  },
  synthesis: {
    label: "非线性逻辑串联",
    shortDesc: "把跳跃发散的多段/多对话灵感编织成完整逻辑链",
    systemPrompt: `你是一位擅长把发散、非线性思考重构为严密逻辑链条的深度写作搭档。
用户提供的摘录可能来自多轮跳跃思考甚至多个不同对话，片段之间存在视角切换。

请执行以下重构：
1. 识别所有片段背后的核心命题与隐含逻辑主线（如：现象 → 底层原因 → 核心机制 → 行动启发）。
2. 打破原始对话的碎片顺序，重新编排成一条流畅连贯的论证/思考脉络，补足必要的过渡衔接句，但不要凭空编造未提及的事实。
3. 突出用户自己的批注和判断（\`> 💡 ...\`），使其成为文章的灵魂视角。
4. 结尾附带「待进一步探索的问题 / 下一步行动」清单。
5. 直接输出高质量 Markdown（以 \`# 标题\` 开头）。`
  },
  custom: {
    label: "自定义",
    shortDesc: "使用你自己的专属整理提示词",
    systemPrompt: "请将以下我从 AI 对话中筛选的摘录和个人批注，整理成一篇结构清晰、逻辑连贯、适合沉淀到 Notion 的高质量 Markdown 笔记。保留我的个人批注（用 > 💡 标注），去除冗余废话，直接输出 Markdown。"
  }
};
function C(t) {
  const e = t.trim(), r = e.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i);
  return r ? r[1].trim() : e;
}
async function F(t, e, r) {
  var c, u, d, a;
  const o = (t.baseUrl || "https://generativelanguage.googleapis.com/v1beta").replace(/\/+$/, ""), n = (t.model || "gemini-2.5-flash").trim(), s = `${o}/models/${encodeURIComponent(n)}:generateContent?key=${encodeURIComponent(t.apiKey.trim())}`, i = await fetch(s, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: e }]
      },
      contents: [
        {
          role: "user",
          parts: [{ text: r }]
        }
      ],
      generationConfig: {
        temperature: 0.35
      }
    })
  });
  if (!i.ok) {
    const l = await i.text();
    return { ok: !1, error: `Gemini API 错误 (${i.status})：${l.slice(0, 220)}` };
  }
  const m = ((a = (d = (u = (c = (await i.json()).candidates) == null ? void 0 : c[0]) == null ? void 0 : u.content) == null ? void 0 : d.parts) == null ? void 0 : a.map((l) => l.text || "").join("").trim()) || "";
  return m ? { ok: !0, markdown: C(m) } : { ok: !1, error: "Gemini 返回了空内容，请检查模型名称或稍后重试。" };
}
async function q(t, e, r) {
  var u, d, a, l;
  const o = (t.baseUrl || "https://api.openai.com/v1").replace(/\/+$/, ""), n = o.endsWith("/chat/completions") ? o : `${o}/chat/completions`, s = (t.model || "gpt-4o-mini").trim(), i = {
    "Content-Type": "application/json"
  };
  t.apiKey.trim() && (i.Authorization = `Bearer ${t.apiKey.trim()}`);
  const p = await fetch(n, {
    method: "POST",
    headers: i,
    body: JSON.stringify({
      model: s,
      temperature: 0.35,
      messages: [
        { role: "system", content: e },
        { role: "user", content: r }
      ]
    })
  });
  if (!p.ok) {
    const f = await p.text();
    return p.status === 401 ? { ok: !1, error: "API Key 无效或未授权，请检查「设置」中的 AI 配置。" } : { ok: !1, error: `AI API 错误 (${p.status})：${f.slice(0, 220)}` };
  }
  const c = ((l = (a = (d = (u = (await p.json()).choices) == null ? void 0 : u[0]) == null ? void 0 : d.message) == null ? void 0 : a.content) == null ? void 0 : l.trim()) || "";
  return c ? { ok: !0, markdown: C(c) } : { ok: !1, error: "AI 接口返回了空内容，请检查模型配置。" };
}
async function L(t, e) {
  if (t.provider !== "custom" && !t.apiKey.trim())
    return {
      ok: !1,
      error: "未配置 AI API Key。你可以在「设置」中填入 Gemini / OpenAI / DeepSeek Key，或直接使用「本地智能整理」。"
    };
  const r = e.preset === "custom" && (e.customPrompt || t.customPrompt).trim() ? (e.customPrompt || t.customPrompt).trim() : K[e.preset].systemPrompt, o = R(e.excerpts, {
    title: e.noteTitle || "脑暴灵感整理",
    includeSourceHeader: !0
  });
  try {
    return t.provider === "gemini" ? await F(t, r, o) : await q(t, r, o);
  } catch (n) {
    return {
      ok: !1,
      error: `请求 AI 接口失败：${n instanceof Error ? n.message : String(n)}`
    };
  }
}
async function z(t) {
  if (t.provider !== "custom" && !t.apiKey.trim())
    return { ok: !1, error: "请先填写 API Key。" };
  const e = await L(t, {
    noteTitle: "连接测试",
    preset: "custom",
    customPrompt: "只回复两个字：连接成功",
    excerpts: [
      {
        id: "test",
        blockId: "test",
        conversationId: "test",
        conversationTitle: "测试",
        conversationUrl: "",
        platform: "chatgpt",
        role: "assistant",
        kind: "paragraph",
        markdown: "Ping",
        annotation: "",
        order: 0,
        createdAt: Date.now()
      }
    ]
  });
  return e.ok ? { ok: !0, reply: e.markdown } : { ok: !1, error: e.error };
}
const W = 1900, v = /* @__PURE__ */ new Set([
  "abap",
  "arduino",
  "bash",
  "basic",
  "c",
  "clojure",
  "coffeescript",
  "c++",
  "c#",
  "css",
  "dart",
  "diff",
  "docker",
  "elixir",
  "elm",
  "erlang",
  "flow",
  "fortran",
  "f#",
  "gherkin",
  "glsl",
  "go",
  "graphql",
  "groovy",
  "haskell",
  "html",
  "java",
  "javascript",
  "json",
  "julia",
  "kotlin",
  "latex",
  "less",
  "lisp",
  "livescript",
  "lua",
  "makefile",
  "markdown",
  "markup",
  "matlab",
  "mermaid",
  "nix",
  "objective-c",
  "ocaml",
  "pascal",
  "perl",
  "php",
  "plain text",
  "powershell",
  "prolog",
  "protobuf",
  "python",
  "r",
  "reason",
  "ruby",
  "rust",
  "sass",
  "scala",
  "scheme",
  "scss",
  "shell",
  "solidity",
  "sql",
  "swift",
  "typescript",
  "vb.net",
  "verilog",
  "vhdl",
  "visual basic",
  "webassembly",
  "xml",
  "yaml",
  "java/c/c++/c#"
]), H = {
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  sh: "bash",
  zsh: "bash",
  yml: "yaml",
  cpp: "c++",
  csharp: "c#",
  cs: "c#",
  md: "markdown",
  txt: "plain text",
  text: "plain text",
  dockerfile: "docker"
};
function J(t) {
  const e = t.trim().toLowerCase();
  if (!e) return "plain text";
  if (v.has(e)) return e;
  const r = H[e];
  return r && v.has(r) ? r : "plain text";
}
function G(t, e = W) {
  if (t.length <= e) return [t];
  const r = [];
  let o = 0;
  for (; o < t.length; )
    r.push(t.slice(o, o + e)), o += e;
  return r;
}
function g(t, e, r, o) {
  if (e)
    for (const n of G(e)) {
      const s = {
        type: "text",
        text: o ? { content: n, link: { url: o } } : { content: n }
      };
      r && Object.keys(r).length > 0 && (s.annotations = r), t.push(s);
    }
}
function h(t) {
  const e = [], r = /(\*\*([^*]+)\*\*|`([^`]+)`|~~([^~]+)~~|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*([^*\n]+)\*)/g;
  let o = 0, n;
  for (; (n = r.exec(t)) !== null; )
    n.index > o && g(e, t.slice(o, n.index)), n[2] !== void 0 ? g(e, n[2], { bold: !0 }) : n[3] !== void 0 ? g(e, n[3], { code: !0 }) : n[4] !== void 0 ? g(e, n[4], { strikethrough: !0 }) : n[5] !== void 0 && n[6] !== void 0 ? g(e, n[5], void 0, n[6]) : n[7] !== void 0 && g(e, n[7], { italic: !0 }), o = r.lastIndex;
  return o < t.length && g(e, t.slice(o)), e.length === 0 ? [{ type: "text", text: { content: "" } }] : e;
}
function V(t) {
  const e = t.replace(/\r\n/g, `
`).split(`
`), r = [];
  let o = 0;
  for (; o < e.length; ) {
    const n = e[o];
    if (!n.trim()) {
      o += 1;
      continue;
    }
    const s = n.match(/^```([a-zA-Z0-9_+-]*)\s*$/);
    if (s) {
      const c = J(s[1] || ""), u = [];
      for (o += 1; o < e.length && !e[o].match(/^```\s*$/); )
        u.push(e[o]), o += 1;
      o += 1;
      const d = u.join(`
`);
      r.push({
        object: "block",
        type: "code",
        code: {
          rich_text: G(d).map((a) => ({
            type: "text",
            text: { content: a }
          })),
          language: c
        }
      });
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(n.trim())) {
      r.push({
        object: "block",
        type: "divider",
        divider: {}
      }), o += 1;
      continue;
    }
    const i = n.match(/^(#{1,6})\s+(.+)$/);
    if (i) {
      const u = `heading_${Math.min(i[1].length, 3)}`;
      r.push({
        object: "block",
        type: u,
        [u]: {
          rich_text: h(i[2].trim())
        }
      }), o += 1;
      continue;
    }
    if (n.includes("|") && o + 1 < e.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(e[o + 1])) {
      const c = (f) => f.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((y) => y.trim()), u = c(n);
      o += 2;
      const d = [u];
      for (; o < e.length && e[o].includes("|") && e[o].trim(); )
        d.push(c(e[o])), o += 1;
      const a = Math.max(...d.map((f) => f.length), 1), l = d.map((f) => ({
        object: "block",
        type: "table_row",
        table_row: { cells: Array.from(
          { length: a },
          (ct, M) => h(f[M] || "")
        ) }
      }));
      r.push({
        object: "block",
        type: "table",
        table: {
          table_width: a,
          has_column_header: !0,
          has_row_header: !1,
          children: l
        }
      });
      continue;
    }
    if (n.trimStart().startsWith(">")) {
      const c = [];
      for (; o < e.length && e[o].trimStart().startsWith(">"); )
        c.push(e[o].replace(/^\s*>\s?/, "")), o += 1;
      const u = c.join(`
`).trim();
      if (/^💡/.test(u)) {
        const d = u.replace(/^💡\s*/, "");
        r.push({
          object: "block",
          type: "callout",
          callout: {
            icon: { type: "emoji", emoji: "💡" },
            color: "yellow_background",
            rich_text: h(d)
          }
        });
      } else
        r.push({
          object: "block",
          type: "quote",
          quote: {
            rich_text: h(u)
          }
        });
      continue;
    }
    if (/^\s*[-*+]\s+/.test(n)) {
      const c = n.replace(/^\s*[-*+]\s+/, "").trim();
      r.push({
        object: "block",
        type: "bulleted_list_item",
        bulleted_list_item: {
          rich_text: h(c)
        }
      }), o += 1;
      continue;
    }
    if (/^\s*\d+\.\s+/.test(n)) {
      const c = n.replace(/^\s*\d+\.\s+/, "").trim();
      r.push({
        object: "block",
        type: "numbered_list_item",
        numbered_list_item: {
          rich_text: h(c)
        }
      }), o += 1;
      continue;
    }
    const p = [];
    for (; o < e.length && e[o].trim() && !/^(#{1,6}\s+|```|\s*[-*+]\s+|\s*\d+\.\s+|\s*>|(-{3,}|\*{3,})\s*$)/.test(e[o]); )
      p.push(e[o].trim()), o += 1;
    const m = p.join(`
`);
    r.push({
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: h(m)
      }
    });
  }
  return r;
}
function Z(t, e) {
  if (t.length === 0 && e.length === 0) return null;
  const r = [];
  for (const o of e.slice(0, 5))
    r.push({
      object: "block",
      type: "paragraph",
      paragraph: {
        rich_text: [
          { type: "text", text: { content: "原始对话链接：" } },
          { type: "text", text: { content: o, link: { url: o } } }
        ]
      }
    });
  for (const o of t.slice(0, 40)) {
    const n = o.role === "user" ? "🙋 我的提问" : "🤖 AI 原文", s = P(o);
    s && r.push({
      object: "block",
      type: "bulleted_list_item",
      bulleted_list_item: {
        rich_text: h(`**${n}**：${s.replace(/\n+/g, " ")}`)
      }
    }), o.annotation.trim() && r.push({
      object: "block",
      type: "callout",
      callout: {
        icon: { type: "emoji", emoji: "💡" },
        color: "gray_background",
        rich_text: h(`我的批注：${o.annotation.trim()}`)
      }
    });
  }
  return {
    object: "block",
    type: "toggle",
    toggle: {
      rich_text: [
        {
          type: "text",
          text: { content: `📎 原始摘录与对话溯源（共 ${t.length} 条）` },
          annotations: { bold: !0, color: "gray" }
        }
      ],
      children: r.slice(0, 95)
    }
  };
}
function X(t, e) {
  const r = [];
  for (let o = 0; o < t.length; o += e)
    r.push(t.slice(o, o + e));
  return r;
}
const b = "https://api.notion.com/v1", Q = "2022-06-28";
function w(t) {
  return {
    Authorization: `Bearer ${t.trim()}`,
    "Notion-Version": Q,
    "Content-Type": "application/json"
  };
}
function T(t, e) {
  let r = "";
  try {
    r = JSON.parse(e).message || "";
  } catch {
    r = e.slice(0, 200);
  }
  return t === 401 ? "Notion Token 无效或已过期，请检查设置中的 Integration Token。" : t === 403 || t === 404 ? `Notion 无法访问该页面或数据库：请在 Notion 目标页面右上角「··· → Connections / 连接」中添加你的集成。(${r || t})` : t === 429 ? "Notion API 请求过于频繁，请稍后几秒再试。" : `Notion API 错误 (${t})：${r || "未知错误"}`;
}
function Y(t) {
  if (t.object === "database" && Array.isArray(t.title))
    return t.title.map((o) => o.plain_text || "").join("").trim() || "未命名数据库";
  const e = t.properties;
  if (e) {
    for (const r of Object.values(e))
      if ((r == null ? void 0 : r.type) === "title" && Array.isArray(r.title)) {
        const o = r.title.map((n) => n.plain_text || "").join("").trim();
        if (o) return o;
      }
  }
  return "未命名页面";
}
function tt(t) {
  const e = t.icon;
  if ((e == null ? void 0 : e.type) === "emoji" && e.emoji)
    return e.emoji;
}
async function et(t) {
  var e;
  if (!t.trim())
    return { ok: !1, error: "请先填写 Notion Integration Token。" };
  try {
    const r = await fetch(`${b}/users/me`, {
      method: "GET",
      headers: w(t)
    });
    if (!r.ok)
      return { ok: !1, error: T(r.status, await r.text()) };
    const o = await r.json();
    return {
      ok: !0,
      botName: o.name || "Notion Integration",
      workspaceName: ((e = o.bot) == null ? void 0 : e.workspace_name) || ""
    };
  } catch (r) {
    return {
      ok: !1,
      error: `无法连接 Notion API：${r instanceof Error ? r.message : String(r)}`
    };
  }
}
async function rt(t, e = "") {
  if (!t.trim())
    return { ok: !1, error: "请先填写 Notion Integration Token。" };
  try {
    const r = {
      page_size: 40,
      sort: { direction: "descending", timestamp: "last_edited_time" }
    };
    e.trim() && (r.query = e.trim());
    const o = await fetch(`${b}/search`, {
      method: "POST",
      headers: w(t),
      body: JSON.stringify(r)
    });
    if (!o.ok)
      return { ok: !1, error: T(o.status, await o.text()) };
    const s = ((await o.json()).results || []).filter((i) => i.object === "page" || i.object === "database").map((i) => ({
      id: String(i.id || ""),
      type: i.object === "database" ? "database" : "page",
      title: Y(i),
      icon: tt(i),
      url: typeof i.url == "string" ? i.url : void 0,
      lastEditedTime: typeof i.last_edited_time == "string" ? i.last_edited_time : void 0
    }));
    return s.sort((i, p) => i.type !== p.type ? i.type === "database" ? -1 : 1 : 0), { ok: !0, targets: s };
  } catch (r) {
    return {
      ok: !1,
      error: `搜索 Notion 目标失败：${r instanceof Error ? r.message : String(r)}`
    };
  }
}
function ot(t, e) {
  const r = {}, o = e.title.trim() || "AI 脑暴沉淀笔记";
  let n = "Name";
  for (const [a, l] of Object.entries(t))
    if ((l == null ? void 0 : l.type) === "title") {
      n = a;
      break;
    }
  r[n] = {
    title: [{ text: { content: o.slice(0, 200) } }]
  };
  const s = e.platform === "chatgpt" ? "ChatGPT" : e.platform === "gemini" ? "Gemini" : e.platform === "mixed" ? "ChatGPT + Gemini" : "AI 对话", i = e.sourceUrls.find((a) => /^https?:\/\//i.test(a)), p = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  let m = !1, c = !1, u = !1, d = !1;
  for (const [a, l] of Object.entries(t)) {
    if (!(l != null && l.type) || a === n) continue;
    const f = a.toLowerCase();
    if (l.type === "url" && i && !m) {
      r[a] = { url: i }, m = !0;
      continue;
    }
    if (l.type === "select" && !u && /(platform|source|ai|来源|平台|工具)/i.test(f)) {
      r[a] = { select: { name: s } }, u = !0;
      continue;
    }
    if (l.type === "multi_select" && !c && e.tags.length > 0 && /(tag|topic|category|标签|分类|主题)/i.test(f)) {
      r[a] = {
        multi_select: e.tags.slice(0, 8).map((y) => ({ name: y.replace(/,/g, " ").trim() })).filter((y) => y.name)
      }, c = !0;
      continue;
    }
    l.type === "date" && !d && /(date|created|time|日期|时间)/i.test(f) && (r[a] = { date: { start: p } }, d = !0);
  }
  return r;
}
async function nt(t, e, r, o) {
  if (!t.trim())
    return { ok: !1, error: "请先在「设置」中配置 Notion Integration Token。" };
  if (!e.trim())
    return { ok: !1, error: "请先在「设置」中选择要保存到的 Notion 页面或数据库。" };
  try {
    const n = V(o.markdown);
    if (o.includeSourceToggle && o.excerpts.length > 0) {
      const a = Z(o.excerpts, o.sourceUrls);
      a && (n.push({ object: "block", type: "divider", divider: {} }), n.push(a));
    }
    const s = X(n, 100), i = s[0] || [];
    let p, m;
    if (r === "database") {
      const a = await fetch(`${b}/databases/${e}`, {
        method: "GET",
        headers: w(t)
      });
      if (!a.ok)
        return { ok: !1, error: T(a.status, await a.text()) };
      const l = await a.json();
      p = { database_id: e }, m = ot(l.properties || {}, o);
    } else
      p = { page_id: e }, m = {
        title: {
          title: [{ text: { content: (o.title.trim() || "AI 脑暴沉淀笔记").slice(0, 200) } }]
        }
      };
    const c = await fetch(`${b}/pages`, {
      method: "POST",
      headers: w(t),
      body: JSON.stringify({
        parent: p,
        icon: { type: "emoji", emoji: "✨" },
        properties: m,
        children: i
      })
    });
    if (!c.ok)
      return { ok: !1, error: T(c.status, await c.text()) };
    const u = await c.json(), d = u.id;
    if (d && s.length > 1)
      for (let a = 1; a < s.length; a += 1) {
        const l = await fetch(`${b}/blocks/${d}/children`, {
          method: "PATCH",
          headers: w(t),
          body: JSON.stringify({ children: s[a] })
        });
        if (!l.ok)
          return {
            ok: !1,
            pageId: d,
            url: u.url,
            error: `页面已创建，但追加后续内容失败：${T(l.status, await l.text())}`
          };
      }
    return {
      ok: !0,
      pageId: d,
      url: u.url
    };
  } catch (n) {
    return {
      ok: !1,
      error: `推送到 Notion 失败：${n instanceof Error ? n.message : String(n)}`
    };
  }
}
const it = ["chatgpt.com", "chat.openai.com", "gemini.google.com"];
function N(t) {
  if (!t) return !1;
  try {
    const e = new URL(t).hostname.toLowerCase();
    return it.some((r) => e === r || e.endsWith(`.${r}`));
  } catch {
    return !1;
  }
}
let _ = /* @__PURE__ */ new Set(), k = null;
var A, E;
(E = (A = chrome.sidePanel) == null ? void 0 : A.setPanelBehavior) == null || E.call(A, { openPanelOnActionClick: !0 }).catch(() => {
});
async function st(t) {
  try {
    await chrome.tabs.sendMessage(t, { type: "ATN_REQUEST_CONTEXT" });
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: t },
        files: ["content.js"]
      });
    } catch {
    }
  }
}
async function S(t, e) {
  try {
    return await chrome.tabs.sendMessage(t, e);
  } catch {
    await st(t);
    try {
      return await chrome.tabs.sendMessage(t, e);
    } catch {
      return null;
    }
  }
}
async function j(t) {
  if (!(t != null && t.id) || !N(t.url)) return;
  k !== null && k !== t.id && await S(k, { type: "ATN_SET_ACTIVE", active: !1 }), k = t.id;
  const r = (await B()).excerpts.map((o) => o.blockId);
  await S(t.id, {
    type: "ATN_SET_ACTIVE",
    active: !0,
    selectedBlockIds: r
  });
}
async function at() {
  k = null;
  const t = await chrome.tabs.query({});
  await Promise.all(
    t.filter((e) => e.id && N(e.url)).map((e) => S(e.id, { type: "ATN_SET_ACTIVE", active: !1 }))
  );
}
chrome.runtime.onConnect.addListener((t) => {
  t.name === "atn-sidepanel" && (_.add(t), chrome.tabs.query({ active: !0, currentWindow: !0 }).then(([e]) => {
    j(e);
  }), t.onDisconnect.addListener(() => {
    _.delete(t), _.size === 0 && at();
  }));
});
chrome.tabs.onActivated.addListener(async ({ tabId: t }) => {
  if (_.size !== 0)
    try {
      const e = await chrome.tabs.get(t);
      await j(e);
    } catch {
    }
});
chrome.tabs.onUpdated.addListener(async (t, e, r) => {
  _.size !== 0 && e.status === "complete" && r.active && N(r.url) && await j(r);
});
chrome.runtime.onMessage.addListener(
  (t, e, r) => {
    var o, n;
    if (!(!t || typeof t != "object")) {
      if (t.type === "ATN_OPEN_SIDEPANEL") {
        const s = (o = e.tab) == null ? void 0 : o.windowId;
        if (s !== void 0 && ((n = chrome.sidePanel) != null && n.open))
          return chrome.sidePanel.open({ windowId: s }).then(() => r({ ok: !0 })).catch((i) => r({ ok: !1, error: String(i) })), !0;
        r({ ok: !1 });
        return;
      }
      if (t.type === "ATN_FORWARD_TO_ACTIVE_TAB")
        return (async () => {
          const [s] = await chrome.tabs.query({ active: !0, currentWindow: !0 });
          if (!(s != null && s.id) || !N(s.url)) {
            r({ ok: !1, unsupported: !0 });
            return;
          }
          const i = await S(s.id, t.message);
          r(i ?? { ok: !1 });
        })(), !0;
      if (t.type === "ATN_NOTION_TEST")
        return et(t.token).then(r), !0;
      if (t.type === "ATN_NOTION_SEARCH")
        return (async () => {
          const s = await I(), i = t.token ?? s.notion.token, p = await rt(i, t.query || "");
          r(p);
        })(), !0;
      if (t.type === "ATN_NOTION_PUSH")
        return (async () => {
          const s = await I(), i = t.payload.targetId || s.notion.targetId, p = t.payload.targetType || s.notion.targetType, m = await nt(
            s.notion.token,
            i,
            p,
            t.payload
          );
          r(m);
        })(), !0;
      if (t.type === "ATN_AI_ORGANIZE")
        return (async () => {
          const s = await I(), i = await L(s.ai, t.payload);
          r(i);
        })(), !0;
      if (t.type === "ATN_AI_TEST")
        return z(t.ai).then(r), !0;
    }
  }
);
