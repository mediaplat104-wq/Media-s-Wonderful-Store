import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Camera,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Download,
  EyeOff,
  FolderPlus,
  Globe,
  Home,
  ImagePlus,
  Images,
  ListTree,
  Lock,
  MoreHorizontal,
  Palette,
  PanelLeft,
  Pin,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Snowflake,
  Star,
  Tag,
  Ungroup,
  Video,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TranslationBundle } from '../data/i18n';
import { PAGE_STYLE_CONFIGS, SEARCH_ENGINES } from '../data/presets';
import {
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  DownloadItem,
  HistoryEntry,
  TabGroup,
  TabGroupColor,
  UserProfile,
  WebViewMode,
} from '../types/browser';
import { isSettingsDark } from '../utils/color';
import { readResizedPhotoDataUrl } from '../utils/imageUpload';
import { getDomainFromUrl } from '../utils/storage';

const TAB_GROUP_COLORS: Record<
  TabGroupColor,
  { label: string; hex: string; lightBg: string; darkBg: string; textLight: string; textDark: string }
> = {
  blue: {
    label: 'Blue',
    hex: '#2563EB',
    lightBg: 'bg-blue-50 border-blue-300 text-blue-800',
    darkBg: 'bg-blue-950/60 border-blue-500/40 text-blue-200',
    textLight: 'text-blue-700',
    textDark: 'text-blue-300',
  },
  emerald: {
    label: 'Emerald',
    hex: '#10B981',
    lightBg: 'bg-emerald-50 border-emerald-300 text-emerald-800',
    darkBg: 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200',
    textLight: 'text-emerald-700',
    textDark: 'text-emerald-300',
  },
  amber: {
    label: 'Amber',
    hex: '#F59E0B',
    lightBg: 'bg-amber-50 border-amber-300 text-amber-900',
    darkBg: 'bg-amber-950/60 border-amber-500/40 text-amber-200',
    textLight: 'text-amber-800',
    textDark: 'text-amber-300',
  },
  rose: {
    label: 'Rose',
    hex: '#F43F5E',
    lightBg: 'bg-rose-50 border-rose-300 text-rose-800',
    darkBg: 'bg-rose-950/60 border-rose-500/40 text-rose-200',
    textLight: 'text-rose-700',
    textDark: 'text-rose-300',
  },
  violet: {
    label: 'Violet',
    hex: '#8B5CF6',
    lightBg: 'bg-violet-50 border-violet-300 text-violet-800',
    darkBg: 'bg-violet-950/60 border-violet-500/40 text-violet-200',
    textLight: 'text-violet-700',
    textDark: 'text-violet-300',
  },
  cyan: {
    label: 'Cyan',
    hex: '#06B6D4',
    lightBg: 'bg-cyan-50 border-cyan-300 text-cyan-900',
    darkBg: 'bg-cyan-950/60 border-cyan-500/40 text-cyan-200',
    textLight: 'text-cyan-800',
    textDark: 'text-cyan-300',
  },
};

interface TopChromeProps {
  tabs: BrowserTab[];
  tabGroups: TabGroup[];
  activeTab: BrowserTab;
  settings: BrowserSettings;
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  downloads: DownloadItem[];
  activeProfile: UserProfile;
  tabBlockedCount: number;
  totalBlockedCount: number;
  closedTabsCount: number;
  t: TranslationBundle;
  onSelectTab: (tabId: string) => void;
  onNewTab: (incognito?: boolean, url?: string) => void;
  onNewTabInGroup: (groupId: string) => void;
  onCloseTab: (tabId: string) => void;
  onReopenLastClosedTab: () => void;
  onOpenHistoryTimeline: () => void;
  onTogglePinTab: (tabId: string) => void;
  onToggleMuteTab: (tabId: string) => void;
  onFreezeTab: (tabId: string) => void;
  onWakeTab: (tabId: string) => void;
  onFreezeInactiveTabs: () => void;
  onWakeAllTabs: () => void;
  onToggleAutoFreeze: (enabled: boolean) => void;
  onChangeAutoFreezeMinutes: (minutes: number) => void;
  onToggleNeverFreezeDomain: (domain: string) => void;
  onCreateTabGroup: (tabId: string, name: string, color: TabGroupColor) => void;
  onAssignTabToGroup: (tabId: string, groupId: string | null) => void;
  onToggleGroupCollapse: (groupId: string) => void;
  onUpdateTabGroup: (groupId: string, patch: Partial<TabGroup>) => void;
  onUngroupTabs: (groupId: string) => void;
  onCloseTabGroup: (groupId: string) => void;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  onHome: () => void;
  onNavigateInput: (input: string) => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  searchReferencePhoto: string | null;
  searchReferencePhotos: string[];
  onChangeSearchReferencePhoto: (dataUrl: string | null) => void;
  onChangeSearchReferencePhotos: (photos: string[]) => void;
  onSearchWithAi: (prompt: string) => void;
  onSearchWithVideo: (
    prompt: string,
    options?: {
      mode?: 'discover' | 'storyboard' | 'photo-motion' | 'multi-image-video';
      imageDataUrl?: string | null;
      imageDataUrls?: string[];
    }
  ) => void;
  onSearchWithPhoto: (prompt: string, imageDataUrl?: string | null) => void;
  onToggleBookmark: () => void;
  onChangeViewMode: (mode: WebViewMode) => void;
  onToggleSidebar: () => void;
  onToggleTabTreeSidebar: () => void;
  onToggleAiChatSidebar: () => void;
  onOpenCustomize: () => void;
  onOpenPrivacyPopover: (anchor?: 'left' | 'right') => void;
  onOpenProfileModal: () => void;
  onOpenDownloadsPanel: () => void;
  onOpenSettings: () => void;
}

