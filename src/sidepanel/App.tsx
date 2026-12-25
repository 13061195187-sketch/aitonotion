import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookmarkCheck,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  buildExternalAgentPrompt,
  compileExcerptsToMarkdown,
  localSmartOrganize,
} from '../shared/localOrganizer';
import {
  DEFAULT_SESSION,
  loadArchive,
  loadSession,
  loadSettings,
  saveArchive,
  saveSession,
  saveSettings,
} from '../shared/storage';
import {
  DEFAULT_SETTINGS,
  type ArchivedNote,
  type ContentToSidepanelMessage,
  type ConversationContext,
  type ExcerptItem,
  type ExtensionSettings,
  type OrganizePreset,
  type Platform,
  type WorkspaceSessionState,
} from '../shared/types';
import { createChromeBridge, EMPTY_CONTEXT, type SidePanelBridge } from './bridge';
import { copyPlainText, copyRichAndMarkdown, downloadMarkdownFile } from './clipboard';
import { ArchiveTab } from './components/ArchiveTab';
import { DraftTab } from './components/DraftTab';
import { ExcerptsTab } from './components/ExcerptsTab';
import { SettingsTab } from './components/SettingsTab';

type TabKey = 'excerpts' | 'draft' | 'archive' | 'settings';

interface ToastState {
  id: number;
  text: string;
  isError?: boolean;
  linkUrl?: string;
  linkLabel?: string;
}

interface AppProps {
  bridge?: SidePanelBridge;
  initialContext?: ConversationContext;
}

