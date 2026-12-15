const THEME_KEY = 'laser-docs-color-scheme';
const COMPLETED_PAGES_KEY = 'laser-docs-completed-pages';
const COMPLETED_STEPS_KEY = 'laser-docs-completed-steps';
const BOOKMARKS_KEY = 'laser-docs-bookmarks';
const LAST_PAGES_KEY = 'laser-docs-last-pages';

export type ColorSchemeOverride = 'light' | 'dark' | null;

export function getSystemScheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function getStoredScheme(): ColorSchemeOverride {
  try {
    const val = localStorage.getItem(THEME_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

export function applyColorScheme(override: ColorSchemeOverride): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = override ?? 'light dark';
  }
}

/**
 * Two-state toggle following Modern Web Guidance `dark-mode-toggle`:
 * - Target scheme is opposite of currently rendered scheme
 * - If target matches current system preference, remove stored value so it reverts to system default
 * - Otherwise store literal 'light' or 'dark'
 */
export function toggleColorScheme(): ColorSchemeOverride {
  const currentStored = getStoredScheme();
  const sys = getSystemScheme();
  const rendered = currentStored ?? sys;
  const target: 'light' | 'dark' = rendered === 'dark' ? 'light' : 'dark';
  const next: ColorSchemeOverride = target === sys ? null : target;
  try {
    if (next === null) {
      localStorage.removeItem(THEME_KEY);
    } else {
      localStorage.setItem(THEME_KEY, next);
    }
  } catch {
    // Still apply theme even if persistence is blocked
  }
  applyColorScheme(next);
  return next;
}

export function subscribeColorSchemeChanges(cb: () => void): () => void {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onMq = () => cb();
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY) {
      applyColorScheme(getStoredScheme());
      cb();
    }
  };
  mq.addEventListener('change', onMq);
  window.addEventListener('storage', onStorage);
  return () => {
    mq.removeEventListener('change', onMq);
    window.removeEventListener('storage', onStorage);
  };
}

function readStringSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function writeStringSet(key: string, set: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    // ignore storage quota / private mode errors
  }
}

export function getCompletedPages(): Set<string> {
  return readStringSet(COMPLETED_PAGES_KEY);
}

export function saveCompletedPages(set: Set<string>): void {
  writeStringSet(COMPLETED_PAGES_KEY, set);
}

export function getCompletedSteps(): Set<string> {
  return readStringSet(COMPLETED_STEPS_KEY);
}

export function saveCompletedSteps(set: Set<string>): void {
  writeStringSet(COMPLETED_STEPS_KEY, set);
}

export function getBookmarks(): Set<string> {
  return readStringSet(BOOKMARKS_KEY);
}

export function saveBookmarks(set: Set<string>): void {
  writeStringSet(BOOKMARKS_KEY, set);
}

export function getLastPageForNotebook(notebookId: string): string | null {
  try {
    const raw = localStorage.getItem(LAST_PAGES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return map[notebookId] || null;
  } catch {
    return null;
  }
}

export function setLastPageForNotebook(notebookId: string, pageId: string): void {
  try {
    const raw = localStorage.getItem(LAST_PAGES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[notebookId] = pageId;
    localStorage.setItem(LAST_PAGES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}
