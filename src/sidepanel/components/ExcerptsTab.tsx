import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Crosshair,
  Edit3,
  Highlighter,
  ListChecks,
  MessageSquarePlus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { markdownToHtml } from '../../shared/markdownRenderer';
import { getExcerptEffectiveMarkdown } from '../../shared/localOrganizer';
import type { ExcerptItem } from '../../shared/types';

interface ExcerptsTabProps {
  excerpts: ExcerptItem[];
  isSupportedPage: boolean;
  isCrossChat: boolean;
  onEditExcerpt: (id: string, nextMarkdown: string | undefined) => void;
  onUpdateAnnotation: (id: string, annotation: string) => void;
  onMoveExcerpt: (id: string, direction: -1 | 1) => void;
  onRemoveExcerpt: (id: string) => void;
  onJumpToBlock: (item: ExcerptItem) => void;
  onSelectAllAi: () => void;
  onSelectKeypoints: () => void;
  onClearAll: () => void;
}

export const ExcerptsTab: React.FC<ExcerptsTabProps> = ({
  excerpts,
  isSupportedPage,
  isCrossChat,
  onEditExcerpt,
  onUpdateAnnotation,
  onMoveExcerpt,
  onRemoveExcerpt,
  onJumpToBlock,
  onSelectAllAi,
  onSelectKeypoints,
  onClearAll,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBuffer, setEditBuffer] = useState('');
  const [openAnnotationIds, setOpenAnnotationIds] = useState<Set<string>>(new Set());

  const startEditing = (item: ExcerptItem) => {
    setEditingId(item.id);
    setEditBuffer(getExcerptEffectiveMarkdown(item));
  };

  const saveEdit = (id: string) => {
    onEditExcerpt(id, editBuffer);
    setEditingId(null);
  };

  const toggleAnnotationBox = (id: string) => {
    setOpenAnnotationIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <>
      <div className="sp-subbar">
        <div className="sp-subbar-group">
          <button
            type="button"
            className="sp-chip-btn"
            onClick={onSelectKeypoints}
            disabled={!isSupportedPage}
            title="自动勾选 AI 回复中的标题、要点列表和加粗段落"
          >
            <ListChecks size={13} />
            <span>仅选要点</span>
          </button>
          <button
            type="button"
            className="sp-chip-btn"
            onClick={onSelectAllAi}
            disabled={!isSupportedPage}
            title="一键勾选当前对话中所有 AI 输出段落"
          >
            <CheckSquare size={13} />
            <span>全选 AI</span>
          </button>
        </div>
        {excerpts.length > 0 && (
          <button
            type="button"
            className="sp-chip-btn is-danger"
            onClick={onClearAll}
            title="清空所有已勾选的摘录"
          >
            <Trash2 size={12} />
            <span>清空 ({excerpts.length})</span>
          </button>
        )}
      </div>

      {excerpts.length === 0 ? (
        <div className="sp-empty">
          <div className="sp-empty-icon">
            <Highlighter size={20} />
          </div>
          <h3 className="sp-empty-title">边读边勾选，无摩擦沉淀灵感</h3>
          <p className="sp-empty-desc">
            {isSupportedPage
              ? '左侧对话的每一段文字、列表项、标题旁都已出现轻量勾选框。点击勾选你想保留的内容，或直接在下方快速批量提取。'
              : '请打开 ChatGPT（chatgpt.com）或 Gemini（gemini.google.com）对话页，侧边栏会自动为每一段内容激活勾选框。'}
          </p>
          {isSupportedPage && (
            <div className="sp-empty-actions">
              <button type="button" className="btn btn-sm btn-accent" onClick={onSelectKeypoints}>
                <Sparkles size={13} />
                <span>一键提取标题与要点</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={onSelectAllAi}>
                <span>全选 AI 回复</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        excerpts.map((item, idx) => {
          const effectiveMd = getExcerptEffectiveMarkdown(item);
          const isEditing = editingId === item.id;
          const showAnnotation = openAnnotationIds.has(item.id) || item.annotation.trim().length > 0;
          const isModified = item.editedMarkdown !== undefined && item.editedMarkdown !== item.markdown;

          return (
            <article
              key={item.id}
              className={`ex-card ${item.role === 'user' ? 'is-user' : ''}`}
            >
              <div className="ex-card-head">
                <div className="ex-meta">
                  <span className={`ex-role-badge ${item.role === 'user' ? 'is-user' : ''}`}>
                    {item.role === 'user' ? '我的提问' : 'AI 摘录'}
                  </span>
                  {isCrossChat && (
                    <span className="ex-source-hint" title={item.conversationTitle}>
                      {item.platform === 'chatgpt' ? 'ChatGPT' : item.platform === 'gemini' ? 'Gemini' : 'AI'} ·{' '}
                      {item.conversationTitle || '对话'}
                    </span>
                  )}
                  {isModified && <span className="ex-source-hint">已编辑</span>}
                </div>

                <div className="ex-actions">
                  <button
                    type="button"
                    className={`sp-icon-btn ${showAnnotation ? 'is-active' : ''}`}
                    title="添加/展开我的批注"
                    onClick={() => toggleAnnotationBox(item.id)}
                  >
                    <MessageSquarePlus size={13} />
                  </button>
                  <button
                    type="button"
                    className={`sp-icon-btn ${isEditing ? 'is-active' : ''}`}
                    title="直接编辑这段摘录"
                    onClick={() => (isEditing ? setEditingId(null) : startEditing(item))}
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    type="button"
                    className="sp-icon-btn"
                    title="跳转并高亮查看左侧原文"
                    onClick={() => onJumpToBlock(item)}
                  >
                    <Crosshair size={13} />
                  </button>
                  <button
                    type="button"
                    className="sp-icon-btn"
                    title="上移"
                    disabled={idx === 0}
                    onClick={() => onMoveExcerpt(item.id, -1)}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="sp-icon-btn"
                    title="下移"
                    disabled={idx === excerpts.length - 1}
                    onClick={() => onMoveExcerpt(item.id, 1)}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className="sp-icon-btn is-danger"
                    title="移除此摘录（同步取消左侧勾选）"
                    onClick={() => onRemoveExcerpt(item.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {isEditing ? (
                <div>
                  <textarea
                    className="ex-textarea"
                    value={editBuffer}
                    onChange={(e) => setEditBuffer(e.target.value)}
                    placeholder="编辑摘录内容（支持 Markdown）"
                    autoFocus
                  />
                  <div className="ex-edit-footer">
                    {isModified && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          onEditExcerpt(item.id, undefined);
                          setEditingId(null);
                        }}
                      >
                        <RotateCcw size={12} />
                        <span>还原原文</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setEditingId(null)}
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-accent"
                      onClick={() => saveEdit(item.id)}
                    >
                      <Check size={12} />
                      <span>保存</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="md-prose"
                  dangerouslySetInnerHTML={{ __html: markdownToHtml(effectiveMd) }}
                />
              )}

              {showAnnotation && (
                <div className="ex-annotation-box">
                  <div className="ex-annotation-label">
                    <span>💡 我的思考与批注</span>
                  </div>
                  <textarea
                    className="ex-annotation-input"
                    value={item.annotation}
                    onChange={(e) => onUpdateAnnotation(item.id, e.target.value)}
                    placeholder="记录你基于这段话产生的想法、质疑或行动计划，整理与导入 Notion 时会自动保留..."
                  />
                </div>
              )}
            </article>
          );
        })
      )}
    </>
  );
};
