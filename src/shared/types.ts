export type Platform = 'chatgpt' | 'gemini' | 'unknown';

export type MessageRole = 'user' | 'assistant';

export type BlockKind =
  | 'heading'
  | 'paragraph'
  | 'list-item'
  | 'code'
  | 'blockquote'
  | 'table';

export interface ExcerptItem {
  id: string;
  blockId: string;
  conversationId: string;
  conversationTitle: string;
  conversationUrl: string;
  platform: Platform;
  role: MessageRole;
  kind: BlockKind;
  headingLevel?: number;
  markdown: string;
  editedMarkdown?: string;
  annotation: string;
  order: number;
  createdAt: number;
}

export interface ConversationContext {
  platform: Platform;
  conversationId: string;
  title: string;
  url: string;
  tabId?: number;
}

export type OrganizePreset = 'structured' | 'concise' | 'synthesis' | 'custom';

export type AiProvider = 'gemini' | 'openai' | 'deepseek' | 'custom';

export interface NotionTarget {
  id: string;
  type: 'page' | 'database';
  title: string;
  icon?: string;
  url?: string;
  lastEditedTime?: string;
}

export interface NotionSettings {
  token: string;
  targetId: string;
  targetType: 'page' | 'database';
  targetTitle: string;
  includeSourceToggle: boolean;
  defaultTags: string;
}

export interface AiSettings {
  provider: AiProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
  customPrompt: string;
}

export interface UiSettings {
  showFloatingButton: boolean;
  theme: 'system' | 'light' | 'dark';
}

export interface ExtensionSettings {
  notion: NotionSettings;
  ai: AiSettings;
  ui: UiSettings;
}

export interface ArchivedNote {
  id: string;
  title: string;
  platform: Platform | 'mixed';
  conversationUrls: string[];
  excerpts: ExcerptItem[];
  draftMarkdown: string;
  activeSource: 'draft' | 'excerpts';
  notionPageUrl?: string;
  notionSyncedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceSessionState {
  collectionMode: 'single' | 'cross-chat';
  noteTitle: string;
  excerpts: ExcerptItem[];
  draftMarkdown: string;
  preset: OrganizePreset;
  lastNotionUrl?: string;
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  notion: {
    token: '',
    targetId: '',
    targetType: 'page',
    targetTitle: '',
    includeSourceToggle: true,
    defaultTags: 'AI脑暴,灵感摘录',
  },
  ai: {
    provider: 'gemini',
    apiKey: '',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    customPrompt: '',
  },
  ui: {
    showFloatingButton: true,
    theme: 'system',
  },
};

export const AI_PROVIDER_PRESETS: Record<
  AiProvider,
  { label: string; baseUrl: string; defaultModel: string; models: string[]; keyPlaceholder: string }
> = {
  gemini: {
    label: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    keyPlaceholder: 'AIzaSy...',
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    models: ['gpt-4o-mini', 'gpt-4o', 'o4-mini'],
    keyPlaceholder: 'sk-...',
  },
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    keyPlaceholder: 'sk-...',
  },
  custom: {
    label: '自定义 (OpenAI 兼容 / Ollama)',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    models: [],
    keyPlaceholder: 'sk-... 或留空（本地 Ollama）',
  },
};

export interface NotionPushPayload {
  title: string;
  markdown: string;
  excerpts: ExcerptItem[];
  platform: Platform | 'mixed';
  sourceUrls: string[];
  tags: string[];
  includeSourceToggle: boolean;
  targetId?: string;
  targetType?: 'page' | 'database';
}

export interface NotionPushResult {
  ok: boolean;
  pageId?: string;
  url?: string;
  error?: string;
}

export interface AiOrganizePayload {
  excerpts: ExcerptItem[];
  noteTitle: string;
  preset: OrganizePreset;
  customPrompt?: string;
}

export interface AiOrganizeResult {
  ok: boolean;
  markdown?: string;
  error?: string;
}

export type ContentToSidepanelMessage =
  | {
      type: 'ATN_CONTEXT_UPDATE';
      context: ConversationContext;
      selectedBlockIds: string[];
    }
  | {
      type: 'ATN_BLOCK_TOGGLED';
      selected: boolean;
      excerpt: ExcerptItem;
    }
  | {
      type: 'ATN_BATCH_TOGGLED';
      selected: boolean;
      excerpts: ExcerptItem[];
    };

export type SidepanelToContentMessage =
  | { type: 'ATN_SET_ACTIVE'; active: boolean; selectedBlockIds?: string[] }
  | { type: 'ATN_SYNC_SELECTED'; selectedBlockIds: string[] }
  | { type: 'ATN_SCROLL_TO_BLOCK'; blockId: string }
  | { type: 'ATN_SELECT_ALL_AI' }
  | { type: 'ATN_SELECT_HEADINGS_AND_KEYPOINTS' }
  | { type: 'ATN_CLEAR_SELECTIONS' }
  | { type: 'ATN_REQUEST_CONTEXT' };

export type BackgroundRequestMessage =
  | { type: 'ATN_OPEN_SIDEPANEL' }
  | { type: 'ATN_NOTION_SEARCH'; token?: string; query?: string }
  | { type: 'ATN_NOTION_TEST'; token: string }
  | { type: 'ATN_NOTION_PUSH'; payload: NotionPushPayload }
  | { type: 'ATN_AI_ORGANIZE'; payload: AiOrganizePayload }
  | { type: 'ATN_AI_TEST'; ai: AiSettings }
  | { type: 'ATN_FORWARD_TO_ACTIVE_TAB'; message: SidepanelToContentMessage };
