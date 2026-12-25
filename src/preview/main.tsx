import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { App } from '../sidepanel/App';
import '../sidepanel/styles.css';
import { blockToExcerpt, scanConversationBlocks, type ScannedBlock } from '../content/scanner';
import { SelectionOverlay } from '../content/overlay';
import type { SidePanelBridge } from '../sidepanel/bridge';
import type { ContentToSidepanelMessage, ConversationContext, Platform } from '../shared/types';
import { localSmartOrganize } from '../shared/localOrganizer';

const DEMO_CONVERSATIONS: Record<
  'chatgpt' | 'gemini',
  { context: ConversationContext; html: string }
> = {
  chatgpt: {
    context: {
      platform: 'chatgpt',
      conversationId: 'chatgpt:demo-frog-01',
      title: '《旅行青蛙》爆火原因与产品命题拆解',
      url: 'https://chatgpt.com/c/demo-frog-01',
    },
    html: `
      <article data-testid="conversation-turn-1" class="demo-turn">
        <div data-message-author-role="user" class="demo-user-bubble">
          <div class="whitespace-pre-wrap">我们复盘一下《旅行青蛙》当年为什么能现象级爆火？它背后真正值得研究的产品命题是什么？</div>
        </div>
      </article>
      <article data-testid="conversation-turn-2" class="demo-turn">
        <div data-message-author-role="assistant" class="demo-ai-msg">
          <div class="markdown">
            <p>这是一个非常值得深入研究的产品命题——它本质上回答了：<strong>在一个高度内卷、充满焦虑的社交网络时代，如何用“极低负罪感”构建高粘性的情感陪伴</strong>。</p>
            <h2>一、爆火背后的三个核心价值</h2>
            <ul>
              <li><strong>反焦虑的“零惩罚”机制</strong>：不需要打卡、不会饿死、没有排行榜，彻底卸下了用户的日常任务负担。
                <ul>
                  <li>细碎说明：传统养成游戏往往通过体力恢复、限时活动制造 FOMO 焦虑，而它反其道而行之。</li>
                </ul>
              </li>
              <li><strong>不确定性带来的情感惊喜循环</strong>：青蛙随时出门、随机带回不同地点的明信片，形成了天然的“可变奖励”。</li>
              <li><strong>极强的社交货币属性</strong>：每一张明信片都带有“佛系养娃”的共鸣感，天然适合发朋友圈与朋友讨论。</li>
            </ul>
            <h2>二、拆解关键的留存循环</h2>
            <p>为了方便你理解，下面顺便把它的六步基础操作拆开来说一下，其实核心闭环非常简洁：</p>
            <ol>
              <li><strong>收割三叶草（极轻操作）</strong>：打开 10 秒即可完成资源积累。</li>
              <li><strong>打包行囊（微决策）</strong>：不同食物和护身符影响旅行方向。</li>
              <li><strong>等待与牵挂（情感发酵）</strong>：离线期间反而产生心理期待。</li>
              <li><strong>明信片回流（情感兑现与分享）</strong>：触发二次传播。</li>
            </ol>
            <blockquote>最稀缺的不是让人沉迷 3 小时的强刺激，而是让人每天愿意温柔地看一眼的“轻量牵挂”。</blockquote>
          </div>
        </div>
      </article>
    `,
  },
  gemini: {
    context: {
      platform: 'gemini',
      conversationId: 'gemini:demo-pkm-02',
      title: 'AI 对话知识沉淀的低摩擦工作流设计',
      url: 'https://gemini.google.com/app/demo-pkm-02',
    },
    html: `
      <user-query class="demo-turn">
        <div class="query-text demo-user-bubble">
          <p class="query-text-line">平时在 ChatGPT 和 Gemini 里头脑风暴聊得很嗨，但事后整篇导入 Notion 反而懒得再读。怎么设计一个更轻量的筛选沉淀流程？</p>
        </div>
      </user-query>
      <model-response class="demo-turn">
        <message-content class="demo-ai-msg">
          <div class="markdown">
            <p>痛点的核心在于<strong>“阅读态”和“整理态”被强行割裂了</strong>。事后全文导入等于把筛选成本推迟到了未来，结果变成数字囤积。</p>
            <h3>三步低摩擦沉淀架构</h3>
            <ul>
              <li><strong>边读边筛（阅读即筛选）</strong>：在每段话、每个要点左侧放置轻量化勾选框，看到好观点顺手一勾，不打断思考心流。</li>
              <li><strong>即时批注（思考当场落盘）</strong>：对某段 AI 观点有灵感时立刻写下自己的批注，这是整篇笔记最有价值的原创部分。</li>
              <li><strong>一键重构 + 沉淀 Notion</strong>：将零碎勾选的片段重排逻辑，一键生成带 Callout 批注和折叠溯源块的 Notion 页面。</li>
            </ul>
            <table-block>
              <table>
                <tr><th>工作流</th><th>摩擦成本</th><th>回看可读性</th></tr>
                <tr><td>全文复制粘贴</td><td>低（导入） / 极高（事后整理）</td><td>差，充满对话废话</td></tr>
                <tr><td>边读边勾 + AI 整理入 Notion</td><td>极低，顺手完成</td><td>极高，结构清晰含个人批注</td></tr>
              </table>
            </table-block>
          </div>
        </message-content>
      </model-response>
    `,
  },
};

