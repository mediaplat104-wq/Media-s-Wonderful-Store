import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserSidebar } from './components/BrowserSidebar';
import { CustomizeDrawer } from './components/CustomizeDrawer';
import { ProfileModal } from './components/ProfileModal';
import { ShortcutModal } from './components/ShortcutModal';
import { SitePrivacyPopover } from './components/SitePrivacyPopover';
import { TopChrome } from './components/TopChrome';
import { WebViewport } from './components/WebViewport';
import { getTranslations } from './data/i18n';
import {
  DEFAULT_BOOKMARKS,
  DEFAULT_CLOSED_TABS,
  DEFAULT_CUSTOM_THEMES,
  DEFAULT_DOWNLOADS,
  DEFAULT_HISTORY,
  DEFAULT_NOTES,
  DEFAULT_PROFILES,
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUTS,
  FONT_FAMILIES,
  PAGE_STYLE_CONFIGS,
  SEARCH_ENGINES,
} from './data/presets';
import {
  AiChatMessage,
  AiChatThread,
  AiPhotoSearchSession,
  AiVideoSearchSession,
  BlockedResourceEntry,
  BlockedStats,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  ClosedTabEntry,
  CustomThemePreset,
  DownloadItem,
  HistoryEntry,
  PageStyleId,
  ReadingNote,
  ResearchSessionSnapshot,
  ShortcutItem,
  SitePermission,
  TabGroup,
  TabGroupColor,
  UserProfile,
  WebViewMode,
} from './types/browser';
import { isSettingsDark } from './utils/color';
import {
  getDomainFromUrl,
  loadUploadedWallpaper,
  normalizeUrlInput,
  readJsonStorage,
  saveUploadedWallpaper,
  writeJsonStorage,
} from './utils/storage';

const DEFAULT_BLOCKED_STATS: BlockedStats = { ads: 0, trackers: 0, malicious: 0 };

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getTitleForUrl(url: string): string {
  if (url === 'velo://home') return 'New Tab';
  if (url === 'velo://settings') return 'Settings';
  if (url === 'velo://history') return 'History';
  if (url === 'velo://bookmarks') return 'Bookmarks';
  if (url === 'velo://downloads') return 'Downloads';
  if (url === 'velo://ai') return 'AI Chat';
  if (url === 'velo://video') return 'AI Video';
  if (url.startsWith('velo://video?')) {
    const q = new URLSearchParams(url.split('?')[1] || '').get('q');
    return q ? `${q} — AI Video` : 'AI Video';
  }
  if (url === 'velo://photo') return 'Photo AI';
  if (url.startsWith('velo://photo?')) {
    const q = new URLSearchParams(url.split('?')[1] || '').get('q');
    return q ? `${q} — Photo AI` : 'Photo AI';
  }
  if (url.startsWith('velo://search?')) {
    const q = new URLSearchParams(url.split('?')[1] || '').get('q');
    return q ? `${q} — Search` : 'Search';
  }
  return getDomainFromUrl(url);
}

function isMediaDomainUrl(url: string): boolean {
  return /(youtube\.com|youtu\.be|vimeo\.com|twitch\.tv|soundcloud\.com|spotify\.com|coyouotv|atoms\.world)/i.test(
    url
  );
}

function estimateTabMemoryMb(url: string, hasMedia: boolean): number {
  if (url === 'velo://home') return 22;
  if (url.startsWith('velo://')) return 28;
  let hash = 0;
  for (let i = 0; i < url.length; i += 1) {
    hash = (hash * 31 + url.charCodeAt(i)) % 97;
  }
  return hasMedia ? 145 + (hash % 85) : 72 + (hash % 76);
}

function createInitialTab(url = 'velo://home', isIncognito = false): BrowserTab {
  const hasMedia = isMediaDomainUrl(url);
  return {
    id: makeId('tab'),
    title: isIncognito && url === 'velo://home' ? 'Private Tab' : getTitleForUrl(url),
    url,
    historyStack: [url],
    historyIndex: 0,
    isLoading: url.startsWith('http'),
    isIncognito,
    isPinned: false,
    isMuted: false,
    isPlayingMedia: false,
    hasMedia,
    viewMode: 'proxy',
    reloadKey: 0,
    groupId: null,
    parentTabId: null,
    treeCollapsed: false,
    isFrozen: false,
    frozenAt: null,
    lastActiveAt: Date.now(),
    estimatedMemoryMb: estimateTabMemoryMb(url, hasMedia),
  };
}

function normalizeSettings(raw: BrowserSettings): BrowserSettings {
  const order = Array.isArray(raw.homepageElementsOrder)
    ? [...raw.homepageElementsOrder]
    : [...DEFAULT_SETTINGS.homepageElementsOrder];
  const hidden = Array.isArray(raw.hiddenHomepageElements) ? raw.hiddenHomepageElements : [];
  if (!order.includes('notes') && !hidden.includes('notes')) {
    const scIdx = order.indexOf('shortcuts');
    order.splice(scIdx >= 0 ? scIdx + 1 : order.length, 0, 'notes');
  }
  const panels = Array.isArray(raw.sidebarVisiblePanels)
    ? [...raw.sidebarVisiblePanels]
    : [...DEFAULT_SETTINGS.sidebarVisiblePanels];
  if (!panels.includes('tabs')) {
    panels.unshift('tabs');
  }
  if (!panels.includes('ai')) {
    const tabsIdx = panels.indexOf('tabs');
    panels.splice(tabsIdx >= 0 ? tabsIdx + 1 : 0, 0, 'ai');
  }
  const neverFreezeDomains = Array.isArray(raw.neverFreezeDomains)
    ? raw.neverFreezeDomains
    : DEFAULT_SETTINGS.neverFreezeDomains;
  const customAccents = Array.isArray(raw.customAccents)
    ? raw.customAccents
    : DEFAULT_SETTINGS.customAccents;
  const customThemes = Array.isArray(raw.customThemes)
    ? raw.customThemes
    : DEFAULT_CUSTOM_THEMES;
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    homepageElementsOrder: order,
    sidebarVisiblePanels: panels,
    neverFreezeDomains,
    customAccents,
    customThemes,
  };
}

function isDescendantTab(
  tabList: BrowserTab[],
  potentialParentId: string,
  childId: string
): boolean {
  const map = new Map(tabList.map((t) => [t.id, t]));
  let curr: BrowserTab | undefined = map.get(potentialParentId);
  const visited = new Set<string>();
  while (curr && !visited.has(curr.id)) {
    if (curr.id === childId) return true;
    visited.add(curr.id);
    curr = curr.parentTabId ? map.get(curr.parentTabId) : undefined;
  }
  return false;
}

function createDefaultAiThread(): AiChatThread {
  return {
    id: makeId('ai'),
    title: 'New Chat',
    updatedAt: Date.now(),
    messages: [],
  };
}

