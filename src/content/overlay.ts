import type { ScannedBlock } from './scanner';

export interface OverlayCallbacks {
  onToggleBlock: (block: ScannedBlock, nextSelected: boolean) => void;
  onToggleTurn: (turnBlocks: ScannedBlock[], selectAll: boolean) => void;
  onOpenSidePanel: () => void;
}

const HOST_STYLE_ID = 'atn-host-inline-style';

const HOST_PAGE_CSS = `
[data-atn-selected="true"] {
  background-color: rgba(217, 119, 6, 0.085) !important;
  box-shadow: inset 3px 0 0 0 rgba(217, 119, 6, 0.78) !important;
  border-radius: 6px !important;
  padding-left: 8px !important;
  transition: background-color 160ms ease, box-shadow 160ms ease !important;
}
[data-atn-selected="true"] li:not([data-atn-selected="true"]) {
  background-color: transparent !important;
  box-shadow: none !important;
  opacity: 0.76;
}
[data-atn-pulse="true"] {
  animation: atnPulseHighlight 1.6s ease-out !important;
  border-radius: 6px !important;
}
@keyframes atnPulseHighlight {
  0% { background-color: rgba(217, 119, 6, 0.32); box-shadow: 0 0 0 4px rgba(217, 119, 6, 0.22); }
  100% { background-color: rgba(217, 119, 6, 0.085); box-shadow: 0 0 0 0 rgba(217, 119, 6, 0); }
}
`;

const SHADOW_CSS = `
:host {
  all: initial;
}
.atn-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 2147483640;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
}
.atn-check-btn {
  position: fixed;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  border: 1.5px solid rgba(120, 113, 108, 0.45);
  background: rgba(255, 255, 255, 0.92);
  color: transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: auto;
  padding: 0;
  margin: 0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
  transition: transform 120ms ease, border-color 140ms ease, background-color 140ms ease, opacity 140ms ease, box-shadow 140ms ease;
  opacity: 0.62;
  backdrop-filter: blur(4px);
}
.atn-check-btn:hover {
  opacity: 1;
  border-color: #d97706;
  transform: scale(1.08);
  box-shadow: 0 2px 6px rgba(217, 119, 6, 0.22);
}
.atn-check-btn.is-checked {
  opacity: 1;
  background: #d97706;
  border-color: #b45309;
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(217, 119, 6, 0.28);
}
.atn-check-btn.is-user {
  border-color: rgba(15, 118, 110, 0.45);
}
.atn-check-btn.is-user:hover {
  border-color: #0f766e;
  box-shadow: 0 2px 6px rgba(15, 118, 110, 0.22);
}
.atn-check-btn.is-user.is-checked {
  background: #0f766e;
  border-color: #115e59;
  box-shadow: 0 2px 6px rgba(15, 118, 110, 0.28);
}
.atn-check-btn svg {
  width: 12px;
  height: 12px;
  stroke: currentColor;
  stroke-width: 2.8;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.atn-turn-pill {
  position: fixed;
  pointer-events: auto;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid rgba(120, 113, 108, 0.26);
  background: rgba(250, 249, 246, 0.94);
  color: #57534e;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  opacity: 0.72;
  transition: opacity 140ms ease, border-color 140ms ease, color 140ms ease, background 140ms ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
  backdrop-filter: blur(6px);
}
.atn-turn-pill:hover {
  opacity: 1;
  border-color: #d97706;
  color: #b45309;
  background: #fffbeb;
}
.atn-turn-pill.is-all-selected {
  opacity: 1;
  background: #fef3c7;
  border-color: #d97706;
  color: #92400e;
}
.atn-launcher {
  position: fixed;
  right: 18px;
  bottom: 92px;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid rgba(28, 25, 23, 0.14);
  background: #1c1917;
  color: #faf9f6;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(28, 25, 23, 0.22);
  transition: transform 150ms ease, box-shadow 150ms ease, background 150ms ease;
}
.atn-launcher:hover {
  transform: translateY(-1px);
  background: #292524;
  box-shadow: 0 12px 28px rgba(28, 25, 23, 0.28);
}
.atn-launcher-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f59e0b;
}
.atn-launcher-badge {
  background: #d97706;
  color: #ffffff;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  font-weight: 700;
}
`;

export class SelectionOverlay {
  private hostEl: HTMLDivElement | null = null;
  private shadow: ShadowRoot | null = null;
  private layerEl: HTMLDivElement | null = null;
  private checkButtons = new Map<string, HTMLButtonElement>();
  private turnPills = new Map<number, HTMLButtonElement>();
  private launcherBtn: HTMLButtonElement | null = null;