export const App: React.FC<AppProps> = ({ bridge: externalBridge, initialContext }) => {
  const bridge = useMemo(() => externalBridge ?? createChromeBridge(), [externalBridge]);

  const [activeTab, setActiveTab] = useState<TabKey>('excerpts');
  const [context, setContext] = useState<ConversationContext>(initialContext ?? EMPTY_CONTEXT);
  const [selectionActive, setSelectionActive] = useState(true);

  const [settings, setSettings] = useState<ExtensionSettings>(DEFAULT_SETTINGS);
  const [session, setSession] = useState<WorkspaceSessionState>(DEFAULT_SESSION);
  const [archive, setArchive] = useState<ArchivedNote[]>([]);

  const [isOrganizing, setIsOrganizing] = useState(false);
  const [organizeError, setOrganizeError] = useState<string | null>(null);
  const [isPushingNotion, setIsPushingNotion] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  const notify = useCallback(
    (text: string, opts?: { isError?: boolean; linkUrl?: string; linkLabel?: string }) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        text,
        isError: opts?.isError,
        linkUrl: opts?.linkUrl,
        linkLabel: opts?.linkLabel,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, opts?.linkUrl ? 6500 : 3200);
    },
    []
  );

  // Apply theme preference
  useEffect(() => {
    const applyTheme = () => {
      const pref = settings.ui.theme;
      const isDark =
        pref === 'dark' ||
        (pref === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
      document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    };
    applyTheme();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', applyTheme);
    return () => mq?.removeEventListener?.('change', applyTheme);
  }, [settings.ui.theme]);

  // Initial load from persistent storage
  useEffect(() => {
    Promise.all([loadSettings(), loadSession(), loadArchive()]).then(
      ([loadedSettings, loadedSession, loadedArchive]) => {
        setSettings(loadedSettings);
        setSession(loadedSession);
        setArchive(loadedArchive);
      }
    );
  }, []);

  const updateSession = useCallback(
    (updater: (prev: WorkspaceSessionState) => WorkspaceSessionState) => {
      setSession((prev) => {
        const next = updater(prev);
        saveSession(next);
        return next;
      });
    },
    []
  );

  const handleSaveSettings = useCallback((next: ExtensionSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  // Connect to background / content script
  useEffect(() => {
    const handleMessage = (msg: ContentToSidepanelMessage) => {
      if (msg.type === 'ATN_CONTEXT_UPDATE') {
        setContext(msg.context);
        updateSession((prev) => {
          const nextTitle = prev.noteTitle || msg.context.title;
          if (
            prev.collectionMode === 'single' &&
            prev.excerpts.length > 0 &&
            msg.context.conversationId &&
            prev.excerpts[0].conversationId !== msg.context.conversationId
          ) {
            // In single-chat mode, switching to a new conversation starts fresh for that chat
            return {
              ...prev,
              noteTitle: msg.context.title,
              excerpts: [],
              draftMarkdown: '',
            };
          }
          return { ...prev, noteTitle: nextTitle };
        });
        return;
      }

      if (msg.type === 'ATN_BLOCK_TOGGLED') {
        updateSession((prev) => {
          const exists = prev.excerpts.some((e) => e.id === msg.excerpt.id);
          let nextExcerpts: ExcerptItem[];
          if (msg.selected) {
            nextExcerpts = exists
              ? prev.excerpts
              : [...prev.excerpts, msg.excerpt].sort((a, b) => {
                  if (a.conversationId === b.conversationId) return a.order - b.order;
                  return a.createdAt - b.createdAt;
                });
          } else {
            nextExcerpts = prev.excerpts.filter((e) => e.id !== msg.excerpt.id);
          }
          return {
            ...prev,
            noteTitle: prev.noteTitle || msg.excerpt.conversationTitle,
            excerpts: nextExcerpts,
          };
        });
        return;
      }

      if (msg.type === 'ATN_BATCH_TOGGLED') {
        updateSession((prev) => {
          if (msg.selected) {
            const byId = new Map(prev.excerpts.map((e) => [e.id, e]));
            for (const ex of msg.excerpts) {
              if (!byId.has(ex.id)) byId.set(ex.id, ex);
            }
            const nextExcerpts = Array.from(byId.values()).sort((a, b) => {
              if (a.conversationId === b.conversationId) return a.order - b.order;
              return a.createdAt - b.createdAt;
            });
            return {
              ...prev,
              noteTitle: prev.noteTitle || msg.excerpts[0]?.conversationTitle || '',
              excerpts: nextExcerpts,
            };
          } else {
            const removeSet = new Set(msg.excerpts.map((e) => e.id));
            return {
              ...prev,
              excerpts: prev.excerpts.filter((e) => !removeSet.has(e.id)),
            };
          }
        });
      }
    };

    const disconnect = bridge.connect(handleMessage);

    // Request initial context from active tab
    bridge.sendToContent({ type: 'ATN_REQUEST_CONTEXT' }).then((res) => {
      if (res && res.context) {
        const ctx = res.context as ConversationContext;
        setContext(ctx);
        updateSession((prev) => ({
          ...prev,
          noteTitle: prev.noteTitle || ctx.title,
        }));
      }
    });

    return disconnect;
  }, [bridge, updateSession]);

  // Keep content script checkbox state in sync when excerpts change
  const syncSelectedIdsToContent = useCallback(
    (excerpts: ExcerptItem[]) => {
      bridge.sendToContent({
        type: 'ATN_SYNC_SELECTED',
        selectedBlockIds: excerpts.map((e) => e.blockId),
      });
    },
    [bridge]
  );

  const toggleSelectionMode = async () => {
    const next = !selectionActive;
    setSelectionActive(next);
    await bridge.sendToContent({
      type: 'ATN_SET_ACTIVE',
      active: next,
      selectedBlockIds: session.excerpts.map((e) => e.blockId),
    });
  };

  const handleRemoveExcerpt = (id: string) => {
    const nextExcerpts = session.excerpts.filter((e) => e.id !== id);
    updateSession((prev) => ({ ...prev, excerpts: nextExcerpts }));
    syncSelectedIdsToContent(nextExcerpts);
  };

  const handleClearAll = () => {
    updateSession((prev) => ({ ...prev, excerpts: [], draftMarkdown: '' }));
    bridge.sendToContent({ type: 'ATN_CLEAR_SELECTIONS' });
    notify('已清空当前摘录');
  };

  const handleMoveExcerpt = (id: string, direction: -1 | 1) => {
    updateSession((prev) => {
      const idx = prev.excerpts.findIndex((e) => e.id === id);
      if (idx === -1) return prev;
      const target = idx + direction;
      if (target < 0 || target >= prev.excerpts.length) return prev;
      const copy = [...prev.excerpts];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return { ...prev, excerpts: copy };
    });
  };

  const handleEditExcerpt = (id: string, nextMarkdown: string | undefined) => {
    updateSession((prev) => ({
      ...prev,
      excerpts: prev.excerpts.map((e) =>
        e.id === id ? { ...e, editedMarkdown: nextMarkdown } : e
      ),
    }));
  };

  const handleUpdateAnnotation = (id: string, annotation: string) => {
    updateSession((prev) => ({
      ...prev,
      excerpts: prev.excerpts.map((e) => (e.id === id ? { ...e, annotation } : e)),
    }));
  };

  const handleJumpToBlock = async (item: ExcerptItem) => {
    const res = await bridge.sendToContent({
      type: 'ATN_SCROLL_TO_BLOCK',
      blockId: item.blockId,
    });
    if (!res?.ok) {
      notify('原文不在当前打开的对话页面中', { isError: true });
    }
  };

  const resolveActiveMarkdown = (): string => {
    if (activeTab === 'draft' && session.draftMarkdown.trim()) {
      return session.draftMarkdown;
    }
    if (session.draftMarkdown.trim() && activeTab !== 'excerpts') {
      return session.draftMarkdown;
    }
    return compileExcerptsToMarkdown(session.excerpts, {
      title: session.noteTitle || context.title || 'AI 脑暴沉淀',
      includeSourceHeader: true,
    });
  };

  const computePlatformSummary = (items: ExcerptItem[]): Platform | 'mixed' => {
    const set = new Set(items.map((e) => e.platform).filter((p) => p !== 'unknown'));
    if (set.size > 1) return 'mixed';
    if (set.size === 1) return Array.from(set)[0];
    return context.platform;
  };

  const handleRunAiOrganize = async () => {
    if (session.excerpts.length === 0) return;
    setActiveTab('draft');
    setOrganizeError(null);
    setIsOrganizing(true);
    try {
      const res = await bridge.organizeAi({
        excerpts: session.excerpts,
        noteTitle: session.noteTitle || context.title || 'AI 脑暴沉淀',
        preset: session.preset,
        customPrompt: settings.ai.customPrompt,
      });
      if (res.ok && res.markdown) {
        updateSession((prev) => ({ ...prev, draftMarkdown: res.markdown || '' }));
        notify('AI 整理完成，可直接微调或一键存到 Notion');
      } else {
        setOrganizeError(res.error || 'AI 整理失败');
      }
    } finally {
      setIsOrganizing(false);
    }
  };

  const handleRunLocalOrganize = () => {
    if (session.excerpts.length === 0) return;
    setActiveTab('draft');
    setOrganizeError(null);
    const result = localSmartOrganize(
      session.excerpts,
      session.noteTitle || context.title || 'AI 脑暴沉淀'
    );
    updateSession((prev) => ({ ...prev, draftMarkdown: result }));
    notify('已完成离线本地排版整理');
  };

  const handleCopyForExternalAgent = async () => {
    if (session.excerpts.length === 0) return;
    const prompt = buildExternalAgentPrompt(
      session.excerpts,
      session.noteTitle || context.title || 'AI 脑暴沉淀',
      session.preset,
      settings.ai.customPrompt
    );
    const ok = await copyPlainText(prompt);
    notify(
      ok ? '已复制完整整理提示词与摘录，可直接粘贴给本地 Agent / Codex / Claude' : '复制失败',
      { isError: !ok }
    );
  };

  const handleCopyCurrent = async () => {
    const md = resolveActiveMarkdown();
    if (!md.trim()) return;
    const ok = await copyRichAndMarkdown(md);
    notify(
      ok
        ? '已复制（支持直接粘贴到 Notion / 飞书文档 / Obsidian）'
        : '复制失败，请重试',
      { isError: !ok }
    );
  };

  const handleDownloadCurrent = () => {
    const md = resolveActiveMarkdown();
    if (!md.trim()) return;
    downloadMarkdownFile(session.noteTitle || context.title || 'ai-note', md);
    notify('已导出 .md Markdown 文件');
  };

  const handleSaveToLocalArchive = (notionPageUrl?: string) => {
    if (session.excerpts.length === 0 && !session.draftMarkdown.trim()) return;
    const title = session.noteTitle.trim() || context.title || '未命名脑暴笔记';
    const urls = Array.from(
      new Set([
        ...session.excerpts.map((e) => e.conversationUrl).filter(Boolean),
        ...(context.url ? [context.url] : []),
      ])
    );

    const now = Date.now();
    const note: ArchivedNote = {
      id: `note_${now}_${Math.random().toString(36).slice(2, 7)}`,
      title,
      platform: computePlatformSummary(session.excerpts),
      conversationUrls: urls,
      excerpts: session.excerpts,
      draftMarkdown: session.draftMarkdown,
      activeSource: session.draftMarkdown.trim() ? 'draft' : 'excerpts',
      notionPageUrl,
      notionSyncedAt: notionPageUrl ? now : undefined,
      createdAt: now,
      updatedAt: now,
    };

    const nextArchive = [note, ...archive].slice(0, 100);
    setArchive(nextArchive);
    saveArchive(nextArchive);
    if (!notionPageUrl) {
      notify('已存入本地离线笔记库');
    }
  };

  const pushMarkdownToNotion = async (params: {
    title: string;
    markdown: string;
    excerpts: ExcerptItem[];
    platform: Platform | 'mixed';
    sourceUrls: string[];
    archiveId?: string;
  }) => {
    if (!settings.notion.token.trim() || !settings.notion.targetId.trim()) {
      setActiveTab('settings');
      notify('请先在「设置」中连接 Notion 并选择保存目标', { isError: true });
      return;
    }

    setIsPushingNotion(true);
    try {
      const tags = settings.notion.defaultTags
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await bridge.pushNotion({
        title: params.title,
        markdown: params.markdown,
        excerpts: params.excerpts,
        platform: params.platform,
        sourceUrls: params.sourceUrls,
        tags,
        includeSourceToggle:
          settings.notion.includeSourceToggle &&
          params.markdown.trim() !==
            compileExcerptsToMarkdown(params.excerpts, {
              title: params.title,
              includeSourceHeader: true,
            }).trim(),
      });

      if (res.ok) {
        if (params.archiveId) {
          const updated = archive.map((n) =>
            n.id === params.archiveId
              ? { ...n, notionPageUrl: res.url, notionSyncedAt: Date.now() }
              : n
          );
          setArchive(updated);
          saveArchive(updated);
        } else {
          handleSaveToLocalArchive(res.url);
        }
        notify('已成功沉淀到 Notion！', {
          linkUrl: res.url,
          linkLabel: '在 Notion 中打开 ↗',
        });
      } else {
        notify(res.error || '保存到 Notion 失败', { isError: true });
      }
    } finally {
      setIsPushingNotion(false);
    }
  };

  const handlePushCurrentToNotion = () => {
    const title = session.noteTitle.trim() || context.title || 'AI 脑暴沉淀';
    const markdown =
      session.draftMarkdown.trim() ||
      compileExcerptsToMarkdown(session.excerpts, {
        title,
        includeSourceHeader: true,
      });

    if (!markdown.trim()) return;

    const urls = Array.from(
      new Set([
        ...session.excerpts.map((e) => e.conversationUrl).filter(Boolean),
        ...(context.url ? [context.url] : []),
      ])
    );

    pushMarkdownToNotion({
      title,
      markdown,
      excerpts: session.excerpts,
      platform: computePlatformSummary(session.excerpts),
      sourceUrls: urls,
    });
  };

  const isSupportedPage = context.platform === 'chatgpt' || context.platform === 'gemini';
  const hasContent = session.excerpts.length > 0 || session.draftMarkdown.trim().length > 0;
  const hasAiConfigured =
    settings.ai.provider === 'custom'
      ? Boolean(settings.ai.baseUrl.trim())
      : Boolean(settings.ai.apiKey.trim());

  return (
    <div className="sp-shell">
      <header className="sp-header">
        <div className="sp-header-top">
          <div className="sp-brand">
            <span className="sp-logo">AN</span>
            <span className="sp-brand-title">AI to Notion</span>
            <span
              className={`sp-platform-tag ${
                context.platform === 'chatgpt'
                  ? 'is-chatgpt'
                  : context.platform === 'gemini'
                    ? 'is-gemini'
                    : ''
              }`}
            >
              {context.platform === 'chatgpt'
                ? 'ChatGPT'
                : context.platform === 'gemini'
                  ? 'Gemini'
                  : '等待对话页'}
            </span>
          </div>

          <div className="sp-header-controls">
            <button
              type="button"
              className={`sp-toggle-pill ${selectionActive ? 'is-active' : ''}`}
              onClick={toggleSelectionMode}
              title={selectionActive ? '点击暂停左侧勾选框' : '点击开启左侧勾选框'}
            >
              <span className="sp-dot" />
              <span>{selectionActive ? '划选中' : '已暂停'}</span>
            </button>
          </div>
        </div>

        <div className="sp-title-row">
          <input
            type="text"
            className="sp-title-input"
            value={session.noteTitle}
            onChange={(e) => updateSession((prev) => ({ ...prev, noteTitle: e.target.value }))}
            placeholder={context.title || '输入本次沉淀的笔记标题…'}
          />
          <button
            type="button"
            className={`sp-mode-btn ${session.collectionMode === 'cross-chat' ? 'is-cross' : ''}`}
            onClick={() => {
              const nextMode =
                session.collectionMode === 'single' ? 'cross-chat' : 'single';
              updateSession((prev) => ({ ...prev, collectionMode: nextMode }));
              notify(
                nextMode === 'cross-chat'
                  ? '已开启「跨对话收集」：切换多个 ChatGPT / Gemini 对话时保留已有摘录'
                  : '已切换回「单对话模式」'
              );
            }}
            title="切换单对话 / 跨对话非线性收集模式"
          >
            <Layers size={13} />
            <span>{session.collectionMode === 'cross-chat' ? '跨对话' : '单对话'}</span>
          </button>
        </div>

        <nav className="sp-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'excerpts'}
            className={`sp-tab ${activeTab === 'excerpts' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('excerpts')}
          >
            <span>摘录</span>
            {session.excerpts.length > 0 && (
              <span className="sp-tab-count">{session.excerpts.length}</span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'draft'}
            className={`sp-tab ${activeTab === 'draft' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('draft')}
          >
            <span>整理稿</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'archive'}
            className={`sp-tab ${activeTab === 'archive' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('archive')}
          >
            <span>笔记库</span>
            {archive.length > 0 && <span className="sp-tab-count">{archive.length}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'settings'}
            className={`sp-tab ${activeTab === 'settings' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <span>设置</span>
          </button>
        </nav>
      </header>

      <main className="sp-main" ref={mainRef}>
        {activeTab === 'excerpts' && (
          <ExcerptsTab
            excerpts={session.excerpts}
            isSupportedPage={isSupportedPage}
            isCrossChat={session.collectionMode === 'cross-chat'}
            onEditExcerpt={handleEditExcerpt}
            onUpdateAnnotation={handleUpdateAnnotation}
            onMoveExcerpt={handleMoveExcerpt}
            onRemoveExcerpt={handleRemoveExcerpt}
            onJumpToBlock={handleJumpToBlock}
            onSelectAllAi={() => bridge.sendToContent({ type: 'ATN_SELECT_ALL_AI' })}
            onSelectKeypoints={() =>
              bridge.sendToContent({ type: 'ATN_SELECT_HEADINGS_AND_KEYPOINTS' })
            }
            onClearAll={handleClearAll}
          />
        )}

        {activeTab === 'draft' && (
          <DraftTab
            excerptCount={session.excerpts.length}
            draftMarkdown={session.draftMarkdown}
            preset={session.preset}
            customPrompt={settings.ai.customPrompt}
            hasAiConfigured={hasAiConfigured}
            isOrganizing={isOrganizing}
            organizeError={organizeError}
            onChangePreset={(preset: OrganizePreset) =>
              updateSession((prev) => ({ ...prev, preset }))
            }
            onChangeCustomPrompt={(customPrompt) =>
              handleSaveSettings({
                ...settings,
                ai: { ...settings.ai, customPrompt },
              })
            }
            onChangeDraft={(draftMarkdown) =>
              updateSession((prev) => ({ ...prev, draftMarkdown }))
            }
            onRunAiOrganize={handleRunAiOrganize}
            onRunLocalOrganize={handleRunLocalOrganize}
            onCopyForExternalAgent={handleCopyForExternalAgent}
            onGoToSettings={() => setActiveTab('settings')}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveTab
            notes={archive}
            onLoadNote={(note) => {
              updateSession((prev) => ({
                ...prev,
                noteTitle: note.title,
                excerpts: note.excerpts,
                draftMarkdown: note.draftMarkdown,
              }));
              setActiveTab(note.draftMarkdown.trim() ? 'draft' : 'excerpts');
              notify(`已载入笔记「${note.title}」`);
            }}
            onCopyNote={async (note) => {
              const md =
                note.draftMarkdown ||
                compileExcerptsToMarkdown(note.excerpts, {
                  title: note.title,
                  includeSourceHeader: true,
                });
              const ok = await copyRichAndMarkdown(md);
              notify(ok ? '已复制笔记内容' : '复制失败', { isError: !ok });
            }}
            onDownloadNote={(note) => {
              const md =
                note.draftMarkdown ||
                compileExcerptsToMarkdown(note.excerpts, {
                  title: note.title,
                  includeSourceHeader: true,
                });
              downloadMarkdownFile(note.title, md);
            }}
            onPushNoteToNotion={(note) => {
              const md =
                note.draftMarkdown ||
                compileExcerptsToMarkdown(note.excerpts, {
                  title: note.title,
                  includeSourceHeader: true,
                });
              pushMarkdownToNotion({
                title: note.title,
                markdown: md,
                excerpts: note.excerpts,
                platform: note.platform,
                sourceUrls: note.conversationUrls,
                archiveId: note.id,
              });
            }}
            onDeleteNote={(id) => {
              const next = archive.filter((n) => n.id !== id);
              setArchive(next);
              saveArchive(next);
              notify('已删除该条本地笔记');
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            settings={settings}
            bridge={bridge}
            onSaveSettings={handleSaveSettings}
            onNotify={(text, isError) => notify(text, { isError })}
          />
        )}
      </main>

      {(activeTab === 'excerpts' || activeTab === 'draft') && (
        <footer className="sp-footer">
          <div className="sp-footer-row">
            {activeTab === 'excerpts' && (
              <button
                type="button"
                className="btn btn-accent btn-grow"
                disabled={session.excerpts.length === 0 || isOrganizing}
                onClick={hasAiConfigured ? handleRunAiOrganize : handleRunLocalOrganize}
                title={
                  hasAiConfigured
                    ? '用 AI 一键梳理所有摘录与批注'
                    : '使用离线本地智能整理（配置 API Key 后可启用大模型整理）'
                }
              >
                {isOrganizing ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>{hasAiConfigured ? 'AI 整理' : '一键整理'}</span>
              </button>
            )}

            <button
              type="button"
              className={`btn btn-notion ${activeTab === 'draft' ? 'btn-grow' : ''}`}
              disabled={!hasContent || isPushingNotion}
              onClick={handlePushCurrentToNotion}
              title={
                settings.notion.targetTitle
                  ? `直接保存到 Notion：${settings.notion.targetTitle}`
                  : '点击保存到 Notion（首次需在设置中连接）'
              }
            >
              {isPushingNotion ? (
                <Loader2 size={14} className="spin" />
              ) : (
                <Send size={14} />
              )}
              <span>{isPushingNotion ? '推送中…' : '存 Notion'}</span>
            </button>

            <button
              type="button"
              className="btn"
              disabled={!hasContent}
              onClick={handleCopyCurrent}
              title="一键复制（兼容 Notion、飞书文档、Obsidian、Apple Notes）"
            >
              <Copy size={14} />
              <span>复制</span>
            </button>

            <button
              type="button"
              className="btn"
              style={{ padding: '0 9px' }}
              disabled={!hasContent}
              onClick={() => handleSaveToLocalArchive()}
              title="存入本地离线笔记库"
            >
              <Archive size={14} />
            </button>

            <button
              type="button"
              className="btn"
              style={{ padding: '0 9px' }}
              disabled={!hasContent}
              onClick={handleDownloadCurrent}
              title="下载 .md 文件"
            >
              <Download size={14} />
            </button>
          </div>
        </footer>
      )}

      {toast && (
        <div className={`sp-toast ${toast.isError ? 'is-error' : ''}`} role="status">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {!toast.isError && <BookmarkCheck size={14} style={{ flexShrink: 0 }} />}
            <span>{toast.text}</span>
          </span>
          {toast.linkUrl && (
            <a href={toast.linkUrl} target="_blank" rel="noopener noreferrer">
              {toast.linkLabel || '打开'} <ExternalLink size={11} style={{ verticalAlign: 'middle' }} />
            </a>
          )}
        </div>
      )}
    </div>
  );
};