const PreviewSandbox: React.FC = () => {
  const [platform, setPlatform] = useState<'chatgpt' | 'gemini'>('chatgpt');
  const chatContainerRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<SelectionOverlay | null>(null);
  const blocksRef = useRef<ScannedBlock[]>([]);
  const selectedIdsRef = useRef<Set<string>>(new Set());
  const listenerRef = useRef<((msg: ContentToSidepanelMessage) => void) | null>(null);
  const contextRef = useRef<ConversationContext>(DEMO_CONVERSATIONS.chatgpt.context);

  const currentDemo = DEMO_CONVERSATIONS[platform];
  contextRef.current = currentDemo.context;

  const bridge = useMemo<SidePanelBridge>(
    () => ({
      connect(onMessage) {
        listenerRef.current = onMessage;
        return () => {
          listenerRef.current = null;
        };
      },
      async sendToContent(msg) {
        if (msg.type === 'ATN_REQUEST_CONTEXT') {
          return { ok: true, context: contextRef.current };
        }
        if (msg.type === 'ATN_SET_ACTIVE') {
          overlayRef.current?.setActive(msg.active);
          if (msg.selectedBlockIds) {
            selectedIdsRef.current = new Set(msg.selectedBlockIds);
            overlayRef.current?.setSelectedIds(selectedIdsRef.current);
          }
          return { ok: true, context: contextRef.current };
        }
        if (msg.type === 'ATN_SYNC_SELECTED') {
          selectedIdsRef.current = new Set(msg.selectedBlockIds);
          overlayRef.current?.setSelectedIds(selectedIdsRef.current);
          return { ok: true };
        }
        if (msg.type === 'ATN_CLEAR_SELECTIONS') {
          selectedIdsRef.current.clear();
          overlayRef.current?.setSelectedIds(selectedIdsRef.current);
          return { ok: true };
        }
        if (msg.type === 'ATN_SCROLL_TO_BLOCK') {
          const ok = overlayRef.current?.scrollToBlock(msg.blockId) ?? false;
          return { ok };
        }
        if (msg.type === 'ATN_SELECT_ALL_AI') {
          const added = blocksRef.current.filter(
            (b) => b.role === 'assistant' && !selectedIdsRef.current.has(b.blockId)
          );
          added.forEach((b) => selectedIdsRef.current.add(b.blockId));
          overlayRef.current?.setSelectedIds(selectedIdsRef.current);
          if (added.length > 0) {
            listenerRef.current?.({
              type: 'ATN_BATCH_TOGGLED',
              selected: true,
              excerpts: added.map((b) => blockToExcerpt(b, contextRef.current)),
            });
          }
          return { ok: true };
        }
        if (msg.type === 'ATN_SELECT_HEADINGS_AND_KEYPOINTS') {
          const added = blocksRef.current.filter(
            (b) =>
              b.role === 'assistant' &&
              (b.kind === 'heading' || b.kind === 'list-item' || b.kind === 'blockquote') &&
              !selectedIdsRef.current.has(b.blockId)
          );
          added.forEach((b) => selectedIdsRef.current.add(b.blockId));
          overlayRef.current?.setSelectedIds(selectedIdsRef.current);
          if (added.length > 0) {
            listenerRef.current?.({
              type: 'ATN_BATCH_TOGGLED',
              selected: true,
              excerpts: added.map((b) => blockToExcerpt(b, contextRef.current)),
            });
          }
          return { ok: true };
        }
        return { ok: true };
      },
      async testNotion(token) {
        if (!token.trim()) return { ok: false, error: '请输入 Token' };
        return { ok: true, botName: 'AI to Notion Bot', workspaceName: 'Demo Workspace' };
      },
      async searchNotion() {
        return {
          ok: true,
          targets: [
            { id: 'db-demo-1', type: 'database', title: 'AI 脑暴与灵感库', icon: '🧠' },
            { id: 'page-demo-2', type: 'page', title: '产品思考沉淀', icon: '📝' },
          ],
        };
      },
      async pushNotion(payload) {
        return {
          ok: true,
          pageId: 'demo-page-123',
          url: `https://www.notion.so/demo-${encodeURIComponent(payload.title)}`,
        };
      },
      async organizeAi(payload) {
        return {
          ok: true,
          markdown: localSmartOrganize(payload.excerpts, payload.noteTitle),
        };
      },
      async testAi() {
        return { ok: true, reply: '连接成功（沙盒演示）' };
      },
    }),
    []
  );

  useEffect(() => {
    const container = chatContainerRef.current;
    if (!container) return;

    const overlay = new SelectionOverlay(
      {
        onToggleBlock: (block, nextSelected) => {
          if (nextSelected) selectedIdsRef.current.add(block.blockId);
          else selectedIdsRef.current.delete(block.blockId);
          overlay.setSelectedIds(selectedIdsRef.current);
          listenerRef.current?.({
            type: 'ATN_BLOCK_TOGGLED',
            selected: nextSelected,
            excerpt: blockToExcerpt(block, contextRef.current),
          });
        },
        onToggleTurn: (turnBlocks, selectAll) => {
          const changed: ScannedBlock[] = [];
          for (const b of turnBlocks) {
            const has = selectedIdsRef.current.has(b.blockId);
            if (selectAll && !has) {
              selectedIdsRef.current.add(b.blockId);
              changed.push(b);
            } else if (!selectAll && has) {
              selectedIdsRef.current.delete(b.blockId);
              changed.push(b);
            }
          }
          overlay.setSelectedIds(selectedIdsRef.current);
          if (changed.length > 0) {
            listenerRef.current?.({
              type: 'ATN_BATCH_TOGGLED',
              selected: selectAll,
              excerpts: changed.map((b) => blockToExcerpt(b, contextRef.current)),
            });
          }
        },
        onOpenSidePanel: () => {},
      },
      container
    );

    overlayRef.current = overlay;
    overlay.setActive(true);

    const onScroll = () => overlay.scheduleReposition();
    container.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      container.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      overlay.destroy();
      overlayRef.current = null;
    };
  }, []);

  useEffect(() => {
    const container = chatContainerRef.current;
    if (!container || !overlayRef.current) return;
    const scanned = scanConversationBlocks(
      container,
      platform as Platform,
      currentDemo.context.conversationId
    );
    blocksRef.current = scanned;
    overlayRef.current.setBlocks(scanned);
    overlayRef.current.setSelectedIds(selectedIdsRef.current);
    listenerRef.current?.({
      type: 'ATN_CONTEXT_UPDATE',
      context: currentDemo.context,
      selectedBlockIds: Array.from(selectedIdsRef.current),
    });
  }, [platform, currentDemo]);

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden' }}>
      <style>{`
        .demo-left {
          flex: 1;
          display: flex;
          flex-direction: column;
          background: #ffffff;
          border-right: 1px solid #e7e2d9;
          min-width: 0;
        }
        .demo-topbar {
          height: 50px;
          padding: 0 20px;
          border-bottom: 1px solid #eae6df;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #faf9f6;
        }
        .demo-switch {
          display: inline-flex;
          gap: 6px;
        }
        .demo-chat-scroll {
          flex: 1;
          overflow-y: auto;
          padding: 36px 44px 80px 64px;
        }
        .demo-chat-inner {
          max-width: 720px;
          margin: 0 auto;
        }
        .demo-turn {
          display: block;
          margin-bottom: 28px;
        }
        .demo-user-bubble {
          background: #f3f0ea;
          color: #1c1917;
          padding: 13px 16px;
          border-radius: 14px;
          font-size: 14.5px;
          line-height: 1.6;
        }
        .demo-ai-msg {
          font-size: 14.8px;
          line-height: 1.75;
          color: #1c1917;
        }
        .demo-ai-msg h2, .demo-ai-msg h3 {
          margin: 22px 0 10px;
          font-size: 17px;
        }
        .demo-ai-msg p {
          margin: 12px 0;
          padding: 3px 6px;
        }
        .demo-ai-msg ul, .demo-ai-msg ol {
          margin: 10px 0;
          padding-left: 22px;
        }
        .demo-ai-msg li {
          margin: 8px 0;
          padding: 3px 6px;
        }
        .demo-ai-msg blockquote {
          margin: 14px 0;
          padding: 10px 14px;
          border-left: 3px solid #d6cfc3;
          background: #faf9f6;
          color: #57534e;
        }
        .demo-ai-msg table {
          width: 100%;
          border-collapse: collapse;
          margin: 12px 0;
          font-size: 13.5px;
        }
        .demo-ai-msg th, .demo-ai-msg td {
          border: 1px solid #e7e2d9;
          padding: 8px 10px;
          text-align: left;
        }
        .demo-ai-msg th {
          background: #f3f0ea;
        }
        .demo-right {
          width: 420px;
          flex-shrink: 0;
          height: 100vh;
        }
      `}</style>

      <div className="demo-left">
        <div className="demo-topbar">
          <div style={{ fontWeight: 700, fontSize: 14, color: '#1c1917' }}>
            模拟左侧 AI 对话页 · {platform === 'chatgpt' ? 'ChatGPT' : 'Gemini'}
          </div>
          <div className="demo-switch">
            <button
              type="button"
              className={`sp-chip-btn ${platform === 'chatgpt' ? 'is-active' : ''}`}
              onClick={() => setPlatform('chatgpt')}
            >
              ChatGPT 对话示例
            </button>
            <button
              type="button"
              className={`sp-chip-btn ${platform === 'gemini' ? 'is-active' : ''}`}
              onClick={() => setPlatform('gemini')}
            >
              Gemini 对话示例
            </button>
          </div>
        </div>

        <div className="demo-chat-scroll" ref={chatContainerRef}>
          <div
            className="demo-chat-inner"
            dangerouslySetInnerHTML={{ __html: currentDemo.html }}
          />
        </div>
      </div>

      <div className="demo-right">
        <App bridge={bridge} initialContext={currentDemo.context} />
      </div>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('preview-root')!).render(
  <React.StrictMode>
    <PreviewSandbox />
  </React.StrictMode>
);