export default function App() {
  const [profiles, setProfiles] = useState<UserProfile[]>(() =>
    readJsonStorage('velo_profiles_v1', DEFAULT_PROFILES)
  );
  const [activeProfileId, setActiveProfileId] = useState<string>(() =>
    readJsonStorage('velo_active_profile_v1', DEFAULT_PROFILES[0].id)
  );

  const profileKey = useCallback(
    (suffix: string) => `velo_${activeProfileId}_${suffix}_v1`,
    [activeProfileId]
  );

  const [settings, setSettings] = useState<BrowserSettings>(() =>
    normalizeSettings(readJsonStorage(`velo_${activeProfileId}_settings_v1`, DEFAULT_SETTINGS))
  );
  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(() =>
    readJsonStorage(`velo_${activeProfileId}_shortcuts_v1`, DEFAULT_SHORTCUTS)
  );
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() =>
    readJsonStorage(`velo_${activeProfileId}_bookmarks_v1`, DEFAULT_BOOKMARKS)
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    readJsonStorage(`velo_${activeProfileId}_history_v1`, DEFAULT_HISTORY)
  );
  const [closedTabs, setClosedTabs] = useState<ClosedTabEntry[]>(() =>
    readJsonStorage(`velo_${activeProfileId}_closed_tabs_v1`, DEFAULT_CLOSED_TABS)
  );
  const [savedSessions, setSavedSessions] = useState<ResearchSessionSnapshot[]>(() =>
    readJsonStorage(`velo_${activeProfileId}_saved_sessions_v1`, [])
  );
  const [downloads, setDownloads] = useState<DownloadItem[]>(() =>
    readJsonStorage(`velo_${activeProfileId}_downloads_v1`, DEFAULT_DOWNLOADS)
  );
  const [notes, setNotes] = useState<ReadingNote[]>(() =>
    readJsonStorage(`velo_${activeProfileId}_notes_v1`, DEFAULT_NOTES)
  );
  const [blockedStats, setBlockedStats] = useState<BlockedStats>(() =>
    readJsonStorage(`velo_${activeProfileId}_blocked_stats_v1`, DEFAULT_BLOCKED_STATS)
  );
  const [aiThreads, setAiThreads] = useState<AiChatThread[]>(() => {
    const stored = readJsonStorage<AiChatThread[]>(`velo_${activeProfileId}_ai_chats_v1`, []);
    return stored.length > 0 ? stored : [createDefaultAiThread()];
  });
  const [activeAiThreadId, setActiveAiThreadId] = useState<string>('');
  const [aiStreaming, setAiStreaming] = useState(false);
  const aiAbortRef = useRef<AbortController | null>(null);

  const [videoSession, setVideoSession] = useState<AiVideoSearchSession | null>(null);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const videoAbortRef = useRef<AbortController | null>(null);

  const [photoSession, setPhotoSession] = useState<AiPhotoSearchSession | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoAbortRef = useRef<AbortController | null>(null);

  const [searchReferencePhotos, setSearchReferencePhotos] = useState<string[]>([]);
  const searchReferencePhoto = searchReferencePhotos[0] || null;
  const handleChangeSearchReferencePhoto = useCallback((dataUrl: string | null) => {
    setSearchReferencePhotos(dataUrl ? [dataUrl] : []);
  }, []);

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [createInitialTab('velo://home', false)]);
  const [tabGroups, setTabGroups] = useState<TabGroup[]>([]);
  const [blockedByTab, setBlockedByTab] = useState<Record<string, BlockedResourceEntry[]>>({});
  const [activeTabId, setActiveTabId] = useState<string>(() => '');
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string | null>(null);

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [privacyAnchor, setPrivacyAnchor] = useState<'left' | 'right'>('left');
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [shortcutModalItem, setShortcutModalItem] = useState<ShortcutItem | null | undefined>(
    undefined
  );

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  useEffect(() => {
    if (!activeTabId && tabs[0]) {
      setActiveTabId(tabs[0].id);
    }
  }, [activeTabId, tabs]);

  // Reload profile-scoped data when switching profiles
  useEffect(() => {
    setSettings(normalizeSettings(readJsonStorage(profileKey('settings'), DEFAULT_SETTINGS)));
    setShortcuts(readJsonStorage(profileKey('shortcuts'), DEFAULT_SHORTCUTS));
    setBookmarks(readJsonStorage(profileKey('bookmarks'), DEFAULT_BOOKMARKS));
    setHistory(readJsonStorage(profileKey('history'), DEFAULT_HISTORY));
    setClosedTabs(readJsonStorage(profileKey('closed_tabs'), DEFAULT_CLOSED_TABS));
    setSavedSessions(readJsonStorage(profileKey('saved_sessions'), []));
    setDownloads(readJsonStorage(profileKey('downloads'), DEFAULT_DOWNLOADS));
    setNotes(readJsonStorage(profileKey('notes'), DEFAULT_NOTES));
    setBlockedStats(readJsonStorage(profileKey('blocked_stats'), DEFAULT_BLOCKED_STATS));
    const storedChats = readJsonStorage<AiChatThread[]>(profileKey('ai_chats'), []);
    const nextThreads = storedChats.length > 0 ? storedChats : [createDefaultAiThread()];
    setAiThreads(nextThreads);
    setActiveAiThreadId(nextThreads[0].id);
    writeJsonStorage('velo_active_profile_v1', activeProfileId);
  }, [activeProfileId, profileKey]);

  // Persist state changes
  useEffect(() => {
    writeJsonStorage('velo_profiles_v1', profiles);
  }, [profiles]);

  useEffect(() => {
    writeJsonStorage(profileKey('settings'), settings);
  }, [settings, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('shortcuts'), shortcuts);
  }, [shortcuts, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('bookmarks'), bookmarks);
  }, [bookmarks, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('history'), history);
  }, [history, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('closed_tabs'), closedTabs);
  }, [closedTabs, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('saved_sessions'), savedSessions);
  }, [savedSessions, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('downloads'), downloads);
  }, [downloads, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('notes'), notes);
  }, [notes, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('blocked_stats'), blockedStats);
  }, [blockedStats, profileKey]);

  useEffect(() => {
    writeJsonStorage(profileKey('ai_chats'), aiThreads);
  }, [aiThreads, profileKey]);

  useEffect(() => {
    if (!activeAiThreadId || !aiThreads.some((th) => th.id === activeAiThreadId)) {
      if (aiThreads[0]) {
        setActiveAiThreadId(aiThreads[0].id);
      }
    }
  }, [activeAiThreadId, aiThreads]);

  // Load personal uploaded wallpaper from IndexedDB
  useEffect(() => {
    if (!settings.customWallpaperKey) {
      setCustomWallpaperUrl(null);
      return;
    }
    let cancelled = false;
    loadUploadedWallpaper(settings.customWallpaperKey).then((dataUrl) => {
      if (!cancelled) setCustomWallpaperUrl(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [settings.customWallpaperKey]);

  // Sync <html> .dark class & interface font family
  const isDarkUi = activeTab.isIncognito || isSettingsDark(settings);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkUi);
  }, [isDarkUi]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--velo-font-body',
      FONT_FAMILIES[settings.fontFamily].css
    );
  }, [settings.fontFamily]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || profiles[0],
    [profiles, activeProfileId]
  );

  const t = useMemo(() => getTranslations(settings.language), [settings.language]);

  const recordHistory = useCallback((url: string, title: string, isIncognito: boolean) => {
    if (isIncognito) return;
    if (url.startsWith('velo://') && !url.startsWith('velo://search?')) return;
    setHistory((prev) => {
      const next: HistoryEntry = {
        id: makeId('hist'),
        title: title || getTitleForUrl(url),
        url,
        visitedAt: Date.now(),
      };
      return [next, ...prev.filter((h) => h.url !== url || Date.now() - h.visitedAt > 5000)].slice(
        0,
        200
      );
    });
  }, []);

  const navigateTab = useCallback(
    (tabId: string, rawInput: string, openInNewTab = false) => {
      const engineFn = SEARCH_ENGINES[settings.searchEngine].searchUrl;
      const { url } = normalizeUrlInput(rawInput, engineFn);
      let finalUrl = url;
      if (settings.httpsOnly && finalUrl.startsWith('http://')) {
        finalUrl = finalUrl.replace(/^http:\/\//i, 'https://');
      }

      if (openInNewTab) {
        const parentTab = tabs.find((tb) => tb.id === tabId);
        const shouldNest =
          settings.autoNestChildTabs && parentTab && parentTab.url !== 'velo://home';
        const created: BrowserTab = {
          ...createInitialTab(finalUrl, Boolean(parentTab?.isIncognito)),
          groupId: shouldNest ? parentTab.groupId || null : null,
          parentTabId: shouldNest ? parentTab.id : null,
        };
        setTabs((prev) => [
          ...(shouldNest
            ? prev.map((tb) => (tb.id === parentTab.id ? { ...tb, treeCollapsed: false } : tb))
            : prev),
          created,
        ]);
        setActiveTabId(created.id);
        recordHistory(finalUrl, created.title, created.isIncognito);
        return;
      }

      setBlockedByTab((prev) => {
        if (!prev[tabId]) return prev;
        const next = { ...prev };
        delete next[tabId];
        return next;
      });

      setTabs((prev) =>
        prev.map((tb) => {
          if (tb.id !== tabId) return tb;
          const sliced = tb.historyStack.slice(0, tb.historyIndex + 1);
          const nextStack = [...sliced, finalUrl];
          const title = tb.isIncognito && finalUrl === 'velo://home' ? 'Private Tab' : getTitleForUrl(finalUrl);
          const mediaFlag = isMediaDomainUrl(finalUrl);
          recordHistory(finalUrl, title, tb.isIncognito);
          return {
            ...tb,
            url: finalUrl,
            title,
            historyStack: nextStack,
            historyIndex: nextStack.length - 1,
            isLoading: finalUrl.startsWith('http') || finalUrl.startsWith('velo://search?'),
            isPlayingMedia: false,
            hasMedia: mediaFlag,
            isFrozen: false,
            frozenAt: null,
            lastActiveAt: Date.now(),
            estimatedMemoryMb: estimateTabMemoryMb(finalUrl, mediaFlag),
          };
        })
      );
    },
    [settings.searchEngine, settings.httpsOnly, settings.autoNestChildTabs, tabs, recordHistory]
  );

  // Listen for link/form navigation, media playback, and blocked resource events from proxied pages
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as {
        source?: string;
        tabId?: string;
        type?: string;
        payload?: {
          url?: string;
          title?: string;
          newTab?: boolean;
          isPlaying?: boolean;
          hasMedia?: boolean;
          items?: BlockedResourceEntry[];
          reset?: boolean;
        };
      };
      if (!data || data.source !== 'velo-proxy') return;
      const targetTabId = data.tabId || activeTab.id;
      if (data.type === 'navigate' && data.payload?.url) {
        navigateTab(targetTabId, data.payload.url, Boolean(data.payload.newTab));
      } else if (data.type === 'loaded' && data.payload) {
        const loadedTitle = data.payload.title?.trim();
        setTabs((prev) =>
          prev.map((tb) =>
            tb.id === targetTabId
              ? { ...tb, isLoading: false, title: loadedTitle || tb.title }
              : tb
          )
        );
      } else if (data.type === 'media' && data.payload) {
        setTabs((prev) =>
          prev.map((tb) =>
            tb.id === targetTabId
              ? {
                  ...tb,
                  isPlayingMedia: Boolean(data.payload?.isPlaying),
                  hasMedia: Boolean(data.payload?.hasMedia) || tb.hasMedia,
                }
              : tb
          )
        );
      } else if (data.type === 'blocked' && data.payload) {
        const incoming = Array.isArray(data.payload.items) ? data.payload.items : [];
        const isReset = Boolean(data.payload.reset);
        setBlockedByTab((prev) => {
          const base = isReset ? [] : prev[targetTabId] || [];
          const merged = [...base, ...incoming].slice(-150);
          return { ...prev, [targetTabId]: merged };
        });
        if (incoming.length > 0) {
          let addAds = 0;
          let addTrackers = 0;
          let addMalicious = 0;
          for (const item of incoming) {
            if (item.category === 'ad') addAds += 1;
            else if (item.category === 'malicious') addMalicious += 1;
            else addTrackers += 1;
          }
          setBlockedStats((prev) => ({
            ads: prev.ads + addAds,
            trackers: prev.trackers + addTrackers,
            malicious: prev.malicious + addMalicious,
          }));
        }
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeTab.id, navigateTab]);

  // Automatic background tab freezing to save RAM and CPU
  useEffect(() => {
    if (!settings.autoFreezeTabs) return;
    const thresholdMs = Math.max(15_000, settings.autoFreezeMinutes * 60_000);
    const interval = window.setInterval(() => {
      const now = Date.now();
      const newlyFrozenIds: string[] = [];
      setTabs((prev) => {
        let changed = false;
        const next = prev.map((tb) => {
          if (tb.id === activeTab.id || tb.isFrozen) return tb;
          if (tb.url === 'velo://home' || tb.url === 'velo://settings') return tb;
          if (!settings.freezePinnedTabs && tb.isPinned) return tb;
          if (!settings.freezePlayingMediaTabs && tb.isPlayingMedia) return tb;
          const dom = getDomainFromUrl(tb.url);
          if (dom && settings.neverFreezeDomains.includes(dom)) return tb;
          const idleMs = now - (tb.lastActiveAt || now);
          if (idleMs < thresholdMs) return tb;
          changed = true;
          newlyFrozenIds.push(tb.id);
          return {
            ...tb,
            isFrozen: true,
            frozenAt: now,
            isLoading: false,
            isPlayingMedia: false,
          };
        });
        return changed ? next : prev;
      });
      if (newlyFrozenIds.length > 0) {
        setBlockedByTab((prev) => {
          const copy = { ...prev };
          let touched = false;
          for (const id of newlyFrozenIds) {
            if (copy[id]) {
              delete copy[id];
              touched = true;
            }
          }
          return touched ? copy : prev;
        });
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [
    activeTab.id,
    settings.autoFreezeTabs,
    settings.autoFreezeMinutes,
    settings.freezePinnedTabs,
    settings.freezePlayingMediaTabs,
    settings.neverFreezeDomains,
  ]);

  const handleFreezeTab = useCallback((tabId: string) => {
    const now = Date.now();
    setTabs((prev) =>
      prev.map((tb) =>
        tb.id === tabId
          ? {
              ...tb,
              isFrozen: true,
              frozenAt: now,
              isLoading: false,
              isPlayingMedia: false,
            }
          : tb
      )
    );
    setBlockedByTab((prev) => {
      if (!prev[tabId]) return prev;
      const copy = { ...prev };
      delete copy[tabId];
      return copy;
    });
  }, []);

  const handleWakeTab = useCallback((tabId: string) => {
    const now = Date.now();
    setTabs((prev) =>
      prev.map((tb) =>
        tb.id === tabId
          ? {
              ...tb,
              isFrozen: false,
              frozenAt: null,
              lastActiveAt: now,
              reloadKey: tb.reloadKey + 1,
              isLoading: tb.url.startsWith('http') || tb.url.startsWith('velo://search?'),
            }
          : tb
      )
    );
  }, []);

  const handleFreezeInactiveTabs = useCallback(() => {
    const now = Date.now();
    const frozenIds: string[] = [];
    setTabs((prev) =>
      prev.map((tb) => {
        if (tb.id === activeTab.id || tb.isFrozen) return tb;
        if (!settings.freezePinnedTabs && tb.isPinned) return tb;
        if (!settings.freezePlayingMediaTabs && tb.isPlayingMedia) return tb;
        const dom = getDomainFromUrl(tb.url);
        if (dom && settings.neverFreezeDomains.includes(dom)) return tb;
        frozenIds.push(tb.id);
        return {
          ...tb,
          isFrozen: true,
          frozenAt: now,
          isLoading: false,
          isPlayingMedia: false,
        };
      })
    );
    if (frozenIds.length > 0) {
      setBlockedByTab((prev) => {
        const copy = { ...prev };
        for (const id of frozenIds) delete copy[id];
        return copy;
      });
    }
  }, [
    activeTab.id,
    settings.freezePinnedTabs,
    settings.freezePlayingMediaTabs,
    settings.neverFreezeDomains,
  ]);

  const handleWakeAllTabs = useCallback(() => {
    const now = Date.now();
    setTabs((prev) =>
      prev.map((tb) =>
        tb.isFrozen
          ? {
              ...tb,
              isFrozen: false,
              frozenAt: null,
              lastActiveAt: now,
              reloadKey: tb.reloadKey + 1,
              isLoading: tb.url.startsWith('http') || tb.url.startsWith('velo://search?'),
            }
          : tb
      )
    );
  }, []);

  const handleToggleNeverFreezeDomain = useCallback((domain: string) => {
    const clean = domain.trim().toLowerCase();
    if (!clean) return;
    setSettings((prev) => {
      const exists = prev.neverFreezeDomains.includes(clean);
      return {
        ...prev,
        neverFreezeDomains: exists
          ? prev.neverFreezeDomains.filter((d) => d !== clean)
          : [...prev.neverFreezeDomains, clean],
      };
    });
  }, []);

  const handleSelectTab = (tabId: string) => {
    const now = Date.now();
    const target = tabs.find((tb) => tb.id === tabId);
    if (target?.groupId) {
      setTabGroups((prev) =>
        prev.map((g) => (g.id === target.groupId && g.collapsed ? { ...g, collapsed: false } : g))
      );
    }
    setTabs((prev) =>
      prev.map((tb) => {
        if (tb.id === activeTab.id && tb.id !== tabId && !tb.isFrozen) {
          return { ...tb, lastActiveAt: now };
        }
        if (tb.id === tabId) {
          if (tb.isFrozen && settings.autoWakeFrozenTabs) {
            return {
              ...tb,
              isFrozen: false,
              frozenAt: null,
              lastActiveAt: now,
              reloadKey: tb.reloadKey + 1,
              isLoading: tb.url.startsWith('http') || tb.url.startsWith('velo://search?'),
            };
          }
          return { ...tb, lastActiveAt: now };
        }
        return tb;
      })
    );
    setActiveTabId(tabId);
  };

  const handleNewTab = (
    incognito = false,
    url = 'velo://home',
    groupId?: string | null,
    parentTabId?: string | null
  ) => {
    const parentTab = parentTabId ? tabs.find((tb) => tb.id === parentTabId) : undefined;
    const effectiveGroupId = groupId !== undefined ? groupId : parentTab?.groupId || null;
    const created: BrowserTab = {
      ...createInitialTab(url, incognito),
      groupId: effectiveGroupId,
      parentTabId: parentTab ? parentTab.id : null,
    };
    if (effectiveGroupId) {
      setTabGroups((prev) =>
        prev.map((g) => (g.id === effectiveGroupId ? { ...g, collapsed: false } : g))
      );
      setTabs((prev) => {
        const base = parentTab
          ? prev.map((tb) => (tb.id === parentTab.id ? { ...tb, treeCollapsed: false } : tb))
          : [...prev];
        const lastIdx = base.reduce(
          (acc, tb, idx) => (tb.groupId === effectiveGroupId ? idx : acc),
          -1
        );
        if (lastIdx >= 0) {
          const next = [...base];
          next.splice(lastIdx + 1, 0, created);
          return next;
        }
        return [...base, created];
      });
    } else {
      setTabs((prev) => [
        ...(parentTab
          ? prev.map((tb) => (tb.id === parentTab.id ? { ...tb, treeCollapsed: false } : tb))
          : prev),
        created,
      ]);
    }
    setActiveTabId(created.id);
  };

  const recordClosedTabs = useCallback(
    (closingTabs: BrowserTab[]) => {
      const candidates = closingTabs.filter(
        (tb) => !tb.isIncognito && tb.url !== 'velo://home' && tb.url !== 'velo://history'
      );
      if (candidates.length === 0) return;
      const now = Date.now();
      const entries: ClosedTabEntry[] = candidates.map((tb, idx) => {
        const grp = tb.groupId ? tabGroups.find((g) => g.id === tb.groupId) : undefined;
        return {
          id: makeId('closed') + idx,
          title: tb.title || getTitleForUrl(tb.url),
          url: tb.url,
          closedAt: now,
          groupName: grp?.name,
          groupColor: grp?.color,
        };
      });
      setClosedTabs((prev) => [...entries, ...prev].slice(0, 100));
    },
    [tabGroups]
  );

  const handleCloseTab = (tabId: string) => {
    const closing = tabs.find((tb) => tb.id === tabId);
    if (closing) recordClosedTabs([closing]);
    setBlockedByTab((prev) => {
      if (!prev[tabId]) return prev;
      const copy = { ...prev };
      delete copy[tabId];
      return copy;
    });
    setTabs((prev) => {
      if (prev.length === 1) {
        const fresh = createInitialTab('velo://home', false);
        setActiveTabId(fresh.id);
        setTabGroups([]);
        return [fresh];
      }
      const idx = prev.findIndex((tb) => tb.id === tabId);
      const closedParent = prev[idx]?.parentTabId || null;
      const next = prev
        .filter((tb) => tb.id !== tabId)
        .map((tb) => (tb.parentTabId === tabId ? { ...tb, parentTabId: closedParent } : tb));
      if (tabId === activeTab.id) {
        const fallback = next[Math.max(0, idx - 1)] || next[0];
        setActiveTabId(fallback.id);
      }
      const remainingGroupIds = new Set(next.map((tb) => tb.groupId).filter(Boolean));
      setTabGroups((groups) => groups.filter((g) => remainingGroupIds.has(g.id)));
      return next;
    });
  };

  const handleCloseTabBranch = (rootTabId: string) => {
    const branchIds = new Set<string>([rootTabId]);
    let added = true;
    while (added) {
      added = false;
      for (const tb of tabs) {
        if (tb.parentTabId && branchIds.has(tb.parentTabId) && !branchIds.has(tb.id)) {
          branchIds.add(tb.id);
          added = true;
        }
      }
    }
    const closingList = tabs.filter((tb) => branchIds.has(tb.id));
    if (closingList.length > 0) recordClosedTabs(closingList);

    setBlockedByTab((prev) => {
      const copy = { ...prev };
      branchIds.forEach((id) => delete copy[id]);
      return copy;
    });

    setTabs((prev) => {
      const remaining = prev.filter((tb) => !branchIds.has(tb.id));
      if (remaining.length === 0) {
        const fresh = createInitialTab('velo://home', false);
        setActiveTabId(fresh.id);
        setTabGroups([]);
        return [fresh];
      }
      if (branchIds.has(activeTab.id)) {
        setActiveTabId(remaining[0].id);
      }
      const remainingGroupIds = new Set(remaining.map((tb) => tb.groupId).filter(Boolean));
      setTabGroups((groups) => groups.filter((g) => remainingGroupIds.has(g.id)));
      return remaining;
    });
  };

  const handleReparentTab = (tabId: string, newParentId: string | null) => {
    if (newParentId === tabId) return;
    if (newParentId && isDescendantTab(tabs, newParentId, tabId)) return;
    setTabs((prev) =>
      prev.map((tb) => {
        if (tb.id === tabId) return { ...tb, parentTabId: newParentId };
        if (newParentId && tb.id === newParentId) return { ...tb, treeCollapsed: false };
        return tb;
      })
    );
  };

  const handleToggleTabTreeCollapse = (tabId: string) => {
    setTabs((prev) =>
      prev.map((tb) => (tb.id === tabId ? { ...tb, treeCollapsed: !tb.treeCollapsed } : tb))
    );
  };

  const handleSetAllTabTreesCollapsed = (collapsed: boolean) => {
    setTabs((prev) => prev.map((tb) => ({ ...tb, treeCollapsed: collapsed })));
  };

  const handleIndentTab = (tabId: string) => {
    const target = tabs.find((tb) => tb.id === tabId);
    if (!target) return;
    const siblings = tabs.filter(
      (tb) => (tb.parentTabId || null) === (target.parentTabId || null)
    );
    const idx = siblings.findIndex((tb) => tb.id === tabId);
    if (idx <= 0) return;
    handleReparentTab(tabId, siblings[idx - 1].id);
  };

  const handleOutdentTab = (tabId: string) => {
    const target = tabs.find((tb) => tb.id === tabId);
    if (!target?.parentTabId) return;
    const parent = tabs.find((tb) => tb.id === target.parentTabId);
    handleReparentTab(tabId, parent?.parentTabId || null);
  };

  const handleRestoreClosedTab = (entry: ClosedTabEntry) => {
    let targetGroupId: string | null = null;
    if (entry.groupName) {
      const existingGroup = tabGroups.find((g) => g.name === entry.groupName);
      if (existingGroup) {
        targetGroupId = existingGroup.id;
      } else {
        const restoredGroup: TabGroup = {
          id: makeId('grp'),
          name: entry.groupName,
          color: entry.groupColor || 'blue',
          collapsed: false,
        };
        setTabGroups((prev) => [...prev, restoredGroup]);
        targetGroupId = restoredGroup.id;
      }
    }
    const created: BrowserTab = {
      ...createInitialTab(entry.url, false),
      title: entry.title || getTitleForUrl(entry.url),
      groupId: targetGroupId,
    };
    setTabs((prev) => [...prev, created]);
    setActiveTabId(created.id);
    setClosedTabs((prev) => prev.filter((c) => c.id !== entry.id));
  };

  const handleRestoreSession = (
    sessionTabs: Array<{ title: string; url: string }>,
    sessionName: string,
    color: TabGroupColor = 'blue'
  ) => {
    if (sessionTabs.length === 0) return;
    const restoredGroup: TabGroup = {
      id: makeId('grp'),
      name: sessionName.slice(0, 32),
      color,
      collapsed: false,
    };
    const createdTabs: BrowserTab[] = sessionTabs.slice(0, 12).map((st) => ({
      ...createInitialTab(st.url, false),
      title: st.title || getTitleForUrl(st.url),
      groupId: restoredGroup.id,
    }));
    setTabGroups((prev) => [...prev, restoredGroup]);
    setTabs((prev) => [...prev, ...createdTabs]);
    setActiveTabId(createdTabs[0].id);
  };

  const handleSaveCurrentSession = (name: string) => {
    const researchTabs = tabs.filter(
      (tb) => !tb.isIncognito && tb.url !== 'velo://home' && tb.url !== 'velo://history'
    );
    const sourceTabs = researchTabs.length > 0 ? researchTabs : tabs.filter((tb) => !tb.isIncognito);
    if (sourceTabs.length === 0) return;
    const snapshot: ResearchSessionSnapshot = {
      id: makeId('snap'),
      name,
      createdAt: Date.now(),
      tabs: sourceTabs.map((tb) => {
        const grp = tb.groupId ? tabGroups.find((g) => g.id === tb.groupId) : undefined;
        return {
          title: tb.title,
          url: tb.url,
          groupName: grp?.name,
          groupColor: grp?.color,
        };
      }),
    };
    setSavedSessions((prev) => [snapshot, ...prev].slice(0, 30));
  };

  const handleTogglePinTab = (tabId: string) => {
    setTabs((prev) =>
      prev.map((tb) => (tb.id === tabId ? { ...tb, isPinned: !tb.isPinned } : tb))
    );
  };

  const handleToggleMuteTab = (tabId: string) => {
    setTabs((prev) =>
      prev.map((tb) => (tb.id === tabId ? { ...tb, isMuted: !tb.isMuted } : tb))
    );
  };

  const handleCreateTabGroup = (tabId: string, name: string, color: TabGroupColor) => {
    const newGroup: TabGroup = {
      id: makeId('grp'),
      name: name.trim() || 'Group',
      color,
      collapsed: false,
    };
    setTabGroups((prev) => [...prev, newGroup]);
    setTabs((prev) => prev.map((tb) => (tb.id === tabId ? { ...tb, groupId: newGroup.id } : tb)));
  };

  const handleAssignTabToGroup = (tabId: string, groupId: string | null) => {
    if (!groupId) {
      setTabs((prev) => {
        const next = prev.map((tb) => (tb.id === tabId ? { ...tb, groupId: null } : tb));
        const remaining = new Set(next.map((t) => t.groupId).filter(Boolean));
        setTabGroups((groups) => groups.filter((g) => remaining.has(g.id)));
        return next;
      });
      return;
    }

    setTabGroups((prev) =>
      prev.map((g) => (g.id === groupId ? { ...g, collapsed: false } : g))
    );

    setTabs((prev) => {
      const target = prev.find((tb) => tb.id === tabId);
      if (!target) return prev;
      const without = prev.filter((tb) => tb.id !== tabId);
      const updatedTab = { ...target, groupId };
      const lastIdx = without.reduce((acc, tb, idx) => (tb.groupId === groupId ? idx : acc), -1);
      if (lastIdx >= 0) {
        without.splice(lastIdx + 1, 0, updatedTab);
      } else {
        without.push(updatedTab);
      }
      const remaining = new Set(without.map((t) => t.groupId).filter(Boolean));
      setTabGroups((groups) => groups.filter((g) => remaining.has(g.id)));
      return without;
    });
  };

  const handleToggleGroupCollapse = (groupId: string) => {
    setTabGroups((prev) =>
      prev.map((g) => {
        if (g.id !== groupId) return g;
        const nextCollapsed = !g.collapsed;
        if (nextCollapsed && activeTab.groupId === groupId) {
          const fallback = tabs.find(
            (tb) =>
              tb.groupId !== groupId &&
              (!tb.groupId || !prev.find((gr) => gr.id === tb.groupId)?.collapsed)
          );
          if (fallback) {
            setActiveTabId(fallback.id);
          }
        }
        return { ...g, collapsed: nextCollapsed };
      })
    );
  };

  const handleUpdateTabGroup = (groupId: string, patch: Partial<TabGroup>) => {
    setTabGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, ...patch } : g)));
  };

  const handleUngroupTabs = (groupId: string) => {
    setTabs((prev) => prev.map((tb) => (tb.groupId === groupId ? { ...tb, groupId: null } : tb)));
    setTabGroups((prev) => prev.filter((g) => g.id !== groupId));
  };

  const handleCloseTabGroup = (groupId: string) => {
    const groupClosing = tabs.filter((tb) => tb.groupId === groupId);
    if (groupClosing.length > 0) recordClosedTabs(groupClosing);
    setTabs((prev) => {
      const remaining = prev.filter((tb) => tb.groupId !== groupId);
      if (remaining.length === 0) {
        const fresh = createInitialTab('velo://home', false);
        setActiveTabId(fresh.id);
        setTabGroups([]);
        return [fresh];
      }
      if (activeTab.groupId === groupId) {
        setActiveTabId(remaining[0].id);
      }
      setTabGroups((groups) => groups.filter((g) => g.id !== groupId));
      return remaining;
    });
  };

  const handleBack = () => {
    if (activeTab.historyIndex <= 0) return;
    setBlockedByTab((prev) => ({ ...prev, [activeTab.id]: [] }));
    setTabs((prev) =>
      prev.map((tb) => {
        if (tb.id !== activeTab.id || tb.historyIndex <= 0) return tb;
        const nextIdx = tb.historyIndex - 1;
        const url = tb.historyStack[nextIdx];
        return {
          ...tb,
          historyIndex: nextIdx,
          url,
          title: tb.isIncognito && url === 'velo://home' ? 'Private Tab' : getTitleForUrl(url),
          isLoading: url.startsWith('http'),
        };
      })
    );
  };

  const handleForward = () => {
    if (activeTab.historyIndex >= activeTab.historyStack.length - 1) return;
    setBlockedByTab((prev) => ({ ...prev, [activeTab.id]: [] }));
    setTabs((prev) =>
      prev.map((tb) => {
        if (tb.id !== activeTab.id || tb.historyIndex >= tb.historyStack.length - 1) return tb;
        const nextIdx = tb.historyIndex + 1;
        const url = tb.historyStack[nextIdx];
        return {
          ...tb,
          historyIndex: nextIdx,
          url,
          title: tb.isIncognito && url === 'velo://home' ? 'Private Tab' : getTitleForUrl(url),
          isLoading: url.startsWith('http'),
        };
      })
    );
  };

  const handleRefresh = () => {
    setBlockedByTab((prev) => ({ ...prev, [activeTab.id]: [] }));
    setTabs((prev) =>
      prev.map((tb) =>
        tb.id === activeTab.id
          ? {
              ...tb,
              reloadKey: tb.reloadKey + 1,
              isLoading: tb.url.startsWith('http') || tb.url.startsWith('velo://search?'),
            }
          : tb
      )
    );
  };

  const handleTabLoaded = useCallback((tabId: string, explicitTitle?: string) => {
    setTabs((prev) =>
      prev.map((tb) =>
        tb.id === tabId
          ? { ...tb, isLoading: false, title: explicitTitle || tb.title }
          : tb
      )
    );
  }, []);

  const handleChangeViewMode = (mode: WebViewMode) => {
    setTabs((prev) =>
      prev.map((tb) => (tb.id === activeTab.id ? { ...tb, viewMode: mode } : tb))
    );
  };

  const handleToggleBookmark = () => {
    const exists = bookmarks.find((b) => b.url === activeTab.url);
    if (exists) {
      setBookmarks((prev) => prev.filter((b) => b.id !== exists.id));
    } else {
      const next: BookmarkItem = {
        id: makeId('bm'),
        title: activeTab.title || getDomainFromUrl(activeTab.url),
        url: activeTab.url,
        folder: 'Saved',
        createdAt: Date.now(),
        accentColor: settings.accentColor,
      };
      setBookmarks((prev) => [next, ...prev]);
    }
  };

  const handleUpdateSettings = (patch: Partial<BrowserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleApplyPageStyle = (styleId: PageStyleId) => {
    const cfg = PAGE_STYLE_CONFIGS[styleId];
    setSettings((prev) => ({
      ...prev,
      pageStyle: styleId,
      activeCustomThemeId: null,
      wallpaperId:
        prev.wallpaperId === 'custom-upload' && styleId === 'custom'
          ? 'custom-upload'
          : cfg.defaultWallpaperId,
      accentColor: cfg.defaultAccent,
      wallpaperOverlayOpacity:
        styleId === 'glass' || styleId === 'gaming' ? 0.35 : styleId === 'modern' ? 0.22 : 0.28,
    }));
  };

  const handleApplyCustomTheme = (theme: CustomThemePreset) => {
    setSettings((prev) => ({
      ...prev,
      activeCustomThemeId: theme.id,
      pageStyle: theme.pageStyle,
      accentColor: theme.accentColor,
      secondaryAccentColor: theme.secondaryAccentColor,
      customSurfaceColor: theme.customSurfaceColor,
      customTextColor: theme.customTextColor,
      customIconStyle: theme.customIconStyle,
      wallpaperId: theme.wallpaperId,
      wallpaperOverlayOpacity: theme.wallpaperOverlayOpacity,
      wallpaperBlur: theme.wallpaperBlur,
      searchBarStyle: theme.searchBarStyle,
      fontFamily: theme.fontFamily,
    }));
  };

  const handleUploadWallpaper = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const maxWidth = 1920;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.86);
        const key = `${activeProfileId}_${Date.now()}`;
        await saveUploadedWallpaper(key, compressed);
        setCustomWallpaperUrl(compressed);
        setSettings((prev) => ({
          ...prev,
          customWallpaperKey: key,
          wallpaperId: 'custom-upload',
        }));
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveShortcut = (data: Omit<ShortcutItem, 'id'>, existingId?: string) => {
    if (existingId) {
      setShortcuts((prev) =>
        prev.map((sc) => (sc.id === existingId ? { ...sc, ...data } : sc))
      );
    } else {
      setShortcuts((prev) => [...prev, { id: makeId('sc'), ...data }]);
    }
  };

  const handleStartDownloadUrl = (rawUrl: string, explicitFilename?: string) => {
    const cleanUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const filename = explicitFilename || `${getDomainFromUrl(cleanUrl)}.html`;
    const newId = makeId('dl');
    const item: DownloadItem = {
      id: newId,
      filename,
      url: cleanUrl,
      sizeBytes: 64 * 1024,
      receivedBytes: 8 * 1024,
      status: 'downloading',
      mimeType: 'text/html',
      startedAt: Date.now(),
    };
    setDownloads((prev) => [item, ...prev]);
    setSettings((prev) => ({ ...prev, sidebarOpen: true, sidebarActivePanel: 'downloads' }));

    // Trigger real download from backend & mark completed
    fetch(`/api/download?url=${encodeURIComponent(cleanUrl)}&filename=${encodeURIComponent(filename)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Download failed');
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
        setDownloads((prev) =>
          prev.map((d) =>
            d.id === newId
              ? { ...d, sizeBytes: blob.size, receivedBytes: blob.size, status: 'completed' }
              : d
          )
        );
      })
      .catch(() => {
        setDownloads((prev) =>
          prev.map((d) => (d.id === newId ? { ...d, status: 'failed' } : d))
        );
      });
  };

  const handleTriggerFileDownload = (item: DownloadItem) => {
    const a = document.createElement('a');
    a.href = `/api/download?url=${encodeURIComponent(item.url)}&filename=${encodeURIComponent(
      item.filename
    )}`;
    a.download = item.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleUpdateSitePermission = (domain: string, patch: Partial<SitePermission>) => {
    setSettings((prev) => {
      const existing = prev.sitePermissions[domain] || {
        domain,
        javascript: true,
        popups: false,
        cookies: true,
        location: 'ask',
        camera: 'ask',
        trackerBlocking: prev.blockTrackers,
      };
      return {
        ...prev,
        sitePermissions: {
          ...prev.sitePermissions,
          [domain]: { ...existing, ...patch },
        },
      };
    });
  };

  const handleCreateProfile = (name: string, email: string, role: string) => {
    const newProfile: UserProfile = {
      id: makeId('prof'),
      name,
      email,
      role,
      avatarUrl: '/src/assets/images/avatar_profile_default_1797360939337.jpg',
    };
    setProfiles((prev) => [...prev, newProfile]);
    setActiveProfileId(newProfile.id);
  };

  const handleExportData = () => {
    const payload = {
      profile: activeProfile,
      settings,
      bookmarks,
      shortcuts,
      history,
      notes,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `velo-browser-backup-${activeProfile.id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleResetAll = () => {
    setSettings(DEFAULT_SETTINGS);
    setShortcuts(DEFAULT_SHORTCUTS);
    setBookmarks(DEFAULT_BOOKMARKS);
    setHistory(DEFAULT_HISTORY);
    setDownloads(DEFAULT_DOWNLOADS);
    setNotes(DEFAULT_NOTES);
    setCustomWallpaperUrl(null);
  };

  const handleStopAiStreaming = useCallback(() => {
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    setAiStreaming(false);
  }, []);

  const streamAiCompletion = useCallback(
    async (
      threadId: string,
      assistantMsgId: string,
      requestMessages: Array<{ role: 'user' | 'assistant'; content: string }>,
      pageContext: { pageUrl?: string; pageTitle?: string },
      thinkingLevel: 'low' | 'medium' | 'high'
    ) => {
      if (aiAbortRef.current) {
        aiAbortRef.current.abort();
      }
      const controller = new AbortController();
      aiAbortRef.current = controller;
      setAiStreaming(true);

      const updateAssistant = (updater: (msg: AiChatMessage) => AiChatMessage) => {
        setAiThreads((prev) =>
          prev.map((th) =>
            th.id === threadId
              ? {
                  ...th,
                  updatedAt: Date.now(),
                  messages: th.messages.map((m) => (m.id === assistantMsgId ? updater(m) : m)),
                }
              : th
          )
        );
      };

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            messages: requestMessages,
            pageUrl: pageContext.pageUrl,
            pageTitle: pageContext.pageTitle,
            thinkingLevel,
          }),
        });

        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !res.body || contentType.includes('application/json')) {
          let errMsg = `Request failed (${res.status})`;
          try {
            const data = (await res.json()) as { error?: string };
            if (data?.error) errMsg = data.error;
          } catch {
            // keep default errMsg
          }
          updateAssistant((m) => ({ ...m, error: errMsg }));
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;
            try {
              const evt = JSON.parse(jsonText) as {
                type?: string;
                text?: string;
                error?: string;
              };
              if (evt.type === 'delta' && evt.text) {
                const deltaText = evt.text;
                updateAssistant((m) => ({
                  ...m,
                  content: m.content + deltaText,
                  error: undefined,
                }));
              } else if (evt.type === 'error') {
                updateAssistant((m) => ({
                  ...m,
                  error: evt.error || 'AI response error.',
                }));
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
        updateAssistant((m) => ({
          ...m,
          error: err instanceof Error ? err.message : 'Unable to reach AI service.',
        }));
      } finally {
        if (aiAbortRef.current === controller) {
          aiAbortRef.current = null;
        }
        setAiStreaming(false);
      }
    },
    []
  );

  const handleNewAiThread = useCallback(() => {
    handleStopAiStreaming();
    const created = createDefaultAiThread();
    setAiThreads((prev) => [created, ...prev]);
    setActiveAiThreadId(created.id);
  }, [handleStopAiStreaming]);

  const handleDeleteAiThread = useCallback(
    (threadId: string) => {
      if (activeAiThreadId === threadId) {
        handleStopAiStreaming();
      }
      setAiThreads((prev) => {
        const remaining = prev.filter((th) => th.id !== threadId);
        if (remaining.length === 0) {
          const fallback = createDefaultAiThread();
          setActiveAiThreadId(fallback.id);
          return [fallback];
        }
        if (activeAiThreadId === threadId) {
          setActiveAiThreadId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeAiThreadId, handleStopAiStreaming]
  );

  const handleSendAiMessage = useCallback(
    (
      prompt: string,
      options: { includePageContext: boolean; thinkingLevel: 'low' | 'medium' | 'high' }
    ) => {
      const trimmed = prompt.trim();
      if (!trimmed || aiStreaming) return;

      const targetThread = aiThreads.find((th) => th.id === activeAiThreadId) || aiThreads[0];
      if (!targetThread) return;

      const hasHttpContext =
        options.includePageContext && activeTab && activeTab.url.startsWith('http');
      const userMsg: AiChatMessage = {
        id: makeId('aimsg'),
        role: 'user',
        content: trimmed,
        createdAt: Date.now(),
        ...(hasHttpContext
          ? { pageTitle: activeTab.title || getDomainFromUrl(activeTab.url), pageUrl: activeTab.url }
          : {}),
      };
      const assistantMsgId = makeId('aimsg');
      const assistantMsg: AiChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      const existingCleanMessages = targetThread.messages
        .filter((m) => m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      const nextTitle =
        targetThread.messages.length === 0
          ? trimmed.slice(0, 42) + (trimmed.length > 42 ? '…' : '')
          : targetThread.title;

      setAiThreads((prev) =>
        prev.map((th) =>
          th.id === targetThread.id
            ? {
                ...th,
                title: nextTitle,
                updatedAt: Date.now(),
                messages: [...th.messages, userMsg, assistantMsg],
              }
            : th
        )
      );

      void streamAiCompletion(
        targetThread.id,
        assistantMsgId,
        [...existingCleanMessages, { role: 'user', content: trimmed }],
        hasHttpContext
          ? { pageUrl: activeTab.url, pageTitle: activeTab.title }
          : {},
        options.thinkingLevel
      );
    },
    [aiStreaming, aiThreads, activeAiThreadId, activeTab, streamAiCompletion]
  );

  const handleSearchWithAi = useCallback(
    (prompt: string, target: 'tab' | 'sidebar' = 'tab') => {
      const trimmed = prompt.trim();
      const existing = aiThreads.find((th) => th.id === activeAiThreadId) || aiThreads[0];
      const useFreshThread = !existing || existing.messages.length > 0;
      const targetThread = useFreshThread ? createDefaultAiThread() : existing;

      if (target === 'sidebar') {
        setSettings((prev) => ({ ...prev, sidebarOpen: true, sidebarActivePanel: 'ai' }));
      } else {
        navigateTab(activeTab.id, 'velo://ai', settings.openSearchInNewTab);
      }

      if (!trimmed) {
        if (useFreshThread) {
          setAiThreads((prev) => [targetThread, ...prev]);
          setActiveAiThreadId(targetThread.id);
        }
        return;
      }

      const hasHttpContext = target === 'sidebar' && activeTab.url.startsWith('http');
      const userMsg: AiChatMessage = {
        id: makeId('aimsg'),
        role: 'user',
        content: trimmed,
        createdAt: Date.now(),
        ...(hasHttpContext
          ? { pageTitle: activeTab.title || getDomainFromUrl(activeTab.url), pageUrl: activeTab.url }
          : {}),
      };
      const assistantMsgId = makeId('aimsg');
      const assistantMsg: AiChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };
      const threadWithMessages: AiChatThread = {
        ...targetThread,
        title: trimmed.slice(0, 42) + (trimmed.length > 42 ? '…' : ''),
        updatedAt: Date.now(),
        messages: [userMsg, assistantMsg],
      };

      setAiThreads((prev) =>
        useFreshThread
          ? [threadWithMessages, ...prev]
          : prev.map((th) => (th.id === targetThread.id ? threadWithMessages : th))
      );
      setActiveAiThreadId(targetThread.id);

      void streamAiCompletion(
        targetThread.id,
        assistantMsgId,
        [{ role: 'user', content: trimmed }],
        hasHttpContext ? { pageUrl: activeTab.url, pageTitle: activeTab.title } : {},
        'medium'
      );
    },
    [
      aiThreads,
      activeAiThreadId,
      activeTab,
      settings.openSearchInNewTab,
      navigateTab,
      streamAiCompletion,
    ]
  );

  const handleRetryAiLast = useCallback(
    (thinkingLevel: 'low' | 'medium' | 'high') => {
      if (aiStreaming) return;
      const targetThread = aiThreads.find((th) => th.id === activeAiThreadId) || aiThreads[0];
      if (!targetThread || targetThread.messages.length === 0) return;

      const lastUserIdx = [...targetThread.messages]
        .reverse()
        .findIndex((m) => m.role === 'user');
      if (lastUserIdx < 0) return;
      const actualUserIdx = targetThread.messages.length - 1 - lastUserIdx;
      const lastUserMsg = targetThread.messages[actualUserIdx];
      const baseHistory = targetThread.messages.slice(0, actualUserIdx + 1);
      const assistantMsgId = makeId('aimsg');
      const assistantMsg: AiChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
      };

      setAiThreads((prev) =>
        prev.map((th) =>
          th.id === targetThread.id
            ? {
                ...th,
                updatedAt: Date.now(),
                messages: [...baseHistory, assistantMsg],
              }
            : th
        )
      );

      const cleanHistory = baseHistory
        .filter((m) => m.content.trim().length > 0)
        .map((m) => ({ role: m.role, content: m.content }));

      void streamAiCompletion(
        targetThread.id,
        assistantMsgId,
        cleanHistory,
        lastUserMsg.pageUrl
          ? { pageUrl: lastUserMsg.pageUrl, pageTitle: lastUserMsg.pageTitle }
          : {},
        thinkingLevel
      );
    },
    [aiStreaming, aiThreads, activeAiThreadId, streamAiCompletion]
  );

  const handleRunVideoSearch = useCallback(
    async (
      query: string,
      mode: 'discover' | 'storyboard' | 'photo-motion' | 'multi-image-video' = 'discover',
      imageDataUrl?: string | null,
      imageDataUrls?: string[]
    ) => {
      const trimmed = query.trim();
      const effectiveImage =
        mode === 'photo-motion' ? imageDataUrl || searchReferencePhoto || undefined : undefined;
      const effectiveImages =
        mode === 'multi-image-video'
          ? (imageDataUrls && imageDataUrls.length > 0 ? imageDataUrls : searchReferencePhotos).slice(0, 8)
          : undefined;
      if (!trimmed && !effectiveImage && (!effectiveImages || effectiveImages.length === 0)) return;
      if (videoAbortRef.current) {
        videoAbortRef.current.abort();
      }
      const controller = new AbortController();
      videoAbortRef.current = controller;
      setVideoLoading(true);
      setVideoError(null);

      try {
        const res = await fetch('/api/ai/video-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: trimmed,
            mode,
            imageDataUrl: effectiveImage,
            imageDataUrls: effectiveImages,
          }),
        });
        const data = (await res.json()) as Partial<AiVideoSearchSession> & { error?: string };
        if (!res.ok) {
          setVideoError(data.error || `Video search failed (${res.status})`);
          return;
        }
        const resolvedMode: AiVideoSearchSession['mode'] =
          data.mode === 'storyboard'
            ? 'storyboard'
            : data.mode === 'photo-motion'
            ? 'photo-motion'
            : data.mode === 'multi-image-video'
            ? 'multi-image-video'
            : 'discover';
        setVideoSession({
          id: makeId('vid'),
          query: data.query || trimmed || 'Photo Motion Sequence',
          mode: resolvedMode,
          summary: data.summary || '',
          citations: Array.isArray(data.citations) ? data.citations : [],
          videos: Array.isArray(data.videos) ? data.videos : [],
          scenes: Array.isArray(data.scenes) ? data.scenes : [],
          referencePhotoDataUrl: effectiveImage,
          referencePhotos: effectiveImages,
          aiError: data.aiError,
          createdAt: Date.now(),
        });
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setVideoError(err instanceof Error ? err.message : 'Unable to reach AI video search.');
      } finally {
        if (videoAbortRef.current === controller) {
          videoAbortRef.current = null;
        }
        setVideoLoading(false);
      }
    },
    [searchReferencePhoto, searchReferencePhotos]
  );

  const handleSearchWithVideo = useCallback(
    (
      prompt: string,
      options?: {
        mode?: 'discover' | 'storyboard' | 'photo-motion' | 'multi-image-video';
        imageDataUrl?: string | null;
        imageDataUrls?: string[];
      }
    ) => {
      const trimmed = prompt.trim();
      const mode = options?.mode || 'discover';
      const imageDataUrl = options?.imageDataUrl ?? searchReferencePhoto ?? null;
      const imageDataUrls = options?.imageDataUrls;
      if (imageDataUrls && imageDataUrls.length > 0) {
        setSearchReferencePhotos(imageDataUrls.slice(0, 8));
      } else if (imageDataUrl && mode === 'multi-image-video') {
        setSearchReferencePhotos([imageDataUrl]);
      }
      const params = new URLSearchParams();
      if (trimmed) params.set('q', trimmed);
      if (mode !== 'discover') params.set('mode', mode);
      const qs = params.toString();
      const targetUrl = qs ? `velo://video?${qs}` : 'velo://video';
      navigateTab(activeTab.id, targetUrl, settings.openSearchInNewTab);
      if (mode === 'multi-image-video') {
        const photosToUse =
          imageDataUrls && imageDataUrls.length > 0 ? imageDataUrls : searchReferencePhotos;
        if (photosToUse.length > 0) {
          void handleRunVideoSearch(
            trimmed || `Cinematic animated story (${photosToUse.length} photos)`,
            'multi-image-video',
            null,
            photosToUse
          );
        }
      } else if (mode === 'photo-motion') {
        if (imageDataUrl) {
          void handleRunVideoSearch(
            trimmed || 'Animate this photo with smooth cinematic camera motion',
            'photo-motion',
            imageDataUrl
          );
        }
      } else if (trimmed) {
        void handleRunVideoSearch(trimmed, mode, null);
      }
    },
    [
      activeTab.id,
      settings.openSearchInNewTab,
      navigateTab,
      handleRunVideoSearch,
      searchReferencePhoto,
      searchReferencePhotos,
    ]
  );

  const handleRunPhotoSearch = useCallback(
    async (query: string, imageDataUrl?: string | null) => {
      const trimmed = query.trim();
      const effectiveImage = imageDataUrl || undefined;
      if (!trimmed && !effectiveImage) return;
      if (photoAbortRef.current) {
        photoAbortRef.current.abort();
      }
      const controller = new AbortController();
      photoAbortRef.current = controller;
      setPhotoLoading(true);
      setPhotoError(null);

      try {
        const res = await fetch('/api/ai/photo-search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ query: trimmed, imageDataUrl: effectiveImage }),
        });
        const data = (await res.json()) as Partial<AiPhotoSearchSession> & { error?: string };
        if (!res.ok) {
          setPhotoError(data.error || `Photo search failed (${res.status})`);
          return;
        }
        setPhotoSession({
          id: makeId('pho'),
          query: data.query || trimmed || 'Uploaded Photo Analysis',
          hasUploadedPhoto: Boolean(data.hasUploadedPhoto || effectiveImage),
          uploadedPhotoDataUrl: effectiveImage,
          aiBrief: data.aiBrief || '',
          promptSuggestions: Array.isArray(data.promptSuggestions) ? data.promptSuggestions : [],
          photos: Array.isArray(data.photos) ? data.photos : [],
          aiError: data.aiError,
          createdAt: Date.now(),
        });
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setPhotoError(err instanceof Error ? err.message : 'Unable to reach Photo AI service.');
      } finally {
        if (photoAbortRef.current === controller) {
          photoAbortRef.current = null;
        }
        setPhotoLoading(false);
      }
    },
    []
  );

  const handleSearchWithPhoto = useCallback(
    (prompt: string, imageDataUrl?: string | null) => {
      const trimmed = prompt.trim();
      if (imageDataUrl) {
        setSearchReferencePhotos([imageDataUrl]);
      }
      const targetUrl = trimmed
        ? `velo://photo?q=${encodeURIComponent(trimmed)}`
        : 'velo://photo';
      navigateTab(activeTab.id, targetUrl, settings.openSearchInNewTab);
      if (trimmed || imageDataUrl) {
        void handleRunPhotoSearch(trimmed, imageDataUrl);
      }
    },
    [activeTab.id, settings.openSearchInNewTab, navigateTab, handleRunPhotoSearch]
  );

  const activeTabBlockedEntries = blockedByTab[activeTab.id] || [];
  const totalBlockedCount = blockedStats.ads + blockedStats.trackers + blockedStats.malicious;
  const openResearchTabCount = tabs.filter(
    (tb) => !tb.isIncognito && tb.url !== 'velo://home' && tb.url !== 'velo://history'
  ).length;

  const fontSizeClass =
    settings.fontSize === 'small'
      ? 'text-[13px]'
      : settings.fontSize === 'large'
      ? 'text-[16px]'
      : 'text-[14px]';

  return (
    <div
      className={`h-screen w-screen overflow-hidden flex flex-col ${fontSizeClass}`}
      style={{ fontFamily: FONT_FAMILIES[settings.fontFamily].css }}
    >
      <TopChrome
        tabs={tabs}
        tabGroups={tabGroups}
        activeTab={activeTab}
        settings={settings}
        bookmarks={bookmarks}
        history={history}
        downloads={downloads}
        activeProfile={activeProfile}
        tabBlockedCount={activeTabBlockedEntries.length}
        totalBlockedCount={totalBlockedCount}
        closedTabsCount={closedTabs.length}
        t={t}
        onSelectTab={handleSelectTab}
        onNewTab={(incognito, url) => handleNewTab(incognito, url)}
        onNewTabInGroup={(groupId) => handleNewTab(false, 'velo://home', groupId)}
        onCloseTab={handleCloseTab}
        onReopenLastClosedTab={() => {
          if (closedTabs[0]) handleRestoreClosedTab(closedTabs[0]);
        }}
        onOpenHistoryTimeline={() => navigateTab(activeTab.id, 'velo://history')}
        onTogglePinTab={handleTogglePinTab}
        onToggleMuteTab={handleToggleMuteTab}
        onFreezeTab={handleFreezeTab}
        onWakeTab={handleWakeTab}
        onFreezeInactiveTabs={handleFreezeInactiveTabs}
        onWakeAllTabs={handleWakeAllTabs}
        onToggleAutoFreeze={(enabled) => handleUpdateSettings({ autoFreezeTabs: enabled })}
        onChangeAutoFreezeMinutes={(minutes) => handleUpdateSettings({ autoFreezeMinutes: minutes })}
        onToggleNeverFreezeDomain={handleToggleNeverFreezeDomain}
        onCreateTabGroup={handleCreateTabGroup}
        onAssignTabToGroup={handleAssignTabToGroup}
        onToggleGroupCollapse={handleToggleGroupCollapse}
        onUpdateTabGroup={handleUpdateTabGroup}
        onUngroupTabs={handleUngroupTabs}
        onCloseTabGroup={handleCloseTabGroup}
        onBack={handleBack}
        onForward={handleForward}
        onRefresh={handleRefresh}
        onHome={() => navigateTab(activeTab.id, 'velo://home')}
        onNavigateInput={(val) => navigateTab(activeTab.id, val)}
        onUpdateSettings={handleUpdateSettings}
        searchReferencePhoto={searchReferencePhoto}
        searchReferencePhotos={searchReferencePhotos}
        onChangeSearchReferencePhoto={handleChangeSearchReferencePhoto}
        onChangeSearchReferencePhotos={setSearchReferencePhotos}
        onSearchWithAi={(q) =>
          handleSearchWithAi(q, activeTab.url.startsWith('http') ? 'sidebar' : 'tab')
        }
        onSearchWithVideo={handleSearchWithVideo}
        onSearchWithPhoto={handleSearchWithPhoto}
        onToggleBookmark={handleToggleBookmark}
        onChangeViewMode={handleChangeViewMode}
        onToggleSidebar={() => handleUpdateSettings({ sidebarOpen: !settings.sidebarOpen })}
        onToggleTabTreeSidebar={() => {
          if (settings.sidebarOpen && settings.sidebarActivePanel === 'tabs') {
            handleUpdateSettings({ sidebarOpen: false });
          } else {
            handleUpdateSettings({ sidebarOpen: true, sidebarActivePanel: 'tabs' });
          }
        }}
        onToggleAiChatSidebar={() => {
          if (settings.sidebarOpen && settings.sidebarActivePanel === 'ai') {
            handleUpdateSettings({ sidebarOpen: false });
          } else {
            handleUpdateSettings({ sidebarOpen: true, sidebarActivePanel: 'ai' });
          }
        }}
        onOpenCustomize={() => setCustomizeOpen(true)}
        onOpenPrivacyPopover={(anchor = 'left') => {
          setPrivacyAnchor(anchor);
          setPrivacyOpen(true);
        }}
        onOpenProfileModal={() => setProfileModalOpen(true)}
        onOpenDownloadsPanel={() =>
          handleUpdateSettings({ sidebarOpen: true, sidebarActivePanel: 'downloads' })
        }
        onOpenSettings={() => navigateTab(activeTab.id, 'velo://settings')}
      />

      {/* Main Browser Workspace: Sidebar + Active Tab Viewport */}
      <div
        className={`flex-1 min-h-0 flex relative ${
          settings.sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'
        }`}
      >
        {settings.sidebarOpen && (
          <BrowserSidebar
            settings={settings}
            tabs={tabs}
            tabGroups={tabGroups}
            activeTabId={activeTab.id}
            bookmarks={bookmarks}
            history={history}
            closedTabs={closedTabs}
            downloads={downloads}
            notes={notes}
            t={t}
            onUpdateSettings={handleUpdateSettings}
            onSelectTab={handleSelectTab}
            onNewRootTab={() => handleNewTab(false, 'velo://home', null, null)}
            onNewChildTab={(parentTabId) => {
              const parent = tabs.find((tb) => tb.id === parentTabId);
              handleNewTab(Boolean(parent?.isIncognito), 'velo://home', parent?.groupId, parentTabId);
            }}
            onCloseTab={handleCloseTab}
            onCloseTabBranch={handleCloseTabBranch}
            onToggleMuteTab={handleToggleMuteTab}
            onFreezeTab={handleFreezeTab}
            onWakeTab={handleWakeTab}
            onFreezeInactiveTabs={handleFreezeInactiveTabs}
            onToggleTabTreeCollapse={handleToggleTabTreeCollapse}
            onSetAllTabTreesCollapsed={handleSetAllTabTreesCollapsed}
            onReparentTab={handleReparentTab}
            onIndentTab={handleIndentTab}
            onOutdentTab={handleOutdentTab}
            onNavigate={(url, newTab) => navigateTab(activeTab.id, url, newTab)}
            onRestoreClosedTab={handleRestoreClosedTab}
            onDeleteBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
            onDeleteHistoryItem={(id) => setHistory((prev) => prev.filter((h) => h.id !== id))}
            onClearHistory={() => setHistory([])}
            onToggleDownloadPause={(id) =>
              setDownloads((prev) =>
                prev.map((d) =>
                  d.id === id
                    ? { ...d, status: d.status === 'paused' ? 'downloading' : 'paused' }
                    : d
                )
              )
            }
            onRemoveDownload={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
            onClearDownloads={() =>
              setDownloads((prev) => prev.filter((d) => d.status === 'downloading'))
            }
            onTriggerFileDownload={handleTriggerFileDownload}
            onAddNote={(title, content) =>
              setNotes((prev) => [{ id: makeId('note'), title, content, updatedAt: Date.now() }, ...prev])
            }
            onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
            aiThreads={aiThreads}
            activeAiThreadId={activeAiThreadId || aiThreads[0]?.id || ''}
            aiStreaming={aiStreaming}
            activePageTitle={activeTab.title}
            activePageUrl={activeTab.url}
            onSelectAiThread={setActiveAiThreadId}
            onNewAiThread={handleNewAiThread}
            onDeleteAiThread={handleDeleteAiThread}
            onSendAiMessage={handleSendAiMessage}
            onStopAiStreaming={handleStopAiStreaming}
            onRetryAiLast={handleRetryAiLast}
            onClose={() => handleUpdateSettings({ sidebarOpen: false })}
          />
        )}

        <main className="flex-1 min-w-0 min-h-0 relative">
          <WebViewport
            tab={activeTab}
            tabs={tabs}
            settings={settings}
            customWallpaperUrl={customWallpaperUrl}
            shortcuts={shortcuts}
            bookmarks={bookmarks}
            history={history}
            closedTabs={closedTabs}
            savedSessions={savedSessions}
            openResearchTabCount={openResearchTabCount}
            downloads={downloads}
            notes={notes}
            profiles={profiles}
            activeProfile={activeProfile}
            tabBlockedCount={activeTabBlockedEntries.length}
            t={t}
            onNavigate={(input, newTab) => navigateTab(activeTab.id, input, newTab)}
            onChangeViewMode={handleChangeViewMode}
            onToggleMuteTab={handleToggleMuteTab}
            onFreezeTab={handleFreezeTab}
            onWakeTab={handleWakeTab}
            onToggleNeverFreezeDomain={handleToggleNeverFreezeDomain}
            onFreezeInactiveTabs={handleFreezeInactiveTabs}
            onWakeAllTabs={handleWakeAllTabs}
            onOpenPrivacyPopover={() => {
              setPrivacyAnchor('left');
              setPrivacyOpen(true);
            }}
            onTabLoaded={handleTabLoaded}
            onUpdateSettings={handleUpdateSettings}
            onApplyPageStyle={handleApplyPageStyle}
            onUploadWallpaper={handleUploadWallpaper}
            onOpenCustomize={() => setCustomizeOpen(true)}
            onOpenAddShortcut={() => setShortcutModalItem(null)}
            onEditShortcut={(sc) => setShortcutModalItem(sc)}
            onDeleteShortcut={(id) => setShortcuts((prev) => prev.filter((s) => s.id !== id))}
            onAddNote={(title, content, color) =>
              setNotes((prev) => [
                { id: makeId('note'), title, content, color: color || 'amber', updatedAt: Date.now() },
                ...prev,
              ])
            }
            onUpdateNote={(id, patch) =>
              setNotes((prev) =>
                prev.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n))
              )
            }
            onDeleteNote={(id) => setNotes((prev) => prev.filter((n) => n.id !== id))}
            onDeleteBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
            onDeleteHistoryItem={(id) => setHistory((prev) => prev.filter((h) => h.id !== id))}
            onClearHistory={() => setHistory([])}
            onRestoreClosedTab={handleRestoreClosedTab}
            onRestoreSession={handleRestoreSession}
            onSaveCurrentSession={handleSaveCurrentSession}
            onDeleteSavedSession={(id) =>
              setSavedSessions((prev) => prev.filter((s) => s.id !== id))
            }
            onDeleteClosedTab={(id) => setClosedTabs((prev) => prev.filter((c) => c.id !== id))}
            onClearClosedTabs={() => setClosedTabs([])}
            onStartDownloadUrl={handleStartDownloadUrl}
            onToggleDownloadPause={(id) =>
              setDownloads((prev) =>
                prev.map((d) =>
                  d.id === id
                    ? { ...d, status: d.status === 'paused' ? 'downloading' : 'paused' }
                    : d
                )
              )
            }
            onRemoveDownload={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
            onClearDownloads={() =>
              setDownloads((prev) => prev.filter((d) => d.status === 'downloading'))
            }
            onTriggerFileDownload={handleTriggerFileDownload}
            onUpdateProfile={(id, patch) =>
              setProfiles((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
            }
            onSelectProfile={setActiveProfileId}
            onCreateProfile={handleCreateProfile}
            onClearSitePermissions={() => handleUpdateSettings({ sitePermissions: {} })}
            onExportData={handleExportData}
            onResetAll={handleResetAll}
            aiThreads={aiThreads}
            activeAiThreadId={activeAiThreadId || aiThreads[0]?.id || ''}
            aiStreaming={aiStreaming}
            onSelectAiThread={setActiveAiThreadId}
            onNewAiThread={handleNewAiThread}
            onDeleteAiThread={handleDeleteAiThread}
            onSendAiMessage={handleSendAiMessage}
            onStopAiStreaming={handleStopAiStreaming}
            onRetryAiLast={handleRetryAiLast}
            onSearchWithAi={(q) => handleSearchWithAi(q, 'tab')}
            onOpenAiSidebar={() =>
              handleUpdateSettings({ sidebarOpen: true, sidebarActivePanel: 'ai' })
            }
            videoSession={videoSession}
            videoLoading={videoLoading}
            videoError={videoError}
            searchReferencePhoto={searchReferencePhoto}
            searchReferencePhotos={searchReferencePhotos}
            onChangeSearchReferencePhoto={handleChangeSearchReferencePhoto}
            onChangeSearchReferencePhotos={setSearchReferencePhotos}
            onRunVideoSearch={handleRunVideoSearch}
            onSearchWithVideo={handleSearchWithVideo}
            photoSession={photoSession}
            photoLoading={photoLoading}
            photoError={photoError}
            onRunPhotoSearch={handleRunPhotoSearch}
            onSearchWithPhoto={handleSearchWithPhoto}
          />
        </main>
      </div>

      {/* Overlays & Modals */}
      {customizeOpen && (
        <CustomizeDrawer
          settings={settings}
          customWallpaperUrl={customWallpaperUrl}
          onUpdateSettings={handleUpdateSettings}
          onApplyPageStyle={handleApplyPageStyle}
          onApplyCustomTheme={handleApplyCustomTheme}
          onUploadWallpaper={handleUploadWallpaper}
          onResetHomepage={() =>
            handleUpdateSettings({
              pageStyle: DEFAULT_SETTINGS.pageStyle,
              activeCustomThemeId: null,
              accentColor: DEFAULT_SETTINGS.accentColor,
              secondaryAccentColor: DEFAULT_SETTINGS.secondaryAccentColor,
              customSurfaceColor: DEFAULT_SETTINGS.customSurfaceColor,
              customTextColor: DEFAULT_SETTINGS.customTextColor,
              customIconStyle: DEFAULT_SETTINGS.customIconStyle,
              wallpaperId: DEFAULT_SETTINGS.wallpaperId,
              wallpaperOverlayOpacity: DEFAULT_SETTINGS.wallpaperOverlayOpacity,
              wallpaperBlur: DEFAULT_SETTINGS.wallpaperBlur,
              homepageElementsOrder: DEFAULT_SETTINGS.homepageElementsOrder,
              hiddenHomepageElements: DEFAULT_SETTINGS.hiddenHomepageElements,
              shortcutsLayout: DEFAULT_SETTINGS.shortcutsLayout,
              shortcutsColumns: DEFAULT_SETTINGS.shortcutsColumns,
              searchBarStyle: DEFAULT_SETTINGS.searchBarStyle,
              fontFamily: DEFAULT_SETTINGS.fontFamily,
            })
          }
          onClose={() => setCustomizeOpen(false)}
        />
      )}

      {privacyOpen && (
        <SitePrivacyPopover
          url={activeTab.url}
          viewMode={activeTab.viewMode}
          isIncognito={activeTab.isIncognito}
          settings={settings}
          tabBlockedEntries={activeTabBlockedEntries}
          blockedStats={blockedStats}
          anchor={privacyAnchor}
          onToggleGlobalAdblock={(enabled) => {
            if (!enabled && activeTab.url.startsWith('http')) {
              setBlockedByTab((prev) => ({ ...prev, [activeTab.id]: [] }));
            }
            handleUpdateSettings({ blockTrackers: enabled });
          }}
          onUpdateSitePermission={(domain, patch) => {
            if (patch.trackerBlocking === false && getDomainFromUrl(activeTab.url) === domain) {
              setBlockedByTab((prev) => ({ ...prev, [activeTab.id]: [] }));
            }
            handleUpdateSitePermission(domain, patch);
          }}
          onSwitchToProxy={() => handleChangeViewMode('proxy')}
          onRefreshPage={handleRefresh}
          onResetBlockedStats={() => {
            setBlockedStats(DEFAULT_BLOCKED_STATS);
            setBlockedByTab((prev) => ({ ...prev, [activeTab.id]: [] }));
          }}
          onClearSiteData={(domain) => {
            setHistory((prev) => prev.filter((h) => getDomainFromUrl(h.url) !== domain));
            setSettings((prev) => {
              const copy = { ...prev.sitePermissions };
              delete copy[domain];
              return { ...prev, sitePermissions: copy };
            });
          }}
          onOpenSettings={() => navigateTab(activeTab.id, 'velo://settings')}
          onClose={() => setPrivacyOpen(false)}
        />
      )}

      {profileModalOpen && (
        <ProfileModal
          profiles={profiles}
          activeProfileId={activeProfileId}
          onSelectProfile={setActiveProfileId}
          onCreateProfile={handleCreateProfile}
          onOpenAccountSettings={() => navigateTab(activeTab.id, 'velo://settings')}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      {shortcutModalItem !== undefined && (
        <ShortcutModal
          initial={shortcutModalItem}
          onSave={handleSaveShortcut}
          onClose={() => setShortcutModalItem(undefined)}
        />
      )}
    </div>
  );
}
