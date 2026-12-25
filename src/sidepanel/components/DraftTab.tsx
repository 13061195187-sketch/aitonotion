import React, { useState } from 'react';
import {
  Bot,
  Copy,
  Edit3,
  Eye,
  Loader2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { markdownToHtml } from '../../shared/markdownRenderer';
import { ORGANIZE_PRESETS } from '../../shared/localOrganizer';
import type { OrganizePreset } from '../../shared/types';

interface DraftTabProps {
  excerptCount: number;
  draftMarkdown: string;
  preset: OrganizePreset;
  customPrompt: string;
  hasAiConfigured: boolean;
  isOrganizing: boolean;
  organizeError: string | null;
  onChangePreset: (preset: OrganizePreset) => void;
  onChangeCustomPrompt: (prompt: string) => void;
  onChangeDraft: (markdown: string) => void;
  onRunAiOrganize: () => void;
  onRunLocalOrganize: () => void;
  onCopyForExternalAgent: () => void;
  onGoToSettings: () => void;
}

const PRESET_ORDER: OrganizePreset[] = ['structured', 'concise', 'synthesis', 'custom'];

export const DraftTab: React.FC<DraftTabProps> = ({
  excerptCount,
  draftMarkdown,
  preset,
  customPrompt,
  hasAiConfigured,
  isOrganizing,
  organizeError,
  onChangePreset,
  onChangeCustomPrompt,
  onChangeDraft,
  onRunAiOrganize,
  onRunLocalOrganize,
  onCopyForExternalAgent,
  onGoToSettings,
}) => {
  const [viewMode, setViewMode] = useState<'preview' | 'edit'>('preview');

  return (
    <>
      <div className="draft-presets">
        {PRESET_ORDER.map((key) => {
          const info = ORGANIZE_PRESETS[key];
          return (
            <button
              key={key}
              type="button"
              className={`preset-card ${preset === key ? 'is-active' : ''}`}
              onClick={() => onChangePreset(key)}
            >
              <span className="preset-title">{info.label}</span>
              <span className="preset-desc">{info.shortDesc}</span>
            </button>
          );
        })}
      </div>

      {preset === 'custom' && (
        <textarea
          className="ex-textarea"
          value={customPrompt}
          onChange={(e) => onChangeCustomPrompt(e.target.value)}
          placeholder="输入你的自定义整理提示词（例如：整理成产品 PRD 需求背景与结论格式...）"
        />
      )}

      <div className="draft-action-row">
        <button
          type="button"
          className="btn btn-accent"
          style={{ flex: 1 }}
          disabled={excerptCount === 0 || isOrganizing}
          onClick={onRunAiOrganize}
          title={hasAiConfigured ? '使用已配置的 AI 模型整理摘录' : '需先配置 AI API Key'}
        >
          {isOrganizing ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
          <span>{isOrganizing ? 'AI 正在梳理逻辑…' : 'AI 一键整理'}</span>
        </button>

        <button
          type="button"
          className="btn"
          disabled={excerptCount === 0 || isOrganizing}
          onClick={onRunLocalOrganize}
          title="无需 API Key，离线秒级去废话并结构化排版"
        >
          <Wand2 size={14} />
          <span>本地整理</span>
        </button>

        <button
          type="button"
          className="btn"
          disabled={excerptCount === 0}
          onClick={onCopyForExternalAgent}
          title="复制「整理提示词 + 所有摘录与批注」，可粘贴给本地 Agent / Codex / Claude 整理"
        >
          <Bot size={14} />
          <span>复制给 Agent</span>
        </button>
      </div>

      {!hasAiConfigured && (
        <div className="sp-status is-info">
          尚未配置 AI API Key：你可以直接使用免费的<strong>「本地整理」</strong>或<strong>「复制给 Agent」</strong>，也可以前往{' '}
          <button
            type="button"
            onClick={onGoToSettings}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'inherit',
              fontWeight: 700,
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
          >
            设置
          </button>{' '}
          填入 Gemini / OpenAI / DeepSeek Key 开启一键深度整理。
        </div>
      )}

      {organizeError && <div className="sp-status is-error">{organizeError}</div>}

      <div className="sp-subbar">
        <div className="sp-subbar-group">
          <button
            type="button"
            className={`sp-chip-btn ${viewMode === 'preview' ? 'is-active' : ''}`}
            onClick={() => setViewMode('preview')}
          >
            <Eye size={12} />
            <span>排版预览</span>
          </button>
          <button
            type="button"
            className={`sp-chip-btn ${viewMode === 'edit' ? 'is-active' : ''}`}
            onClick={() => setViewMode('edit')}
          >
            <Edit3 size={12} />
            <span>编辑 Markdown</span>
          </button>
        </div>

        {draftMarkdown.trim() && (
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            {draftMarkdown.length} 字
          </span>
        )}
      </div>

      {!draftMarkdown.trim() ? (
        <div className="sp-empty">
          <div className="sp-empty-icon">
            <Sparkles size={20} />
          </div>
          <h3 className="sp-empty-title">把零碎摘录整理成高可读性文档</h3>
          <p className="sp-empty-desc">
            {excerptCount > 0
              ? `你已收集 ${excerptCount} 条摘录。点击上方「AI 一键整理」或「本地整理」，自动串联段落逻辑、保留你的批注，再一键沉淀到 Notion。`
              : '先在「摘录」页勾选对话中的精华片段，再回到这里一键生成结构化整理稿。'}
          </p>
          {excerptCount > 0 && (
            <div className="sp-empty-actions">
              <button
                type="button"
                className="btn btn-sm btn-accent"
                onClick={hasAiConfigured ? onRunAiOrganize : onRunLocalOrganize}
              >
                <Sparkles size={13} />
                <span>{hasAiConfigured ? '立即 AI 整理' : '立即本地智能整理'}</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={onCopyForExternalAgent}>
                <Copy size={13} />
                <span>复制给外部 Agent</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="draft-surface">
          {viewMode === 'preview' ? (
            <div
              className="md-prose"
              dangerouslySetInnerHTML={{ __html: markdownToHtml(draftMarkdown) }}
            />
          ) : (
            <textarea
              className="draft-editor"
              value={draftMarkdown}
              onChange={(e) => onChangeDraft(e.target.value)}
              placeholder="在此微调你的整理稿 Markdown..."
            />
          )}
        </div>
      )}
    </>
  );
};
