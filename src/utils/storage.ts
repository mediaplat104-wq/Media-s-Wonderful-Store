const DB_NAME = 'velo_browser_assets';
const STORE_NAME = 'wallpapers';

function openAssetsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveUploadedWallpaper(key: string, dataUrl: string): Promise<void> {
  try {
    const db = await openAssetsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // fallback if IndexedDB unavailable
    try {
      localStorage.setItem(`velo_wp_${key}`, dataUrl);
    } catch {
      // ignore quota error
    }
  }
}

export async function loadUploadedWallpaper(key: string): Promise<string | null> {
  try {
    const db = await openAssetsDb();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    if (result) return result;
  } catch {
    // ignore
  }
  return localStorage.getItem(`velo_wp_${key}`);
}

export function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJsonStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage limits
  }
}

export function normalizeUrlInput(input: string, defaultSearchQueryUrl: (q: string) => string): {
  url: string;
  isSearch: boolean;
  searchQuery?: string;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return { url: 'velo://home', isSearch: false };
  }

  if (trimmed.startsWith('velo://')) {
    return { url: trimmed, isSearch: false };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return { url: trimmed, isSearch: false };
  }

  // Looks like a domain (e.g. wikipedia.org, localhost:3000, docs.python.org/3)
  const hasSpaces = /\s/.test(trimmed);
  const looksLikeDomain = !hasSpaces && /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/.*)?$/.test(trimmed);
  if (looksLikeDomain) {
    return { url: `https://${trimmed}`, isSearch: false };
  }

  // Search query -> internal Velo live search route
  void defaultSearchQueryUrl;
  return {
    url: `velo://search?q=${encodeURIComponent(trimmed)}`,
    isSearch: true,
    searchQuery: trimmed,
  };
}

export function getDomainFromUrl(url: string): string {
  if (url.startsWith('velo://')) return 'velo.internal';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}
