import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { compileExcerptsToMarkdown } from '../../shared/localOrganizer';
import type { ArchivedNote } from '../../shared/types';

interface ArchiveTabProps {
  notes: ArchivedNote[];
  onLoadNote: (note: ArchivedNote) => void;
  onCopyNote: (note: ArchivedNote) => void;
  onDownloadNote: (note: ArchivedNote) => void;
  onPushNoteToNotion: (note: ArchivedNote) => void;
  onDeleteNote: (id: string) => void;
}

export const ArchiveTab: React.FC<ArchiveTabProps> = ({
  notes,
  onLoadNote,
  onCopyNote,
  onDownloadNote,
  onPushNoteToNotion,
  onDeleteNote,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => {
      const content = n.draftMarkdown || compileExcerptsToMarkdown(n.excerpts);
      return n.title.toLowerCase().includes(q) || content.toLowerCase().includes(q);
    });
  }, [notes, query]);

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const platformName = (p: ArchivedNote['platform']) => {
    if (p === 'chatgpt') return 'ChatGPT';
    if (p === 'gemini') return 'Gemini';
    if (p === 'mixed') return '跨对话';
    return 'AI 笔记';
  };

  return (
    <>
      <div className="set-row">
        <div style={{ position: 'relative', flex: 1 }}>
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            type="text"
            className="set-input"
            style={{ paddingLeft: 30 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索本地离线笔记标题或正文…"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="sp-empty">
          <div className="sp-empty-icon">
            <BookMarked size={20} />
          </div>
          <h3 className="sp-empty-title">
            {notes.length === 0 ? '本地离线笔记库还是空的' : '未找到匹配的笔记'}
          </h3>
          <p className="sp-empty-desc">
            {notes.length === 0
              ? '筛选或整理完灵感后，点击底部「存本地」即可离线保存，随时回看、导出 .md 或补发到 Notion。'
              : '换个关键词试试看。'}
          </p>
        </div>
      ) : (
        filtered.map((note) => {
          const previewText = (
            note.draftMarkdown || compileExcerptsToMarkdown(note.excerpts)
          )
            .replace(/^#+\s*/gm, '')
            .replace(/[*_`>#-]/g, '')
            .trim();

          return (
            <article key={note.id} className="archive-card">
              <div className="archive-card-head">
                <h4 className="archive-title">{note.title || '未命名脑暴笔记'}</h4>
                <button
                  type="button"
                  className="sp-icon-btn is-danger"
                  title="删除本地笔记"
                  onClick={() => onDeleteNote(note.id)}
                >
                  <Trash2 size={13} />
                </button>
              </div>

              <div className="archive-meta">
                <span>{platformName(note.platform)}</span>
                <span>·</span>
                <span>{note.excerpts.length} 条摘录</span>
                <span>·</span>
                <span>{formatTime(note.updatedAt)}</span>
                {note.notionPageUrl && (
                  <a
                    href={note.notionPageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: 'var(--success)',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      textDecoration: 'none',
                    }}
                  >
                    <span>已同步 Notion</span>
                    <ExternalLink size={11} />
                  </a>
                )}
              </div>

              {previewText && <div className="archive-snippet">{previewText}</div>}

              <div className="archive-actions">
                <button
                  type="button"
                  className="sp-chip-btn"
                  onClick={() => onLoadNote(note)}
                >
                  <FolderOpen size={12} />
                  <span>载入编辑</span>
                </button>
                <button
                  type="button"
                  className="sp-chip-btn"
                  onClick={() => onCopyNote(note)}
                >
                  <Copy size={12} />
                  <span>复制</span>
                </button>
                <button
                  type="button"
                  className="sp-chip-btn"
                  onClick={() => onDownloadNote(note)}
                >
                  <Download size={12} />
                  <span>.md</span>
                </button>
                <button
                  type="button"
                  className="sp-chip-btn"
                  onClick={() => onPushNoteToNotion(note)}
                >
                  <Send size={12} />
                  <span>发到 Notion</span>
                </button>
              </div>
            </article>
          );
        })
      )}
    </>
  );
};
