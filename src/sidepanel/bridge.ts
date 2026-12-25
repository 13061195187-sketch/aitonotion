import type {
  AiOrganizePayload,
  AiOrganizeResult,
  AiSettings,
  ContentToSidepanelMessage,
  ConversationContext,
  NotionPushPayload,
  NotionPushResult,
  NotionTarget,
  SidepanelToContentMessage,
} from '../shared/types';

export interface SidePanelBridge {
  connect: (onMessage: (msg: ContentToSidepanelMessage) => void) => () => void;
  sendToContent: (msg: SidepanelToContentMessage) => Promise<Record<string, unknown> | null>;
  testNotion: (
    token: string
  ) => Promise<{ ok: boolean; botName?: string; workspaceName?: string; error?: string }>;
  searchNotion: (
    token?: string,
    query?: string
  ) => Promise<{ ok: boolean; targets?: NotionTarget[]; error?: string }>;
  pushNotion: (payload: NotionPushPayload) => Promise<NotionPushResult>;
  organizeAi: (payload: AiOrganizePayload) => Promise<AiOrganizeResult>;
  testAi: (ai: AiSettings) => Promise<{ ok: boolean; reply?: string; error?: string }>;
  requestHostPermission?: (originPattern: string) => Promise<boolean>;
}

export function createChromeBridge(): SidePanelBridge {
  const isChromeExt = typeof chrome !== 'undefined' && Boolean(chrome.runtime?.sendMessage);

  return {
    connect(onMessage) {
      if (!isChromeExt) return () => {};

      const port = chrome.runtime.connect({ name: 'atn-sidepanel' });

      const listener = (msg: ContentToSidepanelMessage) => {
        if (!msg || typeof msg !== 'object' || !('type' in msg)) return;
        if (
          msg.type === 'ATN_CONTEXT_UPDATE' ||
          msg.type === 'ATN_BLOCK_TOGGLED' ||
          msg.type === 'ATN_BATCH_TOGGLED'
        ) {
          onMessage(msg);
        }
      };

      chrome.runtime.onMessage.addListener(listener);
      return () => {
        chrome.runtime.onMessage.removeListener(listener);
        try {
          port.disconnect();
        } catch {
          // ignore
        }
      };
    },

    async sendToContent(message) {
      if (!isChromeExt) return null;
      try {
        return (await chrome.runtime.sendMessage({
          type: 'ATN_FORWARD_TO_ACTIVE_TAB',
          message,
        })) as Record<string, unknown> | null;
      } catch {
        return null;
      }
    },

    async testNotion(token) {
      if (!isChromeExt) {
        return { ok: false, error: '当前处于演示预览环境，请在 Chrome 插件中连接真实 Notion API。' };
      }
      return chrome.runtime.sendMessage({ type: 'ATN_NOTION_TEST', token });
    },

    async searchNotion(token, query) {
      if (!isChromeExt) {
        return { ok: false, error: '当前处于演示预览环境。' };
      }
      return chrome.runtime.sendMessage({ type: 'ATN_NOTION_SEARCH', token, query });
    },

    async pushNotion(payload) {
      if (!isChromeExt) {
        return { ok: false, error: '当前处于演示预览环境。' };
      }
      return chrome.runtime.sendMessage({ type: 'ATN_NOTION_PUSH', payload });
    },

    async organizeAi(payload) {
      if (!isChromeExt) {
        return { ok: false, error: '当前处于演示预览环境。' };
      }
      return chrome.runtime.sendMessage({ type: 'ATN_AI_ORGANIZE', payload });
    },

    async testAi(ai) {
      if (!isChromeExt) {
        return { ok: false, error: '当前处于演示预览环境。' };
      }
      return chrome.runtime.sendMessage({ type: 'ATN_AI_TEST', ai });
    },

    async requestHostPermission(originPattern) {
      if (!isChromeExt || !chrome.permissions?.request) return true;
      try {
        return await chrome.permissions.request({ origins: [originPattern] });
      } catch {
        return false;
      }
    },
  };
}

export const EMPTY_CONTEXT: ConversationContext = {
  platform: 'unknown',
  conversationId: '',
  title: '',
  url: '',
};
