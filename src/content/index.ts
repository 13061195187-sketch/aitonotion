import {
  blockToExcerpt,
  detectPlatform,
  getConversationContext,
  scanConversationBlocks,
  type ScannedBlock,
} from './scanner';
import { SelectionOverlay } from './overlay';
import type {
  ContentToSidepanelMessage,
  ConversationContext,
  SidepanelToContentMessage,
} from '../shared/types';
import { loadSettings } from '../shared/storage';

declare global {
  interface Window {
    __ATN_INITIALIZED__?: boolean;
  }
}

function initContentScript(): void {
  if (window.__ATN_INITIALIZED__) return;
  window.__ATN_INITIALIZED__ = true;

  const platform = detectPlatform(window.location.href);
  if (platform === 'unknown') return;

  let isActive = false;
  let lastUrl = window.location.href;
  let currentContext: ConversationContext = getConversationContext(document, lastUrl, platform);
  let currentBlocks: ScannedBlock[] = [];
  const selectedBlockIds = new Set<string>();

  const sendMessageSafe = (msg: ContentToSidepanelMessage) => {
    try {
      chrome.runtime.sendMessage(msg).catch(() => {
        // Side panel may not be open yet
      });
    } catch {
      // Extension context invalidated on reload
    }
  };

  const overlay = new SelectionOverlay({
    onToggleBlock: (block, nextSelected) => {
      if (nextSelected) {
        selectedBlockIds.add(block.blockId);
      } else {
        selectedBlockIds.delete(block.blockId);
      }
      overlay.setSelectedIds(selectedBlockIds);
      sendMessageSafe({
        type: 'ATN_BLOCK_TOGGLED',
        selected: nextSelected,
        excerpt: blockToExcerpt(block, currentContext),
      });
    },
    onToggleTurn: (turnBlocks, selectAll) => {
      const changed: ScannedBlock[] = [];
      for (const b of turnBlocks) {
        const has = selectedBlockIds.has(b.blockId);
        if (selectAll && !has) {
          selectedBlockIds.add(b.blockId);
          changed.push(b);
        } else if (!selectAll && has) {
          selectedBlockIds.delete(b.blockId);
          changed.push(b);
        }
      }
      overlay.setSelectedIds(selectedBlockIds);
      if (changed.length > 0) {
        sendMessageSafe({
          type: 'ATN_BATCH_TOGGLED',
          selected: selectAll,
          excerpts: changed.map((b) => blockToExcerpt(b, currentContext)),
        });
      }
    },
    onOpenSidePanel: () => {
      try {
        chrome.runtime.sendMessage({ type: 'ATN_OPEN_SIDEPANEL' }).catch(() => {});
      } catch {
        // ignore
      }
    },
  });

  // Load initial UI preference for floating launcher button
  loadSettings().then((settings) => {
    overlay.setShowLauncher(settings.ui.showFloatingButton);
  });

  chrome.storage?.onChanged?.addListener((changes) => {
    if (changes.atn_settings_v1?.newValue?.ui) {
      overlay.setShowLauncher(Boolean(changes.atn_settings_v1.newValue.ui.showFloatingButton));
    }
  });

  const refreshBlocks = (broadcastContext = false) => {
    const urlChanged = window.location.href !== lastUrl;
    if (urlChanged) {
      lastUrl = window.location.href;
    }

    const nextCtx = getConversationContext(document, window.location.href, platform);
    const ctxChanged =
      urlChanged ||
      nextCtx.conversationId !== currentContext.conversationId ||
      nextCtx.title !== currentContext.title;

    currentContext = nextCtx;
    currentBlocks = scanConversationBlocks(document, platform, currentContext.conversationId);
    overlay.setBlocks(currentBlocks);

    if (broadcastContext || ctxChanged) {
      sendMessageSafe({
        type: 'ATN_CONTEXT_UPDATE',
        context: currentContext,
        selectedBlockIds: Array.from(selectedBlockIds),
      });
    }
  };

  // Debounced MutationObserver to handle streaming AI responses and SPA navigation
  let mutationTimer: number | null = null;
  const observer = new MutationObserver(() => {
    if (mutationTimer !== null) return;
    mutationTimer = window.setTimeout(() => {
      mutationTimer = null;
      refreshBlocks(false);
    }, 260);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Watch SPA route changes even when mutations are subtle
  window.setInterval(() => {
    if (window.location.href !== lastUrl) {
      refreshBlocks(true);
    }
  }, 1000);

  // Sync overlay checkbox positions smoothly during any inner container scroll or window resize
  const handleScrollOrResize = () => overlay.scheduleReposition();
  window.addEventListener('scroll', handleScrollOrResize, { passive: true });
  document.addEventListener('scroll', handleScrollOrResize, { passive: true, capture: true });
  window.addEventListener('resize', handleScrollOrResize, { passive: true });

  // Listen to messages from Side Panel / Background
  chrome.runtime.onMessage.addListener(
    (msg: SidepanelToContentMessage, _sender, sendResponse) => {
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'ATN_SET_ACTIVE') {
        isActive = msg.active;
        if (Array.isArray(msg.selectedBlockIds)) {
          selectedBlockIds.clear();
          msg.selectedBlockIds.forEach((id) => selectedBlockIds.add(id));
        }
        overlay.setSelectedIds(selectedBlockIds);
        overlay.setActive(isActive);
        refreshBlocks(true);
        sendResponse({ ok: true, context: currentContext });
        return;
      }

      if (msg.type === 'ATN_SYNC_SELECTED') {
        selectedBlockIds.clear();
        msg.selectedBlockIds.forEach((id) => selectedBlockIds.add(id));
        overlay.setSelectedIds(selectedBlockIds);
        sendResponse({ ok: true });
        return;
      }

      if (msg.type === 'ATN_SCROLL_TO_BLOCK') {
        const found = overlay.scrollToBlock(msg.blockId);
        sendResponse({ ok: found });
        return;
      }

      if (msg.type === 'ATN_SELECT_ALL_AI') {
        const newlySelected: ScannedBlock[] = [];
        for (const b of currentBlocks) {
          if (b.role === 'assistant' && !selectedBlockIds.has(b.blockId)) {
            selectedBlockIds.add(b.blockId);
            newlySelected.push(b);
          }
        }
        overlay.setSelectedIds(selectedBlockIds);
        if (newlySelected.length > 0) {
          sendMessageSafe({
            type: 'ATN_BATCH_TOGGLED',
            selected: true,
            excerpts: newlySelected.map((b) => blockToExcerpt(b, currentContext)),
          });
        }
        sendResponse({ ok: true, count: newlySelected.length });
        return;
      }

      if (msg.type === 'ATN_SELECT_HEADINGS_AND_KEYPOINTS') {
        const newlySelected: ScannedBlock[] = [];
        for (const b of currentBlocks) {
          const isKeypoint =
            b.role === 'assistant' &&
            (b.kind === 'heading' ||
              b.kind === 'list-item' ||
              b.kind === 'blockquote' ||
              b.markdown.includes('**'));
          if (isKeypoint && !selectedBlockIds.has(b.blockId)) {
            selectedBlockIds.add(b.blockId);
            newlySelected.push(b);
          }
        }
        overlay.setSelectedIds(selectedBlockIds);
        if (newlySelected.length > 0) {
          sendMessageSafe({
            type: 'ATN_BATCH_TOGGLED',
            selected: true,
            excerpts: newlySelected.map((b) => blockToExcerpt(b, currentContext)),
          });
        }
        sendResponse({ ok: true, count: newlySelected.length });
        return;
      }

      if (msg.type === 'ATN_CLEAR_SELECTIONS') {
        selectedBlockIds.clear();
        overlay.setSelectedIds(selectedBlockIds);
        sendResponse({ ok: true });
        return;
      }

      if (msg.type === 'ATN_REQUEST_CONTEXT') {
        refreshBlocks(false);
        sendResponse({
          ok: true,
          context: currentContext,
          blockCount: currentBlocks.length,
        });
        return;
      }
    }
  );

  // Initial scan
  refreshBlocks(false);
}

initContentScript();
