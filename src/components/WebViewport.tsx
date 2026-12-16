import {
  BookOpen,
  Bot,
  Download,
  ExternalLink,
  Globe,
  Pause,
  Play,
  Search,
  Shield,
  Snowflake,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { TranslationBundle } from '../data/i18n';
import { PAGE_STYLE_CONFIGS, SEARCH_ENGINES } from '../data/presets';
import {
  AiChatThread,
  AiPhotoSearchSession,
  AiVideoSearchSession,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  ClosedTabEntry,
  DownloadItem,
  HistoryEntry,
  PageStyleId,
  ReaderArticle,
  ReadingNote,
  ResearchSessionSnapshot,
  SearchResultItem,
  ShortcutItem,
  StickyNoteColor,
  TabGroupColor,
  UserProfile,
  WebViewMode,
} from '../types/browser';
import { isSettingsDark } from '../utils/color';
import { formatBytes, getDomainFromUrl } from '../utils/storage';
import { AiChatView } from './AiChatView';
import { AiPhotoView } from './AiPhotoView';
import { AiVideoView } from './AiVideoView';
import { HistoryTimelineView } from './HistoryTimelineView';
import { HomepageView } from './HomepageView';
import { SettingsDashboard } from './SettingsDashboard';

interface WebViewportProps {
  tab: BrowserTab;
  tabs: BrowserTab[];
  settings: BrowserSettings;
  customWallpaperUrl: string | null;
  shortcuts: ShortcutItem[];
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  closedTabs: ClosedTabEntry[];
  savedSessions: ResearchSessionSnapshot[];
  openResearchTabCount: number;
  downloads: DownloadItem[];
  notes: ReadingNote[];
  profiles: UserProfile[];
  activeProfile: UserProfile;
  tabBlockedCount: number;
  t: TranslationBundle;
  onNavigate: (input: string, newTab?: boolean) => void;
  onChangeViewMode: (mode: WebViewMode) => void;
  onToggleMuteTab: (tabId: string) => void;
  onFreezeTab: (tabId: string) => void;
  onWakeTab: (tabId: string) => void;
  onToggleNeverFreezeDomain: (domain: string) => void;
  onFreezeInactiveTabs: () => void;
  onWakeAllTabs: () => void;
  onOpenPrivacyPopover: () => void;
  onTabLoaded: (tabId: string, title?: string) => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onApplyPageStyle: (styleId: PageStyleId) => void;
  onUploadWallpaper: (file: File) => void;
  onOpenCustomize: () => void;
  onOpenAddShortcut: () => void;
  onEditShortcut: (item: ShortcutItem) => void;
  onDeleteShortcut: (id: string) => void;
  onAddNote: (title: string, content: string, color?: StickyNoteColor) => void;
  onUpdateNote: (id: string, patch: Partial<ReadingNote>) => void;
  onDeleteNote: (id: string) => void;
  onDeleteBookmark: (id: string) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onRestoreClosedTab: (entry: ClosedTabEntry) => void;
  onRestoreSession: (
    tabs: Array<{ title: string; url: string }>,
    sessionName: string,
    color?: TabGroupColor
  ) => void;
  onSaveCurrentSession: (name: string) => void;
  onDeleteSavedSession: (id: string) => void;
  onDeleteClosedTab: (id: string) => void;
  onClearClosedTabs: () => void;
  onStartDownloadUrl: (url: string, filename?: string) => void;
  onToggleDownloadPause: (id: string) => void;
  onRemoveDownload: (id: string) => void;
  onClearDownloads: () => void;
  onTriggerFileDownload: (item: DownloadItem) => void;
  onUpdateProfile: (profileId: string, patch: Partial<UserProfile>) => void;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (name: string, email: string, role: string) => void;
  onClearSitePermissions: () => void;
  onExportData: () => void;
  onResetAll: () => void;
  aiThreads: AiChatThread[];
  activeAiThreadId: string;
  aiStreaming: boolean;
  onSelectAiThread: (threadId: string) => void;
  onNewAiThread: () => void;
  onDeleteAiThread: (threadId: string) => void;
  onSendAiMessage: (
    prompt: string,
    options: { includePageContext: boolean; thinkingLevel: 'low' | 'medium' | 'high' }
  ) => void;
  onStopAiStreaming: () => void;
  onRetryAiLast: (thinkingLevel: 'low' | 'medium' | 'high') => void;
  onSearchWithAi: (prompt: string) => void;
  onOpenAiSidebar: () => void;
  videoSession: AiVideoSearchSession | null;
  videoLoading: boolean;
  videoError: string | null;
  searchReferencePhoto: string | null;
  searchReferencePhotos: string[];
  onChangeSearchReferencePhoto: (dataUrl: string | null) => void;
  onChangeSearchReferencePhotos: (photos: string[]) => void;
  onRunVideoSearch: (
    query: string,
    mode: 'discover' | 'storyboard' | 'photo-motion' | 'multi-image-video',
    imageDataUrl?: string | null,
    imageDataUrls?: string[]
  ) => void;
  onSearchWithVideo: (
    prompt: string,
    options?: {
      mode?: 'discover' | 'storyboard' | 'photo-motion' | 'multi-image-video';
      imageDataUrl?: string | null;
      imageDataUrls?: string[];
    }
  ) => void;
  photoSession: AiPhotoSearchSession | null;
  photoLoading: boolean;
  photoError: string | null;
  onRunPhotoSearch: (query: string, imageDataUrl?: string | null) => void;
  onSearchWithPhoto: (prompt: string, imageDataUrl?: string | null) => void;
}

export const WebViewport: React.FC<WebViewportProps> = ({
  tab,
  tabs,
  settings,
  customWallpaperUrl,
  shortcuts,
  bookmarks,
  history,
  closedTabs,
  savedSessions,
  openResearchTabCount,
  downloads,
  notes,
  profiles,
  activeProfile,
  tabBlockedCount,
  t,
  onNavigate,
  onChangeViewMode,
  onToggleMuteTab,
  onFreezeTab,
  onWakeTab,
  onToggleNeverFreezeDomain,
  onFreezeInactiveTabs,
  onWakeAllTabs,
  onOpenPrivacyPopover,
  onTabLoaded,
  onUpdateSettings,
  onApplyPageStyle,
  onUploadWallpaper,
  onOpenCustomize,
  onOpenAddShortcut,
  onEditShortcut,
  onDeleteShortcut,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onDeleteBookmark,
  onDeleteHistoryItem,
  onClearHistory,
  onRestoreClosedTab,
  onRestoreSession,
  onSaveCurrentSession,
  onDeleteSavedSession,
  onDeleteClosedTab,
  onClearClosedTabs,
  onStartDownloadUrl,
  onToggleDownloadPause,
  onRemoveDownload,
  onClearDownloads,
  onTriggerFileDownload,
  onUpdateProfile,
  onSelectProfile,
  onCreateProfile,
  onClearSitePermissions,
  onExportData,
  onResetAll,
  aiThreads,
  activeAiThreadId,
  aiStreaming,
  onSelectAiThread,
  onNewAiThread,
  onDeleteAiThread,
  onSendAiMessage,
  onStopAiStreaming,
  onRetryAiLast,
  onSearchWithAi,
  onOpenAiSidebar,
  videoSession,
  videoLoading,
  videoError,
  searchReferencePhoto,
  searchReferencePhotos,
  onChangeSearchReferencePhoto,
  onChangeSearchReferencePhotos,
  onRunVideoSearch,
  onSearchWithVideo,
  photoSession,
  photoLoading,
  photoError,
  onRunPhotoSearch,
  onSearchWithPhoto,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [readerData, setReaderData] = useState<ReaderArticle | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState<string | null>(null);
  const [newDownloadUrl, setNewDownloadUrl] = useState('');

  const domain = getDomainFromUrl(tab.url);
  const sitePerm = settings.sitePermissions[domain];
  const adblockEnabled = sitePerm ? sitePerm.trackerBlocking : settings.blockTrackers;

  useEffect(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { target: 'velo-proxy', type: 'setMuted', muted: tab.isMuted },
        '*'
      );
      iframeRef.current?.contentWindow?.postMessage(
        { target: 'velo-proxy', type: 'setAdblock', enabled: adblockEnabled },
        '*'
      );
    } catch {
      // cross-origin direct frame
    }
  }, [tab.isMuted, adblockEnabled, tab.url, tab.reloadKey]);

  const styleCfg = PAGE_STYLE_CONFIGS[settings.pageStyle];
  const isDark = tab.isIncognito || isSettingsDark(settings);

  const isSearchPage = tab.url.startsWith('velo://search?');
  const searchQuery = isSearchPage
    ? new URLSearchParams(tab.url.split('?')[1] || '').get('q') || ''
    : '';

  // Live search via server /api/search
  useEffect(() => {
    if (!isSearchPage || !searchQuery) return;
    let cancelled = false;
    setSearchLoading(true);
    fetch(`/api/search?q=${encodeURIComponent(searchQuery)}&engine=${settings.searchEngine}`)
      .then((r) => r.json())
      .then((data: { results?: SearchResultItem[] }) => {
        if (!cancelled) {
          setSearchResults(data.results || []);
          setSearchLoading(false);
          onTabLoaded(tab.id, `${searchQuery} — Search`);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSearchResults([]);
          setSearchLoading(false);
          onTabLoaded(tab.id, `${searchQuery} — Search`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isSearchPage, searchQuery, settings.searchEngine, tab.id, tab.reloadKey]);

  // Reader View extraction
  useEffect(() => {
    if (tab.viewMode !== 'reader' || tab.url.startsWith('velo://')) {
      setReaderData(null);
      setReaderError(null);
      return;
    }
    let cancelled = false;
    setReaderLoading(true);
    setReaderError(null);
    fetch(`/api/reader?url=${encodeURIComponent(tab.url)}`)
      .then((r) => r.json())
      .then((data: ReaderArticle & { error?: string }) => {
        if (cancelled) return;
        if (data.error) {
          setReaderError(data.error);
          setReaderData(null);
        } else {
          setReaderData(data);
          onTabLoaded(tab.id, data.title);
        }
        setReaderLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setReaderError('Failed to extract article content for Reader View.');
          setReaderLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [tab.viewMode, tab.url, tab.id, tab.reloadKey]);

  const isNeverFrozen = Boolean(domain && settings.neverFreezeDomains.includes(domain));
  const savedMb = tab.estimatedMemoryMb || 90;

  if (tab.isFrozen) {
    const frozenSinceText = tab.frozenAt
      ? (() => {
          const secs = Math.max(1, Math.floor((Date.now() - tab.frozenAt) / 1000));
          if (secs < 60) return `${secs}s ago`;
          const mins = Math.floor(secs / 60);
          if (mins < 60) return `${mins}m ago`;
          return `${Math.floor(mins / 60)}h ago`;
        })()
      : 'just now';

    return (
      <div
        className={`w-full h-full flex items-center justify-center p-6 ${
          isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-900'
        }`}
      >
        <div
          className={`w-full max-w-lg rounded-2xl border p-8 space-y-6 ${
            isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                isDark ? 'bg-sky-500/15 text-sky-400' : 'bg-sky-50 text-sky-600'
              }`}
            >
              <Snowflake className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-medium text-sky-500">Tab Suspended</div>
              <h1 className="text-xl font-semibold tracking-tight truncate">{tab.title}</h1>
              <p className="text-xs opacity-60 truncate">{tab.url}</p>
            </div>
          </div>

          <div
            className={`grid grid-cols-3 gap-4 py-4 border-y ${
              isDark ? 'border-zinc-800' : 'border-slate-200'
            }`}
          >
            <div>
              <div className="text-[11px] opacity-60">RAM Freed</div>
              <div className="text-base font-semibold font-mono tabular-nums mt-0.5">
                ~{savedMb} MB
              </div>
            </div>
            <div>
              <div className="text-[11px] opacity-60">Background CPU</div>
              <div className="text-base font-semibold font-mono tabular-nums mt-0.5">0%</div>
            </div>
            <div>
              <div className="text-[11px] opacity-60">Frozen</div>
              <div className="text-base font-semibold tabular-nums mt-0.5">{frozenSinceText}</div>
            </div>
          </div>

          <p className="text-xs opacity-70 leading-relaxed">
            This tab is hibernated to reduce memory and battery usage. Its browsing position and
            group membership are preserved.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onWakeTab(tab.id)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Wake &amp; Reload Tab</span>
            </button>

            {tab.url.startsWith('http') && domain && (
              <button
                type="button"
                onClick={() => {
                  if (!isNeverFrozen) onToggleNeverFreezeDomain(domain);
                  onWakeTab(tab.id);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-current/15 text-xs font-medium hover:bg-current/5 transition-colors whitespace-nowrap shrink-0"
              >
                <Shield className="w-3.5 h-3.5 opacity-70" />
                <span>Always Keep {domain} Active</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('velo://settings')}
              className="ml-auto text-xs opacity-65 hover:opacity-100 hover:underline whitespace-nowrap shrink-0"
            >
              Suspension Settings
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (tab.url === 'velo://home') {
    return (
      <HomepageView
        isIncognito={tab.isIncognito}
        settings={settings}
        customWallpaperUrl={customWallpaperUrl}
        shortcuts={shortcuts}
        bookmarks={bookmarks}
        history={history}
        notes={notes}
        activeProfile={activeProfile}
        t={t}
        searchReferencePhoto={searchReferencePhoto}
        searchReferencePhotos={searchReferencePhotos}
        onChangeSearchReferencePhoto={onChangeSearchReferencePhoto}
        onChangeSearchReferencePhotos={onChangeSearchReferencePhotos}
        onNavigate={onNavigate}
        onSearchWithAi={onSearchWithAi}
        onSearchWithVideo={onSearchWithVideo}
        onSearchWithPhoto={onSearchWithPhoto}
        onUpdateSettings={onUpdateSettings}
        onApplyPageStyle={onApplyPageStyle}
        onOpenCustomize={onOpenCustomize}
        onOpenAddShortcut={onOpenAddShortcut}
        onEditShortcut={onEditShortcut}
        onDeleteShortcut={onDeleteShortcut}
        onAddNote={onAddNote}
        onUpdateNote={onUpdateNote}
        onDeleteNote={onDeleteNote}
      />
    );
  }

  if (tab.url === 'velo://settings') {
    return (
      <SettingsDashboard
        settings={settings}
        tabs={tabs}
        customWallpaperUrl={customWallpaperUrl}
        profiles={profiles}
        activeProfile={activeProfile}
        onUpdateSettings={onUpdateSettings}
        onFreezeInactiveTabs={onFreezeInactiveTabs}
        onWakeAllTabs={onWakeAllTabs}
        onApplyPageStyle={onApplyPageStyle}
        onUploadWallpaper={onUploadWallpaper}
        onUpdateProfile={onUpdateProfile}
        onSelectProfile={onSelectProfile}
        onCreateProfile={onCreateProfile}
        onClearHistory={onClearHistory}
        onClearDownloads={onClearDownloads}
        onClearSitePermissions={onClearSitePermissions}
        onExportData={onExportData}
        onResetAll={onResetAll}
      />
    );
  }

  if (tab.url === 'velo://ai') {
    const recentExternal = tabs.find(
      (tb) => tb.id !== tab.id && (tb.url.startsWith('http://') || tb.url.startsWith('https://'))
    );
    return (
      <AiChatView
        compact={false}
        isDark={isDark}
        threads={aiThreads}
        activeThreadId={activeAiThreadId}
        activePageTitle={recentExternal?.title || ''}
        activePageUrl={recentExternal?.url || ''}
        isStreaming={aiStreaming}
        onSelectThread={onSelectAiThread}
        onNewThread={onNewAiThread}
        onDeleteThread={onDeleteAiThread}
        onSendMessage={onSendAiMessage}
        onStopStreaming={onStopAiStreaming}
        onRetryLast={onRetryAiLast}
        onSaveToNote={onAddNote}
        onOpenUrl={(url) => onNavigate(url, true)}
      />
    );
  }

  if (tab.url === 'velo://video' || tab.url.startsWith('velo://video?')) {
    const params = tab.url.includes('?') ? new URLSearchParams(tab.url.split('?')[1] || '') : null;
    const initialVideoQuery = params?.get('q') || '';
    const rawMode = params?.get('mode');
    const initialVideoMode =
      rawMode === 'storyboard' || rawMode === 'photo-motion' || rawMode === 'multi-image-video'
        ? rawMode
        : 'discover';
    return (
      <AiVideoView
        isDark={isDark}
        accentColor={tab.isIncognito ? '#7C3AED' : settings.accentColor}
        initialQuery={initialVideoQuery}
        initialMode={initialVideoMode}
        referencePhoto={searchReferencePhoto}
        referencePhotos={searchReferencePhotos}
        onChangeReferencePhoto={onChangeSearchReferencePhoto}
        onChangeReferencePhotos={onChangeSearchReferencePhotos}
        session={videoSession}
        loading={videoLoading}
        error={videoError}
        onRunVideoSearch={onRunVideoSearch}
        onOpenUrl={(url, newTab) => onNavigate(url, newTab)}
        onAskAiFollowUp={(prompt) => onSearchWithAi(prompt)}
        onSaveToNote={onAddNote}
      />
    );
  }

  if (tab.url === 'velo://photo' || tab.url.startsWith('velo://photo?')) {
    const initialPhotoQuery = tab.url.includes('?')
      ? new URLSearchParams(tab.url.split('?')[1] || '').get('q') || ''
      : '';
    return (
      <AiPhotoView
        isDark={isDark}
        accentColor={tab.isIncognito ? '#7C3AED' : settings.accentColor}
        initialQuery={initialPhotoQuery}
        referencePhoto={searchReferencePhoto}
        onChangeReferencePhoto={onChangeSearchReferencePhoto}
        session={photoSession}
        loading={photoLoading}
        error={photoError}
        onRunPhotoSearch={onRunPhotoSearch}
        onUseInVideoPhoto={(q, img) =>
          onSearchWithVideo(q, { mode: 'photo-motion', imageDataUrl: img || null })
        }
        onOpenUrl={(url, newTab) => onNavigate(url, newTab)}
        onAskAiFollowUp={(prompt) => onSearchWithAi(prompt)}
        onSaveToNote={onAddNote}
      />
    );
  }

  if (isSearchPage) {
    const engine = SEARCH_ENGINES[settings.searchEngine];
    return (
      <div
        className={`w-full h-full overflow-y-auto velo-scroll ${
          isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-white text-slate-900'
        }`}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-8 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-current/10">
            <div>
              <h1 className="text-xl font-semibold">Search results for “{searchQuery}”</h1>
              <p className="text-xs opacity-60 mt-1">
                Powered via {engine.name} & Wikipedia index · Click any result to browse in-tab
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(engine.searchUrl(searchQuery))}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5"
            >
              <span>Open {engine.name} Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          {searchLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="p-4 rounded-xl border border-current/10 animate-pulse space-y-2">
                  <div className="h-4 w-2/3 rounded bg-current/10" />
                  <div className="h-3 w-full rounded bg-current/10" />
                </div>
              ))}
            </div>
          ) : searchResults.length === 0 ? (
            <div className="p-8 rounded-2xl border border-current/10 text-center space-y-3">
              <Search className="w-6 h-6 mx-auto opacity-50" />
              <p className="text-sm font-medium">No indexed snippets returned for this query.</p>
              <button
                type="button"
                onClick={() => onNavigate(engine.searchUrl(searchQuery))}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
              >
                Browse {engine.name} Directly
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {searchResults.map((res) => (
                <article
                  key={res.url}
                  className={`p-4 rounded-xl border transition-colors ${
                    isDark
                      ? 'border-zinc-800 hover:bg-zinc-900/70'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs opacity-60 mb-1 flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5" />
                    <span className="truncate">{res.domain}</span>
                    <span>·</span>
                    <span>{res.source}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(res.url)}
                    className="text-left text-base font-semibold text-blue-600 dark:text-blue-400 hover:underline block"
                  >
                    {res.title}
                  </button>
                  <p className="text-xs sm:text-sm opacity-75 mt-1.5 leading-relaxed">
                    {res.snippet}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (tab.url === 'velo://history') {
    return (
      <HistoryTimelineView
        isDark={isDark}
        history={history}
        closedTabs={closedTabs}
        savedSessions={savedSessions}
        openResearchTabCount={openResearchTabCount}
        onNavigate={onNavigate}
        onRestoreClosedTab={onRestoreClosedTab}
        onRestoreSession={onRestoreSession}
        onSaveCurrentSession={onSaveCurrentSession}
        onDeleteSavedSession={onDeleteSavedSession}
        onDeleteClosedTab={onDeleteClosedTab}
        onDeleteHistoryItem={onDeleteHistoryItem}
        onClearHistory={onClearHistory}
        onClearClosedTabs={onClearClosedTabs}
      />
    );
  }

  if (tab.url === 'velo://bookmarks') {
    return (
      <div
        className={`w-full h-full overflow-y-auto velo-scroll ${
          isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-900'
        }`}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-5">
          <h1 className="text-xl font-semibold">Saved Bookmarks</h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {bookmarks.map((bm) => (
              <div
                key={bm.id}
                className={`flex items-center justify-between gap-3 p-4 rounded-xl border ${
                  isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onNavigate(bm.url)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  <span
                    className="w-9 h-9 rounded-lg text-white text-sm font-semibold flex items-center justify-center shrink-0"
                    style={{ backgroundColor: bm.accentColor }}
                  >
                    {bm.title.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{bm.title}</div>
                    <div className="text-xs opacity-60 truncate">
                      {getDomainFromUrl(bm.url)} · {bm.folder}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBookmark(bm.id)}
                  className="p-1.5 rounded-lg opacity-55 hover:opacity-100 hover:text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (tab.url === 'velo://downloads') {
    return (
      <div
        className={`w-full h-full overflow-y-auto velo-scroll ${
          isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-900'
        }`}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-semibold">Downloads Manager</h1>
            {downloads.length > 0 && (
              <button
                type="button"
                onClick={onClearDownloads}
                className="px-3.5 py-2 rounded-lg border border-rose-500/30 text-rose-500 text-xs font-medium hover:bg-rose-500/10"
              >
                Clear Completed
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newDownloadUrl.trim()) return;
              onStartDownloadUrl(newDownloadUrl.trim());
              setNewDownloadUrl('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newDownloadUrl}
              onChange={(e) => setNewDownloadUrl(e.target.value)}
              placeholder="Paste a URL to download file or webpage snapshot (e.g. https://example.com)..."
              className={`flex-1 px-3.5 py-2.5 text-sm rounded-xl border ${
                isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
              }`}
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
            >
              Download URL
            </button>
          </form>

          <div
            className={`rounded-2xl border divide-y divide-current/10 ${
              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
            }`}
          >
            {downloads.length === 0 ? (
              <div className="p-8 text-center text-sm opacity-60">No downloads yet.</div>
            ) : (
              downloads.map((dl) => (
                <div key={dl.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-sm font-semibold truncate">{dl.filename}</div>
                    <div className="text-xs opacity-60 truncate tabular-nums">
                      {dl.url} · {formatBytes(dl.receivedBytes)} / {formatBytes(dl.sizeBytes)} ·{' '}
                      {dl.status}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {(dl.status === 'downloading' || dl.status === 'paused') && (
                      <button
                        type="button"
                        onClick={() => onToggleDownloadPause(dl.id)}
                        className="p-2 rounded-lg border border-current/15 hover:bg-current/5"
                      >
                        {dl.status === 'paused' ? (
                          <Play className="w-4 h-4" />
                        ) : (
                          <Pause className="w-4 h-4" />
                        )}
                      </button>
                    )}
                    {dl.status === 'completed' && (
                      <button
                        type="button"
                        onClick={() => onTriggerFileDownload(dl)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveDownload(dl.id)}
                      className="p-2 rounded-lg opacity-60 hover:opacity-100 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  // External Website Viewport (Proxy, Direct, or Reader View)
  const proxySrc = `/api/proxy?url=${encodeURIComponent(tab.url)}&tabId=${encodeURIComponent(
    tab.id
  )}&adblock=${adblockEnabled ? '1' : '0'}&rk=${tab.reloadKey}`;

  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-zinc-950">
      {/* Compact Compatibility & Actions Strip */}
      <div
        className={`shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b text-xs ${
          isDark
            ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
            : 'bg-slate-50 border-slate-200 text-slate-600'
        }`}
      >
        <button
          type="button"
          onClick={onOpenPrivacyPopover}
          className="flex items-center gap-2 min-w-0 hover:opacity-80 transition-opacity text-left"
          title="Open Ad-Blocker & Privacy Controls"
        >
          <Shield
            className={`w-3.5 h-3.5 shrink-0 ${
              adblockEnabled ? 'text-emerald-500' : 'text-slate-400'
            }`}
          />
          <span className="truncate">
            Browsing <strong>{domain}</strong> ·{' '}
            {adblockEnabled ? (
              <span className="font-mono tabular-nums">
                Shield On · {tabBlockedCount} blocked
              </span>
            ) : (
              'Shield Off'
            )}
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          {(tab.isPlayingMedia || tab.isMuted || tab.hasMedia) && (
            <button
              type="button"
              onClick={() => onToggleMuteTab(tab.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium ${
                tab.isMuted
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                  : 'border-blue-500/40 bg-blue-500/10 text-blue-500'
              }`}
              title={tab.isMuted ? 'Unmute tab audio' : 'Mute tab audio'}
            >
              {tab.isMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{tab.isMuted ? 'Muted' : 'Playing'}</span>
            </button>
          )}

          <div className="flex items-center p-0.5 rounded-lg border border-current/15">
            {(
              [
                { id: 'proxy', label: 'Smart Proxy' },
                { id: 'reader', label: 'Reader' },
                { id: 'direct', label: 'Direct Frame' },
              ] as Array<{ id: WebViewMode; label: string }>
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChangeViewMode(mode.id)}
                className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                  tab.viewMode === mode.id ? 'bg-blue-600 text-white' : 'hover:bg-current/10'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenAiSidebar}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/15 hover:bg-current/5 font-medium whitespace-nowrap shrink-0"
            title="Ask AI about this webpage"
          >
            <Bot className="w-3 h-3 text-blue-500" />
            <span className="hidden sm:inline">Ask AI</span>
          </button>

          <button
            type="button"
            onClick={() => onFreezeTab(tab.id)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/15 hover:bg-current/5 font-medium whitespace-nowrap shrink-0"
            title="Freeze this tab to free RAM and CPU"
          >
            <Snowflake className="w-3 h-3 text-sky-500" />
            <span className="hidden sm:inline">Freeze</span>
          </button>

          <button
            type="button"
            onClick={() => onStartDownloadUrl(tab.url, `${domain}.html`)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/15 hover:bg-current/5 font-medium"
            title="Download page snapshot"
          >
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">Save Page</span>
          </button>

          <a
            href={tab.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-current/15 hover:bg-current/5 font-medium"
            title="Open in new system browser tab"
          >
            <ExternalLink className="w-3 h-3" />
            <span className="hidden sm:inline">External</span>
          </a>
        </div>
      </div>

      {/* Direct Frame Warning Banner */}
      {tab.viewMode === 'direct' && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200">
          <span>
            Direct Frame embeds the site without Velo&apos;s proxy. Many sites (like Google or GitHub) block direct framing with &ldquo;refused to connect&rdquo;.
          </span>
          <button
            type="button"
            onClick={() => onChangeViewMode('proxy')}
            className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 whitespace-nowrap"
          >
            Switch to Smart Proxy
          </button>
        </div>
      )}

      {/* Rendered Page Frame or Reader View */}
      {tab.viewMode === 'reader' ? (
        <div
          className={`flex-1 overflow-y-auto velo-scroll ${
            isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-[#FAF8F4] text-slate-900'
          }`}
        >
          <div className="max-w-2xl mx-auto px-5 py-10 space-y-6">
            {readerLoading ? (
              <div className="space-y-4 animate-pulse">
                <div className="h-8 w-3/4 rounded bg-current/10" />
                <div className="h-4 w-full rounded bg-current/10" />
                <div className="h-4 w-5/6 rounded bg-current/10" />
              </div>
            ) : readerError ? (
              <div className="p-6 rounded-2xl border border-current/15 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <BookOpen className="w-4 h-4" />
                  <span>Reader View Unavailable</span>
                </div>
                <p className="text-xs opacity-75">{readerError}</p>
                <button
                  type="button"
                  onClick={() => onChangeViewMode('proxy')}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium"
                >
                  Switch to Smart Proxy View
                </button>
              </div>
            ) : readerData ? (
              <>
                <header className="space-y-2 pb-6 border-b border-current/15">
                  <div className="flex items-center gap-2 text-xs opacity-60">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Reader View · {readerData.domain}</span>
                  </div>
                  <h1
                    className="text-2xl sm:text-3xl font-bold leading-tight"
                    style={{ fontFamily: 'var(--velo-font-serif)' }}
                  >
                    {readerData.title}
                  </h1>
                  {readerData.description && (
                    <p className="text-sm opacity-75 leading-relaxed">{readerData.description}</p>
                  )}
                </header>
                <div className="space-y-4 text-base leading-relaxed">
                  {readerData.blocks.map((block, idx) =>
                    block.type === 'h1' || block.type === 'h2' ? (
                      <h2 key={idx} className="text-xl font-semibold pt-4">
                        {block.text}
                      </h2>
                    ) : (
                      <p key={idx} className="opacity-90">
                        {block.text}
                      </p>
                    )
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        <iframe
          ref={iframeRef}
          key={`${tab.id}-${tab.viewMode}-${tab.reloadKey}-${tab.url}-${
            tab.viewMode === 'proxy' ? (adblockEnabled ? '1' : '0') : 'd'
          }`}
          src={tab.viewMode === 'direct' ? tab.url : proxySrc}
          title={tab.title}
          onLoad={() => {
            onTabLoaded(tab.id);
            try {
              iframeRef.current?.contentWindow?.postMessage(
                { target: 'velo-proxy', type: 'setMuted', muted: tab.isMuted },
                '*'
              );
              iframeRef.current?.contentWindow?.postMessage(
                { target: 'velo-proxy', type: 'setAdblock', enabled: adblockEnabled },
                '*'
              );
            } catch {
              // ignore cross-origin
            }
          }}
          className="w-full flex-1 border-0 bg-white"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      )}
    </div>
  );
};