export const TopChrome: React.FC<TopChromeProps> = ({
  tabs,
  tabGroups,
  activeTab,
  settings,
  bookmarks,
  history,
  downloads,
  activeProfile,
  tabBlockedCount,
  totalBlockedCount,
  closedTabsCount,
  t,
  onSelectTab,
  onNewTab,
  onNewTabInGroup,
  onCloseTab,
  onReopenLastClosedTab,
  onOpenHistoryTimeline,
  onTogglePinTab,
  onToggleMuteTab,
  onFreezeTab,
  onWakeTab,
  onFreezeInactiveTabs,
  onWakeAllTabs,
  onToggleAutoFreeze,
  onChangeAutoFreezeMinutes,
  onToggleNeverFreezeDomain,
  onCreateTabGroup,
  onAssignTabToGroup,
  onToggleGroupCollapse,
  onUpdateTabGroup,
  onUngroupTabs,
  onCloseTabGroup,
  onBack,
  onForward,
  onRefresh,
  onHome,
  onNavigateInput,
  onUpdateSettings,
  searchReferencePhoto,
  searchReferencePhotos,
  onChangeSearchReferencePhoto,
  onChangeSearchReferencePhotos,
  onSearchWithAi,
  onSearchWithVideo,
  onSearchWithPhoto,
  onToggleBookmark,
  onChangeViewMode,
  onToggleSidebar,
  onToggleTabTreeSidebar,
  onToggleAiChatSidebar,
  onOpenCustomize,
  onOpenPrivacyPopover,
  onOpenProfileModal,
  onOpenDownloadsPanel,
  onOpenSettings,
}) => {
  const styleCfg = PAGE_STYLE_CONFIGS[settings.pageStyle];
  const isIncognito = activeTab.isIncognito;
  const isDarkChrome = isIncognito || isSettingsDark(settings);

  const [addressValue, setAddressValue] = useState(
    activeTab.url === 'velo://home' ? '' : activeTab.url
  );
  const [addressFocused, setAddressFocused] = useState(false);
  const [mobileTabsOpen, setMobileTabsOpen] = useState(false);
  const [memoryPopoverOpen, setMemoryPopoverOpen] = useState(false);
  const [groupMenuTabId, setGroupMenuTabId] = useState<string | null>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupColor, setNewGroupColor] = useState<TabGroupColor>('blue');
  const inputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!addressFocused) {
      setAddressValue(activeTab.url === 'velo://home' ? '' : activeTab.url);
    }
  }, [activeTab.url, activeTab.id, addressFocused]);

  const canBack = activeTab.historyIndex > 0;
  const canForward = activeTab.historyIndex < activeTab.historyStack.length - 1;
  const isExternal = activeTab.url.startsWith('http://') || activeTab.url.startsWith('https://');
  const isBookmarked = bookmarks.some((b) => b.url === activeTab.url);
  const activeDownloadsCount = downloads.filter((d) => d.status === 'downloading').length;
  const activeDomain = getDomainFromUrl(activeTab.url);
  const activeSitePerm = settings.sitePermissions[activeDomain];
  const shieldActive = isExternal
    ? activeSitePerm
      ? activeSitePerm.trackerBlocking
      : settings.blockTrackers
    : settings.blockTrackers;
  const visibleShieldCount = isExternal ? tabBlockedCount : totalBlockedCount;
  const frozenTabs = useMemo(() => tabs.filter((tb) => tb.isFrozen), [tabs]);
  const frozenSavedMb = useMemo(
    () => frozenTabs.reduce((sum, tb) => sum + (tb.estimatedMemoryMb || 90), 0),
    [frozenTabs]
  );
  const inactiveActiveCount = tabs.filter((tb) => tb.id !== activeTab.id && !tb.isFrozen).length;
  const isDomainNeverFrozen = Boolean(
    isExternal && activeDomain && settings.neverFreezeDomains.includes(activeDomain)
  );

  const suggestions = useMemo(() => {
    if (!addressFocused) return [];
    const q = addressValue.trim().toLowerCase();
    const internalPages = [
      { title: 'Velo Home', url: 'velo://home', kind: 'Page' },
      { title: 'Velo AI Chat', url: 'velo://ai', kind: 'Page' },
      { title: 'Velo AI Video', url: 'velo://video', kind: 'Page' },
      { title: 'Velo AI Photo', url: 'velo://photo', kind: 'Page' },
      { title: 'Browser Settings', url: 'velo://settings', kind: 'Page' },
      { title: 'Browsing History', url: 'velo://history', kind: 'Page' },
      { title: 'Saved Bookmarks', url: 'velo://bookmarks', kind: 'Page' },
      { title: 'Downloads Manager', url: 'velo://downloads', kind: 'Page' },
    ];
    if (!q) {
      return [
        ...bookmarks.slice(0, 4).map((b) => ({ title: b.title, url: b.url, kind: 'Bookmark' })),
        ...internalPages.slice(0, 5),
      ];
    }
    const matchedBookmarks = bookmarks
      .filter((b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q))
      .slice(0, 4)
      .map((b) => ({ title: b.title, url: b.url, kind: 'Bookmark' }));
    const matchedHistory = history
      .filter((h) => h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q))
      .slice(0, 4)
      .map((h) => ({ title: h.title, url: h.url, kind: 'History' }));
    const matchedInternal = internalPages.filter(
      (p) => p.title.toLowerCase().includes(q) || p.url.toLowerCase().includes(q)
    );
    const seen = new Set<string>();
    return [...matchedBookmarks, ...matchedHistory, ...matchedInternal].filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });
  }, [addressFocused, addressValue, bookmarks, history]);

  const isAiSearchMode = settings.searchBarMode === 'ai';
  const isVideoNoPhotoMode = settings.searchBarMode === 'video';
  const isVideoPhotoMode = settings.searchBarMode === 'video-photo';
  const isMultiImageVideoMode = settings.searchBarMode === 'multi-image-video';
  const isPhotoSearchMode = settings.searchBarMode === 'photo';
  const acceptsPhotoAttachment = isVideoPhotoMode || isMultiImageVideoMode || isPhotoSearchMode;

  const handleAttachPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      if (isMultiImageVideoMode) {
        const remainingSlots = Math.max(0, 8 - searchReferencePhotos.length);
        const batch = files.slice(0, remainingSlots || 8);
        const loaded = await Promise.all(batch.map((f) => readResizedPhotoDataUrl(f, 896)));
        const next =
          remainingSlots > 0 ? [...searchReferencePhotos, ...loaded].slice(0, 8) : loaded.slice(0, 8);
        onChangeSearchReferencePhotos(next);
      } else {
        const dataUrl = await readResizedPhotoDataUrl(files[0]);
        onChangeSearchReferencePhoto(dataUrl);
      }
      setAddressFocused(true);
      setTimeout(() => inputRef.current?.focus(), 20);
    } catch {
      // ignore invalid image
    }
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = addressValue.trim();
    const looksLikeExplicitUrl =
      /^(https?:\/\/|velo:\/\/)/i.test(trimmed) ||
      (!trimmed.includes(' ') && /^[a-z0-9-]+(\.[a-z]{2,})+/i.test(trimmed));

    if (looksLikeExplicitUrl) {
      onNavigateInput(addressValue);
    } else if (isAiSearchMode && trimmed) {
      onSearchWithAi(trimmed);
    } else if (isVideoNoPhotoMode && trimmed) {
      onSearchWithVideo(trimmed, { mode: 'storyboard', imageDataUrl: null });
    } else if (isVideoPhotoMode && (trimmed || searchReferencePhoto)) {
      onSearchWithVideo(trimmed, { mode: 'photo-motion', imageDataUrl: searchReferencePhoto });
    } else if (isMultiImageVideoMode && (trimmed || searchReferencePhotos.length > 0)) {
      onSearchWithVideo(trimmed, {
        mode: 'multi-image-video',
        imageDataUrls: searchReferencePhotos,
      });
    } else if (isPhotoSearchMode && (trimmed || searchReferencePhoto)) {
      onSearchWithPhoto(trimmed, searchReferencePhoto);
    } else {
      onNavigateInput(addressValue);
    }
    setAddressFocused(false);
    inputRef.current?.blur();
  };

  // Build ordered render segments for the tab strip (grouping contiguous tabs by groupId)
  const tabStripSegments = useMemo(() => {
    const segments: Array<
      | { kind: 'tab'; tab: BrowserTab }
      | { kind: 'group'; group: TabGroup; tabs: BrowserTab[] }
    > = [];
    for (const tab of tabs) {
      const grp = tab.groupId ? tabGroups.find((g) => g.id === tab.groupId) : undefined;
      if (!grp) {
        segments.push({ kind: 'tab', tab });
      } else {
        const last = segments[segments.length - 1];
        if (last && last.kind === 'group' && last.group.id === grp.id) {
          last.tabs.push(tab);
        } else {
          segments.push({ kind: 'group', group: grp, tabs: [tab] });
        }
      }
    }
    return segments;
  }, [tabs, tabGroups]);

  const chromeContainerClass = isIncognito
    ? 'bg-[#13111C] border-violet-900/50 text-zinc-100'
    : `${styleCfg.chromeBg} ${styleCfg.chromeBorder} ${styleCfg.chromeText}`;

  const surfaceBtnHover = isDarkChrome
    ? 'hover:bg-white/10 text-zinc-300 hover:text-white'
    : 'hover:bg-slate-200/75 text-slate-600 hover:text-slate-950';

  const searchEngineName = SEARCH_ENGINES[settings.searchEngine].name;

  const renderDesktopTab = (tab: BrowserTab, groupColorHex?: string) => {
    const isActive = tab.id === activeTab.id;
    return (
      <div
        key={tab.id}
        onClick={() => onSelectTab(tab.id)}
        onContextMenu={(e) => {
          e.preventDefault();
          setEditingGroupId(null);
          setNewGroupName('');
          setGroupMenuTabId(tab.id);
        }}
        role="tab"
        aria-selected={isActive}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onSelectTab(tab.id);
        }}
        className={`group relative flex items-center gap-2 h-9 px-3 rounded-t-lg border-b-2 cursor-pointer transition-colors min-w-[115px] max-w-[215px] shrink-0 ${
          tab.isPinned ? 'min-w-[44px] max-w-[115px]' : 'flex-1'
        } ${
          isActive
            ? isDarkChrome
              ? 'bg-zinc-900/95 text-white border-blue-500'
              : 'bg-white text-slate-950 border-blue-600 shadow-xs'
            : isDarkChrome
            ? 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200 border-transparent'
            : 'text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 border-transparent'
        }`}
        style={{
          borderBottomColor: isActive
            ? tab.isIncognito
              ? '#8B5CF6'
              : groupColorHex || settings.accentColor
            : undefined,
          borderTop: groupColorHex ? `2px solid ${groupColorHex}` : undefined,
        }}
      >
        {tab.isFrozen ? (
          <Snowflake className="w-3.5 h-3.5 text-sky-500 shrink-0" aria-label="Frozen tab" />
        ) : tab.isLoading ? (
          <RotateCw className="w-3.5 h-3.5 animate-spin shrink-0 opacity-75" />
        ) : tab.isIncognito ? (
          <EyeOff className="w-3.5 h-3.5 text-violet-400 shrink-0" />
        ) : tab.url === 'velo://home' ? (
          <Home className="w-3.5 h-3.5 shrink-0 opacity-70" />
        ) : (
          <Globe className="w-3.5 h-3.5 shrink-0 opacity-70" />
        )}

        <span className={`text-xs font-medium truncate flex-1 ${tab.isFrozen ? 'opacity-65' : ''}`}>
          {tab.title}
        </span>

        {(tab.isPlayingMedia || tab.isMuted || tab.hasMedia || tab.url.startsWith('http')) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMuteTab(tab.id);
            }}
            title={
              tab.isMuted
                ? 'Unmute tab audio'
                : tab.isPlayingMedia
                ? 'Audio/video playing — click to mute'
                : 'Mute tab'
            }
            aria-label={tab.isMuted ? `Unmute ${tab.title}` : `Mute ${tab.title}`}
            className={`p-0.5 rounded transition-opacity shrink-0 ${
              tab.isMuted
                ? 'text-rose-500 opacity-100 hover:bg-rose-500/15'
                : tab.isPlayingMedia
                ? 'text-blue-500 opacity-100 hover:bg-blue-500/15'
                : 'opacity-0 group-hover:opacity-65 hover:!opacity-100 hover:bg-black/10 dark:hover:bg-white/10'
            }`}
          >
            {tab.isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        )}

        {tab.isPinned && <Pin className="w-3 h-3 opacity-60 shrink-0" />}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (tab.isFrozen) {
              onWakeTab(tab.id);
            } else {
              onFreezeTab(tab.id);
            }
          }}
          title={
            tab.isFrozen
              ? `Wake tab (~${tab.estimatedMemoryMb || 90} MB freed)`
              : 'Freeze tab to save RAM & CPU'
          }
          aria-label={tab.isFrozen ? `Wake ${tab.title}` : `Freeze ${tab.title}`}
          className={`p-0.5 rounded hidden md:inline-flex shrink-0 ${
            tab.isFrozen
              ? 'text-amber-500 opacity-85 hover:opacity-100'
              : 'opacity-0 group-hover:opacity-70 hover:!opacity-100 text-sky-500'
          }`}
        >
          {tab.isFrozen ? <Zap className="w-3 h-3" /> : <Snowflake className="w-3 h-3" />}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setEditingGroupId(null);
            setNewGroupName('');
            setGroupMenuTabId(groupMenuTabId === tab.id ? null : tab.id);
          }}
          title="Add to color group"
          aria-label={`Group ${tab.title}`}
          className="opacity-0 group-hover:opacity-75 hover:!opacity-100 p-0.5 rounded hidden md:inline-flex"
        >
          <Tag className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePinTab(tab.id);
          }}
          title={tab.isPinned ? 'Unpin tab' : 'Pin tab'}
          className="opacity-0 group-hover:opacity-70 hover:!opacity-100 p-0.5 rounded hidden lg:inline-flex"
        >
          <Pin className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCloseTab(tab.id);
          }}
          aria-label={`Close ${tab.title}`}
          className="opacity-65 hover:opacity-100 p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  };

  const activeGroupMenuTab = groupMenuTabId ? tabs.find((tb) => tb.id === groupMenuTabId) : null;
  const activeEditingGroup = editingGroupId
    ? tabGroups.find((g) => g.id === editingGroupId)
    : null;

  return (
    <header className={`relative shrink-0 border-b select-none transition-colors ${chromeContainerClass}`}>
      {/* Row 1: Tab Strip */}
      <div className="flex items-center gap-2 px-2.5 sm:px-3 pt-2 pb-1">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={onHome}
          className="flex items-center gap-2 px-2 py-1 rounded-lg font-semibold text-sm tracking-tight whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity"
          title="Velo Browser"
        >
          <Compass
            className="w-4 h-4 shrink-0"
            style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
          />
          <span style={{ fontFamily: 'var(--velo-font-display)' }}>Velo</span>
        </button>

        {/* Desktop Multi-Tab Bar with Color Groups */}
        <div className="hidden sm:flex items-center gap-1 flex-1 min-w-0 overflow-x-auto velo-scroll">
          {tabStripSegments.map((segment) => {
            if (segment.kind === 'tab') {
              return renderDesktopTab(segment.tab);
            }
            const { group, tabs: groupTabs } = segment;
            const colorCfg = TAB_GROUP_COLORS[group.color];
            const groupHasPlayingAudio = groupTabs.some((gt) => gt.isPlayingMedia && !gt.isMuted);
            const groupHasMutedAudio = groupTabs.some((gt) => gt.isMuted);
            return (
              <div
                key={group.id}
                className="flex items-center gap-0.5 shrink-0"
              >
                {/* Group Header Chip (Click to Collapse / Expand) */}
                <div
                  className={`flex items-center gap-1 h-8 pl-2 pr-1 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isDarkChrome ? colorCfg.darkBg : colorCfg.lightBg
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleGroupCollapse(group.id)}
                    className="flex items-center gap-1.5 py-1 pr-1"
                    title={group.collapsed ? `Expand ${group.name}` : `Collapse ${group.name}`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: colorCfg.hex }}
                    />
                    <span className="max-w-[110px] truncate">{group.name}</span>
                    {group.collapsed && groupHasPlayingAudio && (
                      <Volume2 className="w-3 h-3 text-blue-500 shrink-0" aria-label="Audio playing in group" />
                    )}
                    {group.collapsed && !groupHasPlayingAudio && groupHasMutedAudio && (
                      <VolumeX className="w-3 h-3 text-rose-500 shrink-0" aria-label="Muted tab in group" />
                    )}
                    {group.collapsed && (
                      <span className="text-[11px] opacity-75 tabular-nums">
                        · {groupTabs.length}
                      </span>
                    )}
                    {group.collapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setGroupMenuTabId(null);
                      setEditingGroupId(editingGroupId === group.id ? null : group.id);
                    }}
                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 opacity-70 hover:opacity-100"
                    title={`Manage ${group.name} group`}
                    aria-label={`Manage ${group.name} group`}
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Expanded Tabs Inside Group */}
                {!group.collapsed && (
                  <div className="flex items-center gap-1">
                    {groupTabs.map((gt) => renderDesktopTab(gt, colorCfg.hex))}
                  </div>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => onNewTab(false)}
            className={`p-2 rounded-lg shrink-0 transition-colors ${surfaceBtnHover}`}
            title={t.newTab}
            aria-label={t.newTab}
          >
            <Plus className="w-4 h-4" />
          </button>

          {closedTabsCount > 0 && (
            <button
              type="button"
              onClick={onReopenLastClosedTab}
              className={`p-2 rounded-lg shrink-0 transition-colors ${surfaceBtnHover}`}
              title="Reopen last closed tab"
              aria-label="Reopen last closed tab"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingGroupId(null);
              setNewGroupName('');
              setGroupMenuTabId(groupMenuTabId === activeTab.id ? null : activeTab.id);
            }}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${surfaceBtnHover}`}
            title="Group active tab by color tag"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Group Tab</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistoryTimeline}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeTab.url === 'velo://history'
                ? isDarkChrome
                  ? 'bg-white/15 text-white'
                  : 'bg-slate-200 text-slate-900'
                : surfaceBtnHover
            }`}
            title="History & Session Timeline"
          >
            <Clock className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Timeline</span>
          </button>

          <button
            type="button"
            onClick={onToggleTabTreeSidebar}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              settings.sidebarOpen && settings.sidebarActivePanel === 'tabs'
                ? isDarkChrome
                  ? 'bg-white/15 text-white'
                  : 'bg-slate-200 text-slate-900'
                : surfaceBtnHover
            }`}
            title="Toggle Vertical Tab Tree Sidebar"
          >
            <ListTree className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Tab Tree</span>
          </button>
        </div>

        {/* Mobile Tab Counter */}
        <div className="flex sm:hidden items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={() => setMobileTabsOpen(!mobileTabsOpen)}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border tabular-nums ${
              isDarkChrome
                ? 'border-zinc-700 bg-zinc-900 text-zinc-100'
                : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            {tabs.length} {tabs.length === 1 ? 'Tab' : 'Tabs'}
          </button>
          <button
            type="button"
            onClick={() => onNewTab(false)}
            className={`p-2 rounded-lg ${surfaceBtnHover}`}
            aria-label={t.newTab}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Private Mode Indicator / Trigger */}
        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onNewTab(true)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              isIncognito
                ? 'bg-violet-600/25 text-violet-200 border border-violet-500/40'
                : surfaceBtnHover
            }`}
            title={t.incognitoTab}
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>{isIncognito ? t.incognitoActive : t.incognitoTab}</span>
          </button>
        </div>
      </div>

      {/* Assign Tab to Color Group Popover */}
      {activeGroupMenuTab && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setGroupMenuTabId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`absolute top-12 left-4 sm:left-24 w-72 rounded-xl border shadow-2xl p-3.5 space-y-3 ${
              isDarkChrome
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold truncate">
                Tab Options · “{activeGroupMenuTab.title}”
              </div>
              <button
                type="button"
                onClick={() => setGroupMenuTabId(null)}
                className="p-1 rounded opacity-60 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (activeGroupMenuTab.isFrozen) {
                  onWakeTab(activeGroupMenuTab.id);
                } else {
                  onFreezeTab(activeGroupMenuTab.id);
                }
                setGroupMenuTabId(null);
              }}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5"
            >
              <span className="flex items-center gap-2">
                {activeGroupMenuTab.isFrozen ? (
                  <Zap className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <Snowflake className="w-3.5 h-3.5 text-sky-500" />
                )}
                <span>
                  {activeGroupMenuTab.isFrozen ? 'Wake & Reload Tab' : 'Freeze Tab (Save RAM/CPU)'}
                </span>
              </span>
              {activeGroupMenuTab.isFrozen && (
                <span className="text-[11px] font-mono tabular-nums text-sky-500">
                  ~{activeGroupMenuTab.estimatedMemoryMb || 90} MB
                </span>
              )}
            </button>

            {tabGroups.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-medium opacity-60">Existing Color Groups</div>
                {tabGroups.map((g) => {
                  const selected = activeGroupMenuTab.groupId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        onAssignTabToGroup(activeGroupMenuTab.id, g.id);
                        setGroupMenuTabId(null);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                        selected
                          ? 'bg-blue-600/15 text-blue-600 dark:text-blue-400'
                          : 'hover:bg-current/5'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: TAB_GROUP_COLORS[g.color].hex }}
                        />
                        <span className="truncate">{g.name}</span>
                      </span>
                      {selected && <span className="text-[11px]">Active</span>}
                    </button>
                  );
                })}
                {activeGroupMenuTab.groupId && (
                  <button
                    type="button"
                    onClick={() => {
                      onAssignTabToGroup(activeGroupMenuTab.id, null);
                      setGroupMenuTabId(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-rose-500 hover:bg-rose-500/10"
                  >
                    <Ungroup className="w-3.5 h-3.5" />
                    <span>Remove from Group</span>
                  </button>
                )}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCreateTabGroup(
                  activeGroupMenuTab.id,
                  newGroupName.trim() || 'Workspace',
                  newGroupColor
                );
                setNewGroupName('');
                setGroupMenuTabId(null);
              }}
              className="space-y-2.5 pt-2 border-t border-current/10"
            >
              <div className="text-[11px] font-medium opacity-60">Create New Color Group</div>
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Group name (e.g. Research, Media)..."
                className={`w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none ${
                  isDarkChrome
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
                autoFocus
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(Object.keys(TAB_GROUP_COLORS) as TabGroupColor[]).map((cKey) => (
                    <button
                      key={cKey}
                      type="button"
                      onClick={() => setNewGroupColor(cKey)}
                      className={`w-5 h-5 rounded-full transition-transform ${
                        newGroupColor === cKey ? 'ring-2 ring-offset-1 ring-blue-500 scale-110' : ''
                      }`}
                      style={{ backgroundColor: TAB_GROUP_COLORS[cKey].hex }}
                      aria-label={`Group color ${cKey}`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Existing Group Popover */}
      {activeEditingGroup && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setEditingGroupId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`absolute top-12 left-4 sm:left-32 w-68 rounded-xl border shadow-2xl p-3.5 space-y-3 ${
              isDarkChrome
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Edit Tab Group</span>
              <button
                type="button"
                onClick={() => setEditingGroupId(null)}
                className="p-1 rounded opacity-60 hover:opacity-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <input
              type="text"
              value={activeEditingGroup.name}
              onChange={(e) =>
                onUpdateTabGroup(activeEditingGroup.id, { name: e.target.value })
              }
              className={`w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none ${
                isDarkChrome
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />

            <div className="flex items-center gap-1.5">
              {(Object.keys(TAB_GROUP_COLORS) as TabGroupColor[]).map((cKey) => (
                <button
                  key={cKey}
                  type="button"
                  onClick={() => onUpdateTabGroup(activeEditingGroup.id, { color: cKey })}
                  className={`w-5 h-5 rounded-full transition-transform ${
                    activeEditingGroup.color === cKey
                      ? 'ring-2 ring-offset-1 ring-blue-500 scale-110'
                      : ''
                  }`}
                  style={{ backgroundColor: TAB_GROUP_COLORS[cKey].hex }}
                  aria-label={`Change group color to ${cKey}`}
                />
              ))}
            </div>

            <div className="space-y-1 pt-2 border-t border-current/10 text-xs">
              <button
                type="button"
                onClick={() => {
                  onNewTabInGroup(activeEditingGroup.id);
                  setEditingGroupId(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-current/5 text-left"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Tab in Group</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleGroupCollapse(activeEditingGroup.id);
                  setEditingGroupId(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-current/5 text-left"
              >
                {activeEditingGroup.collapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
                <span>{activeEditingGroup.collapsed ? 'Expand Group' : 'Collapse Group'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onUngroupTabs(activeEditingGroup.id);
                  setEditingGroupId(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-current/5 text-left"
              >
                <Ungroup className="w-3.5 h-3.5" />
                <span>Ungroup Tabs</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseTabGroup(activeEditingGroup.id);
                  setEditingGroupId(null);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 text-left"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close Group</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Tab Drawer */}
      {mobileTabsOpen && (
        <div
          className={`sm:hidden px-3 py-2 border-t space-y-1.5 ${
            isDarkChrome ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          {tabStripSegments.map((segment) => {
            if (segment.kind === 'tab') {
              const tab = segment.tab;
              return (
                <div
                  key={tab.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg ${
                    tab.id === activeTab.id
                      ? isDarkChrome
                        ? 'bg-zinc-800 text-white'
                        : 'bg-white text-slate-900 border border-slate-200'
                      : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab(tab.id);
                      setMobileTabsOpen(false);
                    }}
                    className="flex items-center gap-2 text-xs font-medium truncate flex-1 text-left"
                  >
                    {tab.isFrozen ? (
                      <Snowflake className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    ) : tab.isIncognito ? (
                      <EyeOff className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                    ) : (
                      <Globe className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    )}
                    <span className={`truncate ${tab.isFrozen ? 'opacity-65' : ''}`}>
                      {tab.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => (tab.isFrozen ? onWakeTab(tab.id) : onFreezeTab(tab.id))}
                    className={`p-1 rounded ${tab.isFrozen ? 'text-amber-500' : 'text-sky-500'}`}
                    aria-label={tab.isFrozen ? 'Wake tab' : 'Freeze tab'}
                  >
                    {tab.isFrozen ? (
                      <Zap className="w-3.5 h-3.5" />
                    ) : (
                      <Snowflake className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleMuteTab(tab.id)}
                    className={`p-1 rounded ${
                      tab.isMuted
                        ? 'text-rose-500'
                        : tab.isPlayingMedia
                        ? 'text-blue-500'
                        : 'opacity-60 hover:opacity-100'
                    }`}
                    aria-label={tab.isMuted ? 'Unmute tab' : 'Mute tab'}
                  >
                    {tab.isMuted ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGroupMenuTabId(tab.id);
                      setMobileTabsOpen(false);
                    }}
                    className="p-1 rounded opacity-70 hover:opacity-100"
                    aria-label="Group tab"
                  >
                    <Tag className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onCloseTab(tab.id)}
                    className="p-1 rounded opacity-70 hover:opacity-100"
                    aria-label="Close tab"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            }

            const { group, tabs: groupTabs } = segment;
            const colorCfg = TAB_GROUP_COLORS[group.color];
            return (
              <div key={group.id} className="rounded-lg border border-current/15 p-1.5 space-y-1">
                <button
                  type="button"
                  onClick={() => onToggleGroupCollapse(group.id)}
                  className="w-full flex items-center justify-between px-2 py-1 text-xs font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: colorCfg.hex }}
                    />
                    <span>{group.name}</span>
                    <span className="opacity-60 tabular-nums">({groupTabs.length})</span>
                  </span>
                  {group.collapsed ? (
                    <ChevronRight className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                {!group.collapsed &&
                  groupTabs.map((tab) => (
                    <div
                      key={tab.id}
                      className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-md ${
                        tab.id === activeTab.id
                          ? isDarkChrome
                            ? 'bg-zinc-800 text-white'
                            : 'bg-white text-slate-900 border border-slate-200'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab(tab.id);
                          setMobileTabsOpen(false);
                        }}
                        className="flex items-center gap-2 text-xs font-medium truncate flex-1 text-left"
                      >
                        {tab.isIncognito ? (
                          <EyeOff className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                        ) : (
                          <Globe className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        )}
                        <span className="truncate">{tab.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleMuteTab(tab.id)}
                        className={`p-1 rounded ${
                          tab.isMuted
                            ? 'text-rose-500'
                            : tab.isPlayingMedia
                            ? 'text-blue-500'
                            : 'opacity-60 hover:opacity-100'
                        }`}
                        aria-label={tab.isMuted ? 'Unmute tab' : 'Mute tab'}
                      >
                        {tab.isMuted ? (
                          <VolumeX className="w-3.5 h-3.5" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onCloseTab(tab.id)}
                        className="p-1 rounded opacity-70 hover:opacity-100"
                        aria-label="Close tab"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Row 2: Main Navigation Toolbar */}
      <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2">
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onBack}
            disabled={!canBack}
            className={`p-2 rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none ${surfaceBtnHover}`}
            title={t.back}
            aria-label={t.back}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onForward}
            disabled={!canForward}
            className={`p-2 rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none ${surfaceBtnHover}`}
            title={t.forward}
            aria-label={t.forward}
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRefresh}
            className={`p-2 rounded-lg transition-colors ${surfaceBtnHover}`}
            title={t.refresh}
            aria-label={t.refresh}
          >
            <RotateCw className={`w-4 h-4 ${activeTab.isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onHome}
            className={`p-2 rounded-lg transition-colors hidden sm:inline-flex ${surfaceBtnHover}`}
            title={t.home}
            aria-label={t.home}
          >
            <Home className="w-4 h-4" />
          </button>
        </div>

        {/* Smart Address & Search Bar */}
        <form onSubmit={handleAddressSubmit} className="relative flex-1 min-w-0">
          <div
            className={`flex items-center gap-2 h-9 px-2.5 rounded-xl border transition-all ${
              addressFocused
                ? 'ring-2 ring-blue-500/40 border-blue-500'
                : isDarkChrome
                ? 'bg-zinc-900/90 border-zinc-700/80'
                : 'bg-white border-slate-200/90 shadow-2xs'
            } ${isDarkChrome ? 'text-zinc-100' : 'text-slate-900'}`}
          >
            <button
              type="button"
              onClick={() => onOpenPrivacyPopover('left')}
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              title={t.siteSettings}
              aria-label={t.siteSettings}
            >
              {isAiSearchMode ? (
                <Bot
                  className="w-3.5 h-3.5"
                  style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                />
              ) : isMultiImageVideoMode ? (
                <Images
                  className="w-3.5 h-3.5"
                  style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                />
              ) : isVideoNoPhotoMode || isVideoPhotoMode ? (
                <Video
                  className="w-3.5 h-3.5"
                  style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                />
              ) : isPhotoSearchMode ? (
                <Camera
                  className="w-3.5 h-3.5"
                  style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                />
              ) : activeTab.url.startsWith('https://') ? (
                <Lock className="w-3.5 h-3.5 text-emerald-500" />
              ) : activeTab.url.startsWith('velo://') ? (
                <Search className="w-3.5 h-3.5 opacity-60" />
              ) : (
                <Shield className="w-3.5 h-3.5 text-amber-500" />
              )}
            </button>

            <input
              ref={inputRef}
              type="text"
              value={addressValue}
              onFocus={() => {
                setAddressFocused(true);
                setTimeout(() => inputRef.current?.select(), 0);
              }}
              onBlur={() => {
                setTimeout(() => setAddressFocused(false), 180);
              }}
              onChange={(e) => setAddressValue(e.target.value)}
              placeholder={
                isAiSearchMode
                  ? 'Ask AI anything or enter a URL...'
                  : isVideoNoPhotoMode
                  ? 'Video script or topic (No Photo) or enter a URL...'
                  : isVideoPhotoMode
                  ? searchReferencePhoto
                    ? 'Image attached — write your animation prompt...'
                    : 'Attach photo + write animation prompt...'
                  : isMultiImageVideoMode
                  ? searchReferencePhotos.length > 0
                    ? `${searchReferencePhotos.length} photo${searchReferencePhotos.length === 1 ? '' : 's'} ready — write animation prompt...`
                    : 'Add photos + write animation prompt (Free AI Video)...'
                  : isPhotoSearchMode
                  ? 'Search photos or attach photo for Photo AI...'
                  : `Search with ${searchEngineName} or enter a URL...`
              }
              aria-label={
                isAiSearchMode
                  ? 'AI Chat and address bar'
                  : isVideoNoPhotoMode
                  ? 'Video without photo AI and address bar'
                  : isVideoPhotoMode
                  ? 'Video with photo AI and address bar'
                  : isMultiImageVideoMode
                  ? 'Multi-image to free AI video and address bar'
                  : isPhotoSearchMode
                  ? 'Photo AI and address bar'
                  : 'Address and search bar'
              }
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm focus:outline-none placeholder:opacity-55"
            />

            {acceptsPhotoAttachment && (
              <>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple={isMultiImageVideoMode}
                  onChange={handleAttachPhotoFile}
                  className="hidden"
                />
                {isMultiImageVideoMode ? (
                  searchReferencePhotos.length > 0 ? (
                    <div className="flex items-center gap-1 pl-0.5 pr-1 py-0.5 rounded-md border border-current/15 shrink-0">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="flex items-center gap-1 text-[11px] font-medium tabular-nums"
                        title="Add more photos (up to 8)"
                      >
                        <img
                          src={searchReferencePhotos[0]}
                          alt="Attached 1"
                          className="w-5 h-5 rounded-xs object-cover"
                        />
                        <span>{searchReferencePhotos.length}+</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeSearchReferencePhotos([])}
                        className="p-0.5 opacity-70 hover:opacity-100"
                        title="Clear attached photos"
                        aria-label="Clear attached photos"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 opacity-75 hover:opacity-100 shrink-0"
                      title="Select 2+ photos for free AI video"
                      aria-label="Select multiple photos"
                    >
                      <Images className="w-3.5 h-3.5" />
                    </button>
                  )
                ) : searchReferencePhoto ? (
                  <div className="flex items-center gap-1 pl-0.5 pr-1 py-0.5 rounded-md border border-current/15 shrink-0">
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="flex items-center"
                      title="Change attached reference photo"
                    >
                      <img
                        src={searchReferencePhoto}
                        alt="Attached"
                        className="w-5 h-5 rounded-xs object-cover"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeSearchReferencePhoto(null)}
                      className="p-0.5 opacity-70 hover:opacity-100"
                      title="Remove attached photo"
                      aria-label="Remove attached photo"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 opacity-75 hover:opacity-100 shrink-0"
                    title="Attach reference photo"
                    aria-label="Attach reference photo"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}

            {/* Switch Search Bar to AI Chat, Video (No Photo), Video + Photo, Multi-Image Video, or Photo AI */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ searchBarMode: isAiSearchMode ? 'web' : 'ai' })
                }
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isAiSearchMode
                    ? 'text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-75 hover:opacity-100'
                }`}
                style={
                  isAiSearchMode
                    ? { backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }
                    : undefined
                }
                title={
                  isAiSearchMode
                    ? 'Search bar is in AI Chat mode (click to switch to Web Search)'
                    : 'Switch search bar to Chat With AI'
                }
                aria-pressed={isAiSearchMode}
              >
                <Bot className="w-3 h-3 shrink-0" />
                <span className="hidden lg:inline">{isAiSearchMode ? 'AI Mode' : 'AI Chat'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ searchBarMode: isVideoNoPhotoMode ? 'web' : 'video' })
                }
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isVideoNoPhotoMode
                    ? 'text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-75 hover:opacity-100'
                }`}
                style={
                  isVideoNoPhotoMode
                    ? { backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }
                    : undefined
                }
                title={
                  isVideoNoPhotoMode
                    ? 'Search bar is in Video (No Photo) mode (click to switch to Web Search)'
                    : 'Switch search bar to Video with AI (No Photo)'
                }
                aria-pressed={isVideoNoPhotoMode}
              >
                <Video className="w-3 h-3 shrink-0" />
                <span className="hidden xl:inline">Video</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMode = isVideoPhotoMode ? 'web' : 'video-photo';
                  if (
                    nextMode === 'video-photo' &&
                    !searchReferencePhoto &&
                    searchReferencePhotos.length > 0
                  ) {
                    onChangeSearchReferencePhoto(searchReferencePhotos[0]);
                  }
                  onUpdateSettings({ searchBarMode: nextMode });
                  setAddressFocused(true);
                  setTimeout(() => inputRef.current?.focus(), 20);
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isVideoPhotoMode
                    ? 'text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-75 hover:opacity-100'
                }`}
                style={
                  isVideoPhotoMode
                    ? { backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }
                    : undefined
                }
                title={
                  isVideoPhotoMode
                    ? 'Search bar is in Video + Photo mode (click to switch to Web Search)'
                    : 'Switch search bar to Video + Photo with AI'
                }
                aria-pressed={isVideoPhotoMode}
              >
                <ImagePlus className="w-3 h-3 shrink-0" />
                <span className="hidden xl:inline">Video+Photo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextMode = isMultiImageVideoMode ? 'web' : 'multi-image-video';
                  if (
                    nextMode === 'multi-image-video' &&
                    searchReferencePhotos.length === 0 &&
                    searchReferencePhoto
                  ) {
                    onChangeSearchReferencePhotos([searchReferencePhoto]);
                  }
                  onUpdateSettings({ searchBarMode: nextMode });
                  setAddressFocused(true);
                  setTimeout(() => inputRef.current?.focus(), 20);
                }}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isMultiImageVideoMode
                    ? 'text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-75 hover:opacity-100'
                }`}
                style={
                  isMultiImageVideoMode
                    ? { backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }
                    : undefined
                }
                title={
                  isMultiImageVideoMode
                    ? 'Search bar is in Multi-Image Video mode (click to switch to Web Search)'
                    : 'Switch search bar to More Than One Image to Video with AI (Free, No Credits)'
                }
                aria-pressed={isMultiImageVideoMode}
              >
                <Images className="w-3 h-3 shrink-0" />
                <span className="hidden md:inline">
                  {isMultiImageVideoMode ? 'Multi-Video (Free)' : 'Multi-Video'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ searchBarMode: isPhotoSearchMode ? 'web' : 'photo' })
                }
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isPhotoSearchMode
                    ? 'text-white'
                    : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-75 hover:opacity-100'
                }`}
                style={
                  isPhotoSearchMode
                    ? { backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }
                    : undefined
                }
                title={
                  isPhotoSearchMode
                    ? 'Search bar is in Photo AI mode (click to switch to Web Search)'
                    : 'Switch search bar to Photo AI'
                }
                aria-pressed={isPhotoSearchMode}
              >
                <Camera className="w-3 h-3 shrink-0" />
                <span className="hidden xl:inline">Photo AI</span>
              </button>
            </div>

            {/* View Mode Toggle when browsing external site */}
            {isExternal && (
              <div className="hidden md:flex items-center gap-0.5 border-r pr-1.5 mr-0.5 border-slate-200 dark:border-zinc-700 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeViewMode(activeTab.viewMode === 'reader' ? 'proxy' : 'reader')}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    activeTab.viewMode === 'reader'
                      ? 'bg-blue-600 text-white'
                      : 'hover:bg-black/5 dark:hover:bg-white/10 opacity-75'
                  }`}
                  title="Toggle Distraction-Free Reader View"
                >
                  <BookOpen className="w-3 h-3" />
                  <span>Reader</span>
                </button>
              </div>
            )}

            {/* Bookmark Star */}
            {activeTab.url !== 'velo://home' && (
              <button
                type="button"
                onClick={onToggleBookmark}
                className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    isBookmarked ? 'fill-amber-400 text-amber-400' : 'opacity-60'
                  }`}
                />
              </button>
            )}
          </div>

          {/* Live Suggestions Dropdown */}
          {addressFocused &&
            (suggestions.length > 0 || isMultiImageVideoMode || isVideoPhotoMode) && (
            <div
              className={`absolute left-0 right-0 top-11 z-40 rounded-xl border shadow-xl py-1.5 max-h-80 overflow-y-auto velo-scroll ${
                isDarkChrome
                  ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {(isMultiImageVideoMode || isVideoPhotoMode) && (
                <div className="px-3.5 py-2.5 border-b border-current/10 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {isMultiImageVideoMode
                        ? searchReferencePhotos.length > 0
                          ? `${searchReferencePhotos.length} Image${searchReferencePhotos.length === 1 ? '' : 's'} Ready — Free AI Animation (0 Credits)`
                          : 'Upload 2+ Images to Generate Free AI Video'
                        : searchReferencePhoto
                        ? 'Image Ready — Write Animation Prompt'
                        : 'Upload an Image to Animate with AI'}
                    </span>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        photoInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium text-white whitespace-nowrap shrink-0"
                      style={{ backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }}
                    >
                      <ImagePlus className="w-3 h-3" />
                      <span>
                        {isMultiImageVideoMode
                          ? searchReferencePhotos.length > 0
                            ? 'Add More Photos'
                            : 'Upload Photos (2+)'
                          : searchReferencePhoto
                          ? 'Change Photo'
                          : 'Upload Photo'}
                      </span>
                    </button>
                  </div>

                  {((isMultiImageVideoMode && searchReferencePhotos.length > 0) ||
                    (isVideoPhotoMode && searchReferencePhoto)) && (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(isMultiImageVideoMode
                          ? searchReferencePhotos
                          : searchReferencePhoto
                          ? [searchReferencePhoto]
                          : []
                        ).map((src, idx) => (
                          <div
                            key={`${idx}-${src.slice(0, 20)}`}
                            className="relative w-10 h-8 rounded overflow-hidden border border-current/20 shrink-0"
                          >
                            <img src={src} alt={`Frame ${idx + 1}`} className="w-full h-full object-cover" />
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          'Slow zoom in with warm golden glow',
                          'Cinematic orbit with glowing sparkles',
                          'Gentle pan right with falling snow',
                          'Dramatic tilt up in moody rain',
                        ].map((idea) => (
                          <button
                            key={idea}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              setAddressValue(idea);
                              inputRef.current?.focus();
                            }}
                            className={`px-2 py-1 rounded-md border text-[11px] font-medium whitespace-nowrap shrink-0 ${
                              isDarkChrome
                                ? 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800'
                                : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            {idea}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
              {addressValue.trim() && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (isAiSearchMode) {
                      onSearchWithAi(addressValue);
                    } else if (isVideoNoPhotoMode) {
                      onSearchWithVideo(addressValue, { mode: 'storyboard', imageDataUrl: null });
                    } else if (isVideoPhotoMode) {
                      onSearchWithVideo(addressValue, {
                        mode: 'photo-motion',
                        imageDataUrl: searchReferencePhoto,
                      });
                    } else if (isMultiImageVideoMode) {
                      onSearchWithVideo(addressValue, {
                        mode: 'multi-image-video',
                        imageDataUrls: searchReferencePhotos,
                      });
                    } else if (isPhotoSearchMode) {
                      onSearchWithPhoto(addressValue, searchReferencePhoto);
                    } else {
                      onNavigateInput(addressValue);
                    }
                    setAddressFocused(false);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2 text-left text-xs sm:text-sm hover:bg-blue-50 dark:hover:bg-zinc-800"
                >
                  {isAiSearchMode ? (
                    <Bot
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                    />
                  ) : isMultiImageVideoMode ? (
                    <Images
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                    />
                  ) : isVideoNoPhotoMode || isVideoPhotoMode ? (
                    <Video
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                    />
                  ) : isPhotoSearchMode ? (
                    <Camera
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                    />
                  ) : (
                    <Search className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  )}
                  <span className="truncate flex-1">
                    {isAiSearchMode
                      ? 'Chat with AI: '
                      : isVideoNoPhotoMode
                      ? 'Video (No Photo) AI: '
                      : isVideoPhotoMode
                      ? 'Video + Photo AI: '
                      : isMultiImageVideoMode
                      ? 'Free Multi-Image Video AI: '
                      : isPhotoSearchMode
                      ? 'Photo AI: '
                      : 'Search '}
                    <strong className="font-semibold">{addressValue}</strong>
                  </span>
                  <span className="text-[11px] opacity-55 shrink-0">
                    {isAiSearchMode
                      ? 'AI Chat'
                      : isVideoNoPhotoMode
                      ? 'Video AI'
                      : isVideoPhotoMode
                      ? 'Video + Photo'
                      : isMultiImageVideoMode
                      ? 'Free AI Video'
                      : isPhotoSearchMode
                      ? 'Photo AI'
                      : searchEngineName}
                  </span>
                </button>
              )}
              {suggestions.map((item) => (
                <button
                  key={`${item.kind}-${item.url}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onNavigateInput(item.url);
                    setAddressFocused(false);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2 text-left text-xs sm:text-sm hover:bg-slate-100 dark:hover:bg-zinc-800"
                >
                  <Globe className="w-3.5 h-3.5 opacity-55 shrink-0" />
                  <span className="truncate font-medium max-w-[45%]">{item.title}</span>
                  <span className="truncate text-xs opacity-50 flex-1">{item.url}</span>
                  <span className="text-[11px] opacity-55 shrink-0">{item.kind}</span>
                </button>
              ))}
            </div>
          )}
        </form>

        {/* Toolbar Right Actions */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {/* AI Chat Sidebar Toggle */}
          <button
            type="button"
            onClick={onToggleAiChatSidebar}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              settings.sidebarOpen && settings.sidebarActivePanel === 'ai'
                ? 'bg-blue-600 text-white'
                : surfaceBtnHover
            }`}
            title="Chat With AI"
            aria-label="Toggle AI Chat"
          >
            <Bot className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">{t.aiChat}</span>
          </button>

          {/* Memory Saver & Tab Suspension Popover Trigger */}
          <button
            type="button"
            onClick={() => setMemoryPopoverOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              frozenTabs.length > 0
                ? isDarkChrome
                  ? 'text-sky-400 hover:bg-white/10'
                  : 'text-sky-700 hover:bg-sky-50'
                : surfaceBtnHover
            }`}
            title={
              frozenTabs.length > 0
                ? `${frozenTabs.length} frozen tab(s) · ~${frozenSavedMb} MB RAM freed`
                : 'Memory Saver & Tab Freezing'
            }
            aria-label="Open Memory Saver and Tab Freezing controls"
          >
            <Snowflake className="w-4 h-4 shrink-0" />
            {frozenTabs.length > 0 && (
              <span className="font-mono tabular-nums text-[11px] font-semibold">
                {frozenTabs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenPrivacyPopover('right')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              shieldActive
                ? isDarkChrome
                  ? 'text-emerald-400 hover:bg-white/10'
                  : 'text-emerald-700 hover:bg-emerald-50'
                : surfaceBtnHover
            }`}
            title={
              shieldActive
                ? `Ad & Tracker Shield Active · ${visibleShieldCount} blocked`
                : 'Ad & Tracker Shield Paused'
            }
            aria-label="Open Privacy and Ad-Blocker Shield"
          >
            {shieldActive ? (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldOff className="w-4 h-4 shrink-0 opacity-70" />
            )}
            <span className="font-mono tabular-nums text-[11px] font-semibold">
              {visibleShieldCount}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCustomize}
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${surfaceBtnHover}`}
            title={t.customize}
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{t.customize}</span>
          </button>

          <button
            type="button"
            onClick={onOpenDownloadsPanel}
            className={`relative p-2 rounded-lg transition-colors ${surfaceBtnHover}`}
            title={t.downloads}
            aria-label={t.downloads}
          >
            <Download className="w-4 h-4" />
            {activeDownloadsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {activeDownloadsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSidebar}
            className={`p-2 rounded-lg transition-colors ${
              settings.sidebarOpen
                ? isDarkChrome
                  ? 'bg-white/15 text-white'
                  : 'bg-slate-200 text-slate-900'
                : surfaceBtnHover
            }`}
            title="Toggle Sidebar"
            aria-label="Toggle Sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className={`p-2 rounded-lg transition-colors ${surfaceBtnHover}`}
            title={t.settings}
            aria-label={t.settings}
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenProfileModal}
            className="ml-0.5 p-0.5 rounded-full hover:ring-2 hover:ring-blue-500/50 transition-all shrink-0"
            title={activeProfile.name}
            aria-label="User Profile"
          >
            <img
              src={activeProfile.avatarUrl}
              alt={activeProfile.name}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover"
            />
          </button>
        </div>
      </div>

      {/* Row 3: Optional Bookmarks Bar */}
      {settings.showBookmarksBar && bookmarks.length > 0 && (
        <div
          className={`flex items-center gap-1 px-3 py-1 border-t overflow-x-auto velo-scroll text-xs ${
            isIncognito
              ? 'border-violet-900/40 bg-[#100E18]'
              : isDarkChrome
              ? 'border-white/10'
              : 'border-slate-200/70'
          }`}
        >
          {bookmarks.slice(0, 12).map((bm) => (
            <button
              key={bm.id}
              type="button"
              onClick={() => onNavigateInput(bm.url)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${surfaceBtnHover}`}
              title={bm.url}
            >
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: bm.accentColor }}
              />
              <span className="max-w-[140px] truncate">{bm.title}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onOpenCustomize}
            className={`ml-auto sm:hidden flex items-center gap-1 px-2 py-1 rounded-md whitespace-nowrap shrink-0 ${surfaceBtnHover}`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>{t.customize}</span>
          </button>
        </div>
      )}

      {/* Memory Saver & Tab Suspension Popover */}
      {memoryPopoverOpen && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setMemoryPopoverOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`absolute top-24 right-4 sm:right-20 w-80 max-w-[92vw] rounded-2xl border shadow-2xl p-4 space-y-3.5 ${
              isDarkChrome
                ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Snowflake className="w-4 h-4 text-sky-500 shrink-0" />
                <span className="text-sm font-semibold">Tab Freezing &amp; Memory</span>
              </div>
              <button
                type="button"
                onClick={() => setMemoryPopoverOpen(false)}
                className="p-1 rounded-lg opacity-60 hover:opacity-100"
                aria-label="Close memory popover"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              className={`grid grid-cols-3 gap-2 py-2.5 border-y text-center ${
                isDarkChrome ? 'border-zinc-800' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="text-[11px] opacity-60">Active</div>
                <div className="text-sm font-semibold font-mono tabular-nums">
                  {tabs.length - frozenTabs.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] opacity-60">Frozen</div>
                <div className="text-sm font-semibold font-mono tabular-nums text-sky-500">
                  {frozenTabs.length}
                </div>
              </div>
              <div>
                <div className="text-[11px] opacity-60">RAM Freed</div>
                <div className="text-sm font-semibold font-mono tabular-nums text-emerald-500">
                  ~{frozenSavedMb} MB
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="font-medium">Auto-freeze background tabs</span>
                <input
                  type="checkbox"
                  checked={settings.autoFreezeTabs}
                  onChange={(e) => onToggleAutoFreeze(e.target.checked)}
                  className="accent-blue-600"
                />
              </label>

              {settings.autoFreezeTabs && (
                <label className="flex items-center justify-between gap-2">
                  <span className="opacity-70">Idle timer</span>
                  <select
                    value={String(settings.autoFreezeMinutes)}
                    onChange={(e) => onChangeAutoFreezeMinutes(Number(e.target.value))}
                    className={`rounded-lg border px-2 py-1 text-xs ${
                      isDarkChrome
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="0.5">30 sec</option>
                    <option value="1">1 min</option>
                    <option value="5">5 min</option>
                    <option value="15">15 min</option>
                    <option value="30">30 min</option>
                  </select>
                </label>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={inactiveActiveCount === 0}
                onClick={() => onFreezeInactiveTabs()}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap"
              >
                <Snowflake className="w-3.5 h-3.5" />
                <span>Freeze Inactive</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeTab.isFrozen) onWakeTab(activeTab.id);
                  else onFreezeTab(activeTab.id);
                }}
                className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap"
              >
                {activeTab.isFrozen ? (
                  <>
                    <Zap className="w-3.5 h-3.5 text-amber-500" />
                    <span>Wake Current</span>
                  </>
                ) : (
                  <>
                    <Snowflake className="w-3.5 h-3.5 text-sky-500" />
                    <span>Freeze Current</span>
                  </>
                )}
              </button>
            </div>

            {isExternal && activeDomain && (
              <label className="flex items-center justify-between gap-2 text-xs pt-1 cursor-pointer">
                <span className="truncate opacity-75">Never freeze {activeDomain}</span>
                <input
                  type="checkbox"
                  checked={isDomainNeverFrozen}
                  onChange={() => onToggleNeverFreezeDomain(activeDomain)}
                  className="accent-blue-600 shrink-0"
                />
              </label>
            )}

            {frozenTabs.length > 0 && (
              <div className="pt-2 border-t border-current/10 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold opacity-65">Suspended Tabs</span>
                  <button
                    type="button"
                    onClick={onWakeAllTabs}
                    className="text-blue-500 hover:underline font-medium"
                  >
                    Wake All
                  </button>
                </div>
                <div className="max-h-36 overflow-y-auto velo-scroll space-y-1">
                  {frozenTabs.map((ft) => (
                    <div
                      key={ft.id}
                      className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs ${
                        isDarkChrome ? 'bg-zinc-950/70' : 'bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTab(ft.id);
                          setMemoryPopoverOpen(false);
                        }}
                        className="truncate text-left flex-1 hover:underline"
                      >
                        {ft.title}
                      </button>
                      <span className="text-[11px] font-mono tabular-nums text-sky-500 shrink-0">
                        {ft.estimatedMemoryMb || 90} MB
                      </span>
                      <button
                        type="button"
                        onClick={() => onWakeTab(ft.id)}
                        className="p-1 rounded text-amber-500 hover:bg-amber-500/10 shrink-0"
                        title="Wake tab"
                      >
                        <Zap className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setMemoryPopoverOpen(false);
                onOpenSettings();
              }}
              className="w-full py-1.5 text-center text-xs text-blue-500 hover:underline font-medium"
            >
              Open Full Memory &amp; Suspension Settings
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