  private active = false;
  private showLauncher = true;
  private blocks: ScannedBlock[] = [];
  private selectedIds = new Set<string>();
  private callbacks: OverlayCallbacks;
  private rafId: number | null = null;
  private viewportContainer: Element | null = null;

  constructor(callbacks: OverlayCallbacks, viewportContainer: Element | null = null) {
    this.callbacks = callbacks;
    this.viewportContainer = viewportContainer;
    this.ensureHostStyle();
    this.ensureShadowLayer();
  }

  private ensureHostStyle(): void {
    if (document.getElementById(HOST_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = HOST_STYLE_ID;
    style.textContent = HOST_PAGE_CSS;
    document.head.appendChild(style);
  }

  private ensureShadowLayer(): void {
    if (this.hostEl) return;
    const host = document.createElement('div');
    host.id = 'aitonotion-overlay-host';
    host.setAttribute('data-atn-ui', 'true');
    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = SHADOW_CSS;
    shadow.appendChild(style);

    const layer = document.createElement('div');
    layer.className = 'atn-layer';
    shadow.appendChild(layer);

    document.body.appendChild(host);
    this.hostEl = host;
    this.shadow = shadow;
    this.layerEl = layer;
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.clearHighlights();
    }
    this.render();
  }

  public setShowLauncher(show: boolean): void {
    this.showLauncher = show;
    this.renderLauncher();
  }

  public setBlocks(blocks: ScannedBlock[]): void {
    this.blocks = blocks;
    this.syncHighlights();
    this.render();
  }

  public setSelectedIds(ids: Iterable<string>): void {
    this.selectedIds = new Set(ids);
    this.syncHighlights();
    this.render();
  }

  public scheduleReposition(): void {
    if (!this.active) return;
    if (this.rafId !== null) return;
    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.repositionOnly();
    });
  }

  public scrollToBlock(blockId: string): boolean {
    const target = this.blocks.find((b) => b.blockId === blockId);
    if (!target) return false;
    target.element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target.element.removeAttribute('data-atn-pulse');
    // Force reflow so animation replays cleanly
    void (target.element as HTMLElement).offsetWidth;
    target.element.setAttribute('data-atn-pulse', 'true');
    window.setTimeout(() => {
      target.element.removeAttribute('data-atn-pulse');
    }, 1700);
    return true;
  }

  private clearHighlights(): void {
    document.querySelectorAll('[data-atn-selected="true"]').forEach((el) => {
      el.removeAttribute('data-atn-selected');
    });
  }

  private syncHighlights(): void {
    if (!this.active) {
      this.clearHighlights();
      return;
    }
    const activeElements = new Set<Element>();
    for (const block of this.blocks) {
      if (this.selectedIds.has(block.blockId)) {
        block.element.setAttribute('data-atn-selected', 'true');
        activeElements.add(block.element);
      } else {
        block.element.removeAttribute('data-atn-selected');
      }
    }
    document.querySelectorAll('[data-atn-selected="true"]').forEach((el) => {
      if (!activeElements.has(el)) {
        el.removeAttribute('data-atn-selected');
      }
    });
  }

  private getViewportBounds(): { top: number; bottom: number; left: number; right: number } {
    if (this.viewportContainer) {
      const r = this.viewportContainer.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    }
    return {
      top: 48,
      bottom: window.innerHeight - 64,
      left: 0,
      right: window.innerWidth,
    };
  }

  private renderLauncher(): void {
    if (!this.layerEl) return;
    if (this.active || !this.showLauncher) {
      if (this.launcherBtn) {
        this.launcherBtn.remove();
        this.launcherBtn = null;
      }
      return;
    }

    if (!this.launcherBtn) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'atn-launcher';
      btn.title = '打开 AI to Notion 侧边摘录面板';
      btn.addEventListener('click', () => this.callbacks.onOpenSidePanel());
      this.layerEl.appendChild(btn);
      this.launcherBtn = btn;
    }

    const count = this.selectedIds.size;
    this.launcherBtn.innerHTML = `
      <span class="atn-launcher-dot"></span>
      <span>AI 摘录</span>
      ${count > 0 ? `<span class="atn-launcher-badge">${count}</span>` : ''}
    `;
  }

  public render(): void {
    if (!this.layerEl) return;
    this.renderLauncher();

    if (!this.active) {
      for (const btn of this.checkButtons.values()) btn.remove();
      this.checkButtons.clear();
      for (const pill of this.turnPills.values()) pill.remove();
      this.turnPills.clear();
      return;
    }

    // Reconcile per-block checkboxes
    const currentIds = new Set(this.blocks.map((b) => b.blockId));
    for (const [id, btn] of this.checkButtons.entries()) {
      if (!currentIds.has(id)) {
        btn.remove();
        this.checkButtons.delete(id);
      }
    }

    for (const block of this.blocks) {
      let btn = this.checkButtons.get(block.blockId);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'atn-check-btn';
        btn.innerHTML =
          '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.4L6.5 11.6L12.8 4.6"/></svg>';
        this.layerEl.appendChild(btn);
        this.checkButtons.set(block.blockId, btn);
      }

      const isChecked = this.selectedIds.has(block.blockId);
      btn.classList.toggle('is-checked', isChecked);
      btn.classList.toggle('is-user', block.role === 'user');
      btn.title = isChecked ? '点击取消摘录此段' : '勾选保留此段到右侧面板';
      btn.setAttribute('aria-pressed', String(isChecked));
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const currentlySelected = this.selectedIds.has(block.blockId);
        this.callbacks.onToggleBlock(block, !currentlySelected);
      };
    }

    // Group assistant turns for quick "全选本条" micro-pill
    const assistantTurns = new Map<number, ScannedBlock[]>();
    for (const block of this.blocks) {
      if (block.role === 'assistant') {
        const list = assistantTurns.get(block.turnIndex) || [];
        list.push(block);
        assistantTurns.set(block.turnIndex, list);
      }
    }

    for (const [turnIdx, pill] of this.turnPills.entries()) {
      const turnBlocks = assistantTurns.get(turnIdx);
      if (!turnBlocks || turnBlocks.length < 2) {
        pill.remove();
        this.turnPills.delete(turnIdx);
      }
    }

    for (const [turnIdx, turnBlocks] of assistantTurns.entries()) {
      if (turnBlocks.length < 2) continue;
      let pill = this.turnPills.get(turnIdx);
      if (!pill) {
        pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'atn-turn-pill';
        this.layerEl.appendChild(pill);
        this.turnPills.set(turnIdx, pill);
      }

      const selectedCount = turnBlocks.filter((b) => this.selectedIds.has(b.blockId)).length;
      const allSelected = selectedCount === turnBlocks.length;
      pill.classList.toggle('is-all-selected', allSelected);
      pill.textContent = allSelected
        ? `已全选 (${turnBlocks.length})`
        : selectedCount > 0
          ? `已选 ${selectedCount}/${turnBlocks.length} · 全选`
          : `全选此条 (${turnBlocks.length})`;
      pill.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onToggleTurn(turnBlocks, !allSelected);
      };
    }

    this.repositionOnly();
  }

  private repositionOnly(): void {
    const bounds = this.getViewportBounds();

    for (const block of this.blocks) {
      const btn = this.checkButtons.get(block.blockId);
      if (!btn) continue;

      const rect = block.element.getBoundingClientRect();
      const visible =
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > bounds.top &&
        rect.top < bounds.bottom &&
        rect.left >= bounds.left - 40 &&
        rect.left <= bounds.right;

      if (!visible) {
        btn.style.display = 'none';
        continue;
      }

      const top = Math.max(bounds.top + 2, Math.min(rect.top + 3, bounds.bottom - 22));
      const gutterOffset =
        block.kind === 'list-item' ? 46 : block.role === 'user' ? 38 : 32;
      const left = Math.max(bounds.left + 6, rect.left - gutterOffset);

      btn.style.display = 'inline-flex';
      btn.style.top = `${Math.round(top)}px`;
      btn.style.left = `${Math.round(left)}px`;
    }

    // Position turn-level quick-select pills above the first block of each assistant turn
    const seenTurns = new Set<number>();
    for (const block of this.blocks) {
      if (block.role !== 'assistant' || seenTurns.has(block.turnIndex)) continue;
      seenTurns.add(block.turnIndex);

      const pill = this.turnPills.get(block.turnIndex);
      if (!pill) continue;

      const rect = block.element.getBoundingClientRect();
      const visible =
        rect.width > 0 &&
        rect.top - 28 > bounds.top &&
        rect.top < bounds.bottom;

      if (!visible) {
        pill.style.display = 'none';
        continue;
      }

      pill.style.display = 'inline-flex';
      pill.style.top = `${Math.round(rect.top - 26)}px`;
      pill.style.left = `${Math.max(bounds.left + 8, Math.round(rect.left))}px`;
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearHighlights();
    this.hostEl?.remove();
    this.hostEl = null;
    this.shadow = null;
    this.layerEl = null;
    this.checkButtons.clear();
    this.turnPills.clear();
  }
}
