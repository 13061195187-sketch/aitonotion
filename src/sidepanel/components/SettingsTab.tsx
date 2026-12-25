import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileText,
  HelpCircle,
  Loader2,
  RefreshCw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import {
  AI_PROVIDER_PRESETS,
  type AiProvider,
  type ExtensionSettings,
  type NotionTarget,
} from '../../shared/types';
import type { SidePanelBridge } from '../bridge';

interface SettingsTabProps {
  settings: ExtensionSettings;
  bridge: SidePanelBridge;
  onSaveSettings: (next: ExtensionSettings) => void;
  onNotify: (text: string, isError?: boolean) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  bridge,
  onSaveSettings,
  onNotify,
}) => {
  const [showNotionGuide, setShowNotionGuide] = useState(!settings.notion.token);
  const [notionLoading, setNotionLoading] = useState(false);
  const [notionStatus, setNotionStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [targets, setTargets] = useState<NotionTarget[]>([]);
  const [targetFilter, setTargetFilter] = useState('');

  const [aiTesting, setAiTesting] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const updateNotion = (patch: Partial<ExtensionSettings['notion']>) => {
    onSaveSettings({
      ...settings,
      notion: { ...settings.notion, ...patch },
    });
  };

  const updateAi = (patch: Partial<ExtensionSettings['ai']>) => {
    onSaveSettings({
      ...settings,
      ai: { ...settings.ai, ...patch },
    });
  };

  const updateUi = (patch: Partial<ExtensionSettings['ui']>) => {
    onSaveSettings({
      ...settings,
      ui: { ...settings.ui, ...patch },
    });
  };

  const handleConnectAndLoadTargets = async () => {
    if (!settings.notion.token.trim()) {
      setNotionStatus({ ok: false, text: '请先粘贴你的 Notion Integration Token。' });
      return;
    }
    setNotionLoading(true);
    setNotionStatus(null);
    try {
      const testRes = await bridge.testNotion(settings.notion.token);
      if (!testRes.ok) {
        setNotionStatus({ ok: false, text: testRes.error || '连接 Notion 失败' });
        return;
      }

      const searchRes = await bridge.searchNotion(settings.notion.token, '');
      if (!searchRes.ok) {
        setNotionStatus({ ok: false, text: searchRes.error || '加载页面列表失败' });
        return;
      }

      const list = searchRes.targets || [];
      setTargets(list);
      const wsInfo = testRes.workspaceName ? `（${testRes.workspaceName}）` : '';
      if (list.length === 0) {
        setNotionStatus({
          ok: true,
          text: `已连接 ${testRes.botName}${wsInfo}，但暂未发现授权的页面/数据库。请在 Notion 目标页面右上角「··· → Connections」添加该集成后再点刷新。`,
        });
      } else {
        setNotionStatus({
          ok: true,
          text: `已连接 ${testRes.botName}${wsInfo}，共发现 ${list.length} 个可用目标。`,
        });
      }
    } finally {
      setNotionLoading(false);
    }
  };

  const handleSelectProvider = (provider: AiProvider) => {
    const preset = AI_PROVIDER_PRESETS[provider];
    updateAi({
      provider,
      baseUrl: preset.baseUrl,
      model: preset.defaultModel,
    });
  };

  const handleTestAi = async () => {
    setAiTesting(true);
    setAiStatus(null);
    try {
      // Request optional host permission for custom API domains
      if (settings.ai.provider === 'custom' && settings.ai.baseUrl && bridge.requestHostPermission) {
        try {
          const origin = `${new URL(settings.ai.baseUrl).origin}/*`;
          await bridge.requestHostPermission(origin);
        } catch {
          // ignore malformed URL; API call will show error
        }
      }
      const res = await bridge.testAi(settings.ai);
      if (res.ok) {
        setAiStatus({ ok: true, text: `AI 引擎连接成功！模型响应：${res.reply || 'OK'}` });
      } else {
        setAiStatus({ ok: false, text: res.error || '连接失败' });
      }
    } finally {
      setAiTesting(false);
    }
  };

  const visibleTargets = targets.filter((t) =>
    !targetFilter.trim()
      ? true
      : t.title.toLowerCase().includes(targetFilter.trim().toLowerCase())
  );

  const providerPreset = AI_PROVIDER_PRESETS[settings.ai.provider];

  return (
    <>
      {/* Notion Integration Section */}
      <section className="set-section">
        <div className="set-section-head">
          <h3 className="set-title">
            <Database size={15} />
            <span>Notion 接入配置</span>
          </h3>
          <button
            type="button"
            className="sp-chip-btn"
            onClick={() => setShowNotionGuide((v) => !v)}
          >
            <HelpCircle size={12} />
            <span>{showNotionGuide ? '收起教程' : '配置教程'}</span>
          </button>
        </div>

        {showNotionGuide && (
          <div className="set-guide">
            <strong>3 步接入你的 Notion（约 1 分钟）：</strong>
            <ol>
              <li>
                打开{' '}
                <a
                  href="https://www.notion.so/profile/integrations"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Notion Integrations
                </a>{' '}
                ，点击「New integration」创建一个内部集成，复制它的 <code>Internal Integration Secret</code>（以 <code>ntn_</code> 或 <code>secret_</code> 开头）。
              </li>
              <li>
                在 Notion 中打开你想存放笔记的 <strong>Database（数据库）</strong> 或 <strong>Page（父页面）</strong>，点击右上角 <code>··· → Connections / 连接</code>，勾选刚刚创建的集成。
              </li>
              <li>回到下方粘贴 Token，点击「连接并加载目标」，选择你的数据库或页面即可！</li>
            </ol>
          </div>
        )}

        <div className="set-field">
          <label className="set-label">
            <span>Integration Token</span>
            {settings.notion.targetId && (
              <span style={{ color: 'var(--success)', fontWeight: 600 }}>已选目标</span>
            )}
          </label>
          <input
            type="password"
            className="set-input"
            value={settings.notion.token}
            onChange={(e) => updateNotion({ token: e.target.value })}
            placeholder="ntn_... 或 secret_..."
          />
        </div>

        <div className="set-row">
          <button
            type="button"
            className="btn btn-notion btn-sm"
            style={{ flex: 1 }}
            disabled={notionLoading}
            onClick={handleConnectAndLoadTargets}
          >
            {notionLoading ? (
              <Loader2 size={13} className="spin" />
            ) : (
              <RefreshCw size={13} />
            )}
            <span>{notionLoading ? '连接中…' : '连接并加载 Notion 页面 / 数据库'}</span>
          </button>
        </div>

        {notionStatus && (
          <div className={`sp-status ${notionStatus.ok ? 'is-success' : 'is-error'}`}>
            {notionStatus.text}
          </div>
        )}

        {settings.notion.targetId && (
          <div className="sp-status is-info" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={14} style={{ flexShrink: 0 }} />
            <span>
              当前默认保存到：<strong>{settings.notion.targetTitle || settings.notion.targetId}</strong>（
              {settings.notion.targetType === 'database' ? '数据库' : '子页面'}）
            </span>
          </div>
        )}

        {targets.length > 0 && (
          <div className="set-field">
            <input
              type="text"
              className="set-input"
              value={targetFilter}
              onChange={(e) => setTargetFilter(e.target.value)}
              placeholder="筛选数据库或页面名称…"
            />
            <div className="target-list">
              {visibleTargets.map((t) => {
                const selected = t.id === settings.notion.targetId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`target-item ${selected ? 'is-selected' : ''}`}
                    onClick={() => {
                      updateNotion({
                        targetId: t.id,
                        targetType: t.type,
                        targetTitle: t.title,
                      });
                      onNotify(`已设置默认 Notion 目标：${t.title}`);
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {t.icon ? (
                        <span>{t.icon}</span>
                      ) : t.type === 'database' ? (
                        <Database size={13} />
                      ) : (
                        <FileText size={13} />
                      )}
                      <span>{t.title}</span>
                    </span>
                    <span className="target-kind">
                      {t.type === 'database' ? '数据库' : '页面'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="set-field">
          <label className="set-label">
            <span>默认标签（数据库含 Tags/标签 列时自动填入，逗号分隔）</span>
          </label>
          <input
            type="text"
            className="set-input"
            value={settings.notion.defaultTags}
            onChange={(e) => updateNotion({ defaultTags: e.target.value })}
            placeholder="AI脑暴,灵感摘录"
          />
        </div>

        <label className="set-check-row">
          <span>推送整理稿时，在文末折叠附带「原始摘录与对话溯源」</span>
          <input
            type="checkbox"
            checked={settings.notion.includeSourceToggle}
            onChange={(e) => updateNotion({ includeSourceToggle: e.target.checked })}
          />
        </label>
      </section>

      {/* AI Organizer Engine Section */}
      <section className="set-section">
        <div className="set-section-head">
          <h3 className="set-title">
            <Sparkles size={15} />
            <span>AI 一键整理引擎</span>
          </h3>
        </div>

        <div className="set-field">
          <label className="set-label">模型服务商</label>
          <select
            className="set-select"
            value={settings.ai.provider}
            onChange={(e) => handleSelectProvider(e.target.value as AiProvider)}
          >
            {(Object.keys(AI_PROVIDER_PRESETS) as AiProvider[]).map((key) => (
              <option key={key} value={key}>
                {AI_PROVIDER_PRESETS[key].label}
              </option>
            ))}
          </select>
        </div>

        <div className="set-field">
          <label className="set-label">API Key</label>
          <input
            type="password"
            className="set-input"
            value={settings.ai.apiKey}
            onChange={(e) => updateAi({ apiKey: e.target.value })}
            placeholder={providerPreset.keyPlaceholder}
          />
        </div>

        <div className="set-field">
          <label className="set-label">模型名称</label>
          <input
            type="text"
            className="set-input"
            list="atn-model-suggestions"
            value={settings.ai.model}
            onChange={(e) => updateAi({ model: e.target.value })}
            placeholder={providerPreset.defaultModel}
          />
          {providerPreset.models.length > 0 && (
            <datalist id="atn-model-suggestions">
              {providerPreset.models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          )}
        </div>

        <div className="set-field">
          <label className="set-label">API Base URL</label>
          <input
            type="text"
            className="set-input"
            value={settings.ai.baseUrl}
            onChange={(e) => updateAi({ baseUrl: e.target.value })}
            placeholder={providerPreset.baseUrl}
          />
        </div>

        <button
          type="button"
          className="btn btn-sm"
          disabled={aiTesting}
          onClick={handleTestAi}
        >
          {aiTesting ? <Loader2 size={13} className="spin" /> : <Sparkles size={13} />}
          <span>{aiTesting ? '测试连接中…' : '测试 AI 接口连通性'}</span>
        </button>

        {aiStatus && (
          <div className={`sp-status ${aiStatus.ok ? 'is-success' : 'is-error'}`}>
            {aiStatus.text}
          </div>
        )}
      </section>

      {/* Preferences Section */}
      <section className="set-section">
        <div className="set-section-head">
          <h3 className="set-title">
            <Sliders size={15} />
            <span>界面与交互偏好</span>
          </h3>
        </div>

        <label className="set-check-row">
          <span>在 ChatGPT / Gemini 右下角显示快捷浮球</span>
          <input
            type="checkbox"
            checked={settings.ui.showFloatingButton}
            onChange={(e) => updateUi({ showFloatingButton: e.target.checked })}
          />
        </label>

        <div className="set-field">
          <label className="set-label">主题外观</label>
          <select
            className="set-select"
            value={settings.ui.theme}
            onChange={(e) =>
              updateUi({ theme: e.target.value as ExtensionSettings['ui']['theme'] })
            }
          >
            <option value="system">跟随系统</option>
            <option value="light">暖纸浅色</option>
            <option value="dark">沉静暗色</option>
          </select>
        </div>
      </section>
    </>
  );
};
