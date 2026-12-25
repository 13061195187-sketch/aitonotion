import {
  DEFAULT_SETTINGS,
  type ArchivedNote,
  type ExtensionSettings,
  type WorkspaceSessionState,
} from './types';

const KEYS = {
  SETTINGS: 'atn_settings_v1',
  SESSION: 'atn_session_v1',
  ARCHIVE: 'atn_archive_v1',
} as const;

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

async function storageGet<T>(key: string, fallback: T): Promise<T> {
  if (hasChromeStorage()) {
    const res = await chrome.storage.local.get(key);
    return (res[key] as T | undefined) ?? fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function storageSet<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors in preview
  }
}

export async function loadSettings(): Promise<ExtensionSettings> {
  const saved = await storageGet<Partial<ExtensionSettings>>(KEYS.SETTINGS, {});
  return {
    notion: { ...DEFAULT_SETTINGS.notion, ...(saved.notion || {}) },
    ai: { ...DEFAULT_SETTINGS.ai, ...(saved.ai || {}) },
    ui: { ...DEFAULT_SETTINGS.ui, ...(saved.ui || {}) },
  };
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await storageSet(KEYS.SETTINGS, settings);
}

export const DEFAULT_SESSION: WorkspaceSessionState = {
  collectionMode: 'single',
  noteTitle: '',
  excerpts: [],
  draftMarkdown: '',
  preset: 'structured',
};

export async function loadSession(): Promise<WorkspaceSessionState> {
  const saved = await storageGet<Partial<WorkspaceSessionState>>(KEYS.SESSION, {});
  return {
    ...DEFAULT_SESSION,
    ...saved,
    excerpts: Array.isArray(saved.excerpts) ? saved.excerpts : [],
  };
}

export async function saveSession(session: WorkspaceSessionState): Promise<void> {
  await storageSet(KEYS.SESSION, session);
}

export async function loadArchive(): Promise<ArchivedNote[]> {
  const saved = await storageGet<ArchivedNote[]>(KEYS.ARCHIVE, []);
  return Array.isArray(saved) ? saved : [];
}

export async function saveArchive(notes: ArchivedNote[]): Promise<void> {
  await storageSet(KEYS.ARCHIVE, notes);
}
