import { loadSession, loadSettings } from '../shared/storage';
import type { BackgroundRequestMessage, SidepanelToContentMessage } from '../shared/types';
import { organizeWithAi, testAiConnection } from './aiClient';
import { pushToNotion, searchNotionTargets, testNotionConnection } from './notionClient';

const SUPPORTED_HOSTS = ['chatgpt.com', 'chat.openai.com', 'gemini.google.com'];

function isSupportedUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return SUPPORTED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

let sidepanelPorts = new Set<chrome.runtime.Port>();
let activeSelectionTabId: number | null = null;

// Open Side Panel immediately when clicking the extension icon
chrome.sidePanel
  ?.setPanelBehavior?.({ openPanelOnActionClick: true })
  .catch(() => {});

async function ensureContentScriptInjected(tabId: number): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'ATN_REQUEST_CONTEXT' });
  } catch {
    // Tab was probably already open before extension install/reload — inject dynamically
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js'],
      });
    } catch {
      // Ignore restricted pages
    }
  }
}

async function sendToTabSafe(
  tabId: number,
  message: SidepanelToContentMessage
): Promise<unknown> {
  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch {
    await ensureContentScriptInjected(tabId);
    try {
      return await chrome.tabs.sendMessage(tabId, message);
    } catch {
      return null;
    }
  }
}

async function activateTabIfSupported(tab: chrome.tabs.Tab | undefined): Promise<void> {
  if (!tab?.id || !isSupportedUrl(tab.url)) return;

  if (activeSelectionTabId !== null && activeSelectionTabId !== tab.id) {
    await sendToTabSafe(activeSelectionTabId, { type: 'ATN_SET_ACTIVE', active: false });
  }

  activeSelectionTabId = tab.id;
  const session = await loadSession();
  const selectedBlockIds = session.excerpts.map((e) => e.blockId);

  await sendToTabSafe(tab.id, {
    type: 'ATN_SET_ACTIVE',
    active: true,
    selectedBlockIds,
  });
}

async function deactivateAllSupportedTabs(): Promise<void> {
  activeSelectionTabId = null;
  const tabs = await chrome.tabs.query({});
  await Promise.all(
    tabs
      .filter((t) => t.id && isSupportedUrl(t.url))
      .map((t) => sendToTabSafe(t.id!, { type: 'ATN_SET_ACTIVE', active: false }))
  );
}

// Track Side Panel open/close lifecycle via long-lived port
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'atn-sidepanel') return;
  sidepanelPorts.add(port);

  chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
    activateTabIfSupported(tab);
  });

  port.onDisconnect.addListener(() => {
    sidepanelPorts.delete(port);
    if (sidepanelPorts.size === 0) {
      deactivateAllSupportedTabs();
    }
  });
});

// Keep checkboxes synced when switching tabs while Side Panel is open
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  if (sidepanelPorts.size === 0) return;
  try {
    const tab = await chrome.tabs.get(tabId);
    await activateTabIfSupported(tab);
  } catch {
    // ignore
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (sidepanelPorts.size === 0) return;
  if (changeInfo.status === 'complete' && tab.active && isSupportedUrl(tab.url)) {
    await activateTabIfSupported(tab);
  }
});

// Handle API & forwarding requests from Side Panel and Content Script
chrome.runtime.onMessage.addListener(
  (msg: BackgroundRequestMessage, sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'ATN_OPEN_SIDEPANEL') {
      const windowId = sender.tab?.windowId;
      if (windowId !== undefined && chrome.sidePanel?.open) {
        chrome.sidePanel
          .open({ windowId })
          .then(() => sendResponse({ ok: true }))
          .catch((err) => sendResponse({ ok: false, error: String(err) }));
        return true;
      }
      sendResponse({ ok: false });
      return;
    }

    if (msg.type === 'ATN_FORWARD_TO_ACTIVE_TAB') {
      (async () => {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id || !isSupportedUrl(tab.url)) {
          sendResponse({ ok: false, unsupported: true });
          return;
        }
        const res = await sendToTabSafe(tab.id, msg.message);
        sendResponse(res ?? { ok: false });
      })();
      return true;
    }

    if (msg.type === 'ATN_NOTION_TEST') {
      testNotionConnection(msg.token).then(sendResponse);
      return true;
    }

    if (msg.type === 'ATN_NOTION_SEARCH') {
      (async () => {
        const settings = await loadSettings();
        const token = msg.token ?? settings.notion.token;
        const res = await searchNotionTargets(token, msg.query || '');
        sendResponse(res);
      })();
      return true;
    }

    if (msg.type === 'ATN_NOTION_PUSH') {
      (async () => {
        const settings = await loadSettings();
        const targetId = msg.payload.targetId || settings.notion.targetId;
        const targetType = msg.payload.targetType || settings.notion.targetType;
        const res = await pushToNotion(
          settings.notion.token,
          targetId,
          targetType,
          msg.payload
        );
        sendResponse(res);
      })();
      return true;
    }

    if (msg.type === 'ATN_AI_ORGANIZE') {
      (async () => {
        const settings = await loadSettings();
        const res = await organizeWithAi(settings.ai, msg.payload);
        sendResponse(res);
      })();
      return true;
    }

    if (msg.type === 'ATN_AI_TEST') {
      testAiConnection(msg.ai).then(sendResponse);
      return true;
    }
  }
);
