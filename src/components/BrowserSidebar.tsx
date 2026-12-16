import {
  Bookmark,
  Bot,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  ListTree,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { TranslationBundle } from '../data/i18n';
import { PAGE_STYLE_CONFIGS } from '../data/presets';
import {
  AiChatThread,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  ClosedTabEntry,
  DownloadItem,
  HistoryEntry,
  ReadingNote,
  SidebarPanelId,
  TabGroup,
} from '../types/browser';
import { isSettingsDark } from '../utils/color';
import { formatBytes, formatRelativeTime, getDomainFromUrl } from '../utils/storage';
import { AiChatView } from './AiChatView';
import { TabTreePanel } from './TabTreePanel';

interface BrowserSidebarProps {
  settings: BrowserSettings;
  tabs: BrowserTab[];
  tabGroups: TabGroup[];
  activeTabId: string;
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  closedTabs: ClosedTabEntry[];
  downloads: DownloadItem[];
  notes: ReadingNote[];
  t: TranslationBundle;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onSelectTab: (tabId: string) => void;
  onNewRootTab: () => void;
  onNewChildTab: (parentTabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onCloseTabBranch: (tabId: string) => void;
  onToggleMuteTab: (tabId: string) => void;
  onFreezeTab: (tabId: string) => void;
  onWakeTab: (tabId: string) => void;
  onFreezeInactiveTabs: () => void;
  onToggleTabTreeCollapse: (tabId: string) => void;
  onSetAllTabTreesCollapsed: (collapsed: boolean) => void;
  onReparentTab: (tabId: string, newParentId: string | null) => void;
  onIndentTab: (tabId: string) => void;
  onOutdentTab: (tabId: string) => void;
  onNavigate: (url: string, newTab?: boolean) => void;
  onRestoreClosedTab: (entry: ClosedTabEntry) => void;
  onDeleteBookmark: (id: string) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onToggleDownloadPause: (id: string) => void;
  onRemoveDownload: (id: string) => void;
  onClearDownloads: () => void;
  onTriggerFileDownload: (item: DownloadItem) => void;
  onAddNote: (title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  aiThreads: AiChatThread[];
  activeAiThreadId: string;
  aiStreaming: boolean;
  activePageTitle: string;
  activePageUrl: string;
  onSelectAiThread: (threadId: string) => void;
  onNewAiThread: () => void;
  onDeleteAiThread: (threadId: string) => void;
  onSendAiMessage: (
    prompt: string,
    options: { includePageContext: boolean; thinkingLevel: 'low' | 'medium' | 'high' }
  ) => void;
  onStopAiStreaming: () => void;
  onRetryAiLast: (thinkingLevel: 'low' | 'medium' | 'high') => void;
  onClose: () => void;
}

const ALL_PANELS: Array<{ id: SidebarPanelId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'tabs', label: 'Tab Tree', icon: ListTree },
  { id: 'ai', label: 'AI Chat', icon: Bot },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'privacy', label: 'Privacy', icon: Shield },
];

export const BrowserSidebar: React.FC<BrowserSidebarProps> = ({
  settings,
  tabs,
  tabGroups,
  activeTabId,
  bookmarks,
  history,
  closedTabs,
  downloads,
  notes,
  t,
  onUpdateSettings,
  onSelectTab,
  onNewRootTab,
  onNewChildTab,
  onCloseTab,
  onCloseTabBranch,
  onToggleMuteTab,
  onFreezeTab,
  onWakeTab,
  onFreezeInactiveTabs,
  onToggleTabTreeCollapse,
  onSetAllTabTreesCollapsed,
  onReparentTab,
  onIndentTab,
  onOutdentTab,
  onNavigate,
  onRestoreClosedTab,
  onDeleteBookmark,
  onDeleteHistoryItem,
  onClearHistory,
  onToggleDownloadPause,
  onRemoveDownload,
  onClearDownloads,
  onTriggerFileDownload,
  onAddNote,
  onDeleteNote,
  aiThreads,
  activeAiThreadId,
  aiStreaming,
  activePageTitle,
  activePageUrl,
  onSelectAiThread,
  onNewAiThread,
  onDeleteAiThread,
  onSendAiMessage,
  onStopAiStreaming,
  onRetryAiLast,
  onClose,
}) => {
  const [filter, setFilter] = useState('');
  const [configPanels, setConfigPanels] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  const styleCfg = PAGE_STYLE_CONFIGS[settings.pageStyle];
  const isDark = isSettingsDark(settings);
  const activePanel = settings.sidebarActivePanel;
  const visiblePanels = ALL_PANELS.filter((p) => settings.sidebarVisiblePanels.includes(p.id));

  const togglePanelVisibility = (id: SidebarPanelId) => {
    const exists = settings.sidebarVisiblePanels.includes(id);
    if (exists && settings.sidebarVisiblePanels.length === 1) return;
    const next = exists
      ? settings.sidebarVisiblePanels.filter((p) => p !== id)
      : [...settings.sidebarVisiblePanels, id];
    onUpdateSettings({
      sidebarVisiblePanels: next,
      sidebarActivePanel: next.includes(activePanel) ? activePanel : next[0],
    });
  };

  const q = filter.trim().toLowerCase();

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteContent.trim()) return;
    onAddNote(noteTitle.trim() || 'Quick Note', noteContent.trim());
    setNoteTitle('');
    setNoteContent('');
  };

  return (
    <aside
      className={`w-80 max-w-[88vw] shrink-0 flex h-full border-slate-200 dark:border-zinc-800 ${
        settings.sidebarPosition === 'left' ? 'border-r' : 'border-l flex-row-reverse'
      } ${
        isDark
          ? 'bg-zinc-950 text-zinc-100 border-zinc-800'
          : 'bg-white text-slate-900 border-slate-200'
      }`}
      aria-label="Browser Sidebar"
    >
      {/* Icon Rail */}
      <div
        className={`w-12 shrink-0 flex flex-col items-center py-2.5 gap-1.5 border-slate-200 dark:border-zinc-800 ${
          settings.sidebarPosition === 'left' ? 'border-r' : 'border-l'
        } ${isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-slate-50 border-slate-200'}`}
      >
        {visiblePanels.map((panel) => {
          const Icon = panel.icon;
          const isActive = activePanel === panel.id;
          return (
            <button
              key={panel.id}
              type="button"
              onClick={() => onUpdateSettings({ sidebarActivePanel: panel.id })}
              className={`p-2.5 rounded-xl transition-colors ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : isDark
                  ? 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                  : 'text-slate-500 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
              title={panel.label}
              aria-label={panel.label}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}

        <div className="mt-auto flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => setConfigPanels(!configPanels)}
            className={`p-2 rounded-xl transition-colors ${
              configPanels
                ? 'bg-blue-600/15 text-blue-600'
                : isDark
                ? 'text-zinc-400 hover:bg-zinc-800'
                : 'text-slate-500 hover:bg-slate-200/70'
            }`}
            title="Customize sidebar"
            aria-label="Customize sidebar"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Panel Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div
          className={`flex items-center justify-between px-3.5 py-3 border-b ${
            isDark ? 'border-zinc-800' : 'border-slate-200'
          }`}
        >
          <span className="text-sm font-semibold">
            {configPanels
              ? 'Sidebar Setup'
              : activePanel === 'tabs'
              ? t.tabTree
              : activePanel === 'ai'
              ? t.aiChat
              : activePanel === 'bookmarks'
              ? t.bookmarks
              : activePanel === 'history'
              ? t.history
              : activePanel === 'downloads'
              ? t.downloads
              : activePanel === 'notes'
              ? t.notes
              : t.privacy}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg opacity-60 hover:opacity-100"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {configPanels ? (
          <div className="p-4 space-y-4 overflow-y-auto velo-scroll text-xs">
            <div className="space-y-2">
              <div className="font-semibold opacity-70">Visible Sidebar Panels</div>
              {ALL_PANELS.map((p) => {
                const checked = settings.sidebarVisiblePanels.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex items-center justify-between py-1.5 cursor-pointer"
                  >
                    <span>{p.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePanelVisibility(p.id)}
                      className="accent-blue-600 rounded"
                    />
                  </label>
                );
              })}
            </div>

            <div className="space-y-2 pt-3 border-t border-current/10">
              <div className="font-semibold opacity-70">Dock Side</div>
              <div className="grid grid-cols-2 gap-2">
                {(['left', 'right'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => onUpdateSettings({ sidebarPosition: side })}
                    className={`py-2 rounded-lg border capitalize font-medium ${
                      settings.sidebarPosition === side
                        ? 'border-blue-600 bg-blue-600/10 text-blue-500'
                        : 'border-current/15'
                    }`}
                  >
                    {side}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : activePanel === 'ai' ? (
          <div className="flex-1 min-h-0">
            <AiChatView
              compact
              isDark={isDark}
              threads={aiThreads}
              activeThreadId={activeAiThreadId}
              activePageTitle={activePageTitle}
              activePageUrl={activePageUrl}
              isStreaming={aiStreaming}
              onSelectThread={onSelectAiThread}
              onNewThread={onNewAiThread}
              onDeleteThread={onDeleteAiThread}
              onSendMessage={onSendAiMessage}
              onStopStreaming={onStopAiStreaming}
              onRetryLast={onRetryAiLast}
              onSaveToNote={onAddNote}
              onOpenFullTab={() => onNavigate('velo://ai', true)}
              onOpenUrl={(url) => onNavigate(url, true)}
            />
          </div>
        ) : (
          <>
            {(activePanel === 'tabs' || activePanel === 'bookmarks' || activePanel === 'history') && (
              <div className="px-3 pt-3 pb-2">
                <div
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                    isDark
                      ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
                      : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 opacity-55 shrink-0" />
                  <input
                    type="text"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder={
                      activePanel === 'tabs' ? 'Filter open tabs...' : `Search ${activePanel}...`
                    }
                    className="flex-1 min-w-0 bg-transparent focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto velo-scroll p-3 space-y-2">
              {activePanel === 'tabs' && (
                <TabTreePanel
                  tabs={tabs}
                  tabGroups={tabGroups}
                  activeTabId={activeTabId}
                  isDark={isDark}
                  searchQuery={filter}
                  autoNestChildTabs={settings.autoNestChildTabs}
                  onSelectTab={onSelectTab}
                  onNewRootTab={onNewRootTab}
                  onNewChildTab={onNewChildTab}
                  onCloseTab={onCloseTab}
                  onCloseTabBranch={onCloseTabBranch}
                  onToggleMuteTab={onToggleMuteTab}
                  onFreezeTab={onFreezeTab}
                  onWakeTab={onWakeTab}
                  onFreezeInactiveTabs={onFreezeInactiveTabs}
                  onToggleTreeCollapse={onToggleTabTreeCollapse}
                  onSetAllCollapsed={onSetAllTabTreesCollapsed}
                  onReparentTab={onReparentTab}
                  onIndentTab={onIndentTab}
                  onOutdentTab={onOutdentTab}
                  onToggleAutoNest={(enabled) => onUpdateSettings({ autoNestChildTabs: enabled })}
                />
              )}

              {activePanel === 'bookmarks' && (
                <>
                  {bookmarks.filter(
                    (b) =>
                      !q ||
                      b.title.toLowerCase().includes(q) ||
                      b.url.toLowerCase().includes(q) ||
                      b.folder.toLowerCase().includes(q)
                  ).length === 0 ? (
                    <div className="text-center py-8 text-xs opacity-60">
                      No matching bookmarks saved.
                    </div>
                  ) : (
                    bookmarks
                      .filter(
                        (b) =>
                          !q ||
                          b.title.toLowerCase().includes(q) ||
                          b.url.toLowerCase().includes(q) ||
                          b.folder.toLowerCase().includes(q)
                      )
                      .map((bm) => (
                        <div
                          key={bm.id}
                          className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                            isDark
                              ? 'border-zinc-800/80 hover:bg-zinc-900'
                              : 'border-slate-200/80 hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onNavigate(bm.url)}
                            className="flex items-start gap-2.5 min-w-0 flex-1 text-left"
                          >
                            <span
                              className="w-6 h-6 rounded-md text-white text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5"
                              style={{ backgroundColor: bm.accentColor }}
                            >
                              {bm.title.charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-medium truncate">{bm.title}</div>
                              <div className="text-[11px] opacity-60 truncate">
                                {getDomainFromUrl(bm.url)} · {bm.folder}
                              </div>
                            </div>
                          </button>
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 shrink-0">
                            <button
                              type="button"
                              onClick={() => onNavigate(bm.url, true)}
                              className="p-1 rounded hover:bg-current/10"
                              title={t.openInNewTab}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteBookmark(bm.id)}
                              className="p-1 rounded hover:text-rose-500"
                              title="Remove bookmark"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))
                  )}
                </>
              )}

              {activePanel === 'history' && (
                <>
                  <div className="flex items-center justify-between pb-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('velo://history')}
                      className="text-[11px] font-semibold text-blue-500 hover:underline"
                    >
                      Open Session Timeline
                    </button>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearHistory}
                        className="text-[11px] font-medium text-rose-500 hover:underline"
                      >
                        {t.clearAll}
                      </button>
                    )}
                  </div>

                  {closedTabs.length > 0 && !q && (
                    <div className="space-y-1.5 pb-2 border-b border-current/10">
                      <div className="text-[11px] font-semibold opacity-60">Recently Closed</div>
                      {closedTabs.slice(0, 3).map((closed) => (
                        <div
                          key={closed.id}
                          className={`flex items-center justify-between gap-2 p-2 rounded-xl border ${
                            isDark
                              ? 'border-zinc-800/80 bg-zinc-900/50'
                              : 'border-slate-200/80 bg-slate-50/70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onRestoreClosedTab(closed)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="text-xs font-medium truncate">{closed.title}</div>
                            <div className="text-[11px] opacity-60 truncate tabular-nums">
                              {getDomainFromUrl(closed.url)} · {formatRelativeTime(closed.closedAt)}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onRestoreClosedTab(closed)}
                            className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-500/10 shrink-0"
                            title="Reopen closed tab"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {history.filter(
                    (h) =>
                      !q || h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)
                  ).length === 0 ? (
                    <div className="text-center py-8 text-xs opacity-60">
                      Browsing history is empty.
                    </div>
                  ) : (
                    history
                      .filter(
                        (h) =>
                          !q ||
                          h.title.toLowerCase().includes(q) ||
                          h.url.toLowerCase().includes(q)
                      )
                      .map((entry) => (
                        <div
                          key={entry.id}
                          className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                            isDark
                              ? 'border-zinc-800/80 hover:bg-zinc-900'
                              : 'border-slate-200/80 hover:bg-slate-50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onNavigate(entry.url)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="text-xs font-medium truncate">{entry.title}</div>
                            <div className="text-[11px] opacity-60 truncate tabular-nums">
                              {getDomainFromUrl(entry.url)} · {formatRelativeTime(entry.visitedAt)}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteHistoryItem(entry.id)}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-rose-500 shrink-0"
                            title="Delete history entry"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                  )}
                </>
              )}

              {activePanel === 'downloads' && (
                <>
                  <div className="flex items-center justify-between pb-1">
                    <button
                      type="button"
                      onClick={() => onNavigate('velo://downloads')}
                      className="text-[11px] font-medium text-blue-500 hover:underline"
                    >
                      Open Full Manager
                    </button>
                    {downloads.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearDownloads}
                        className="text-[11px] font-medium text-rose-500 hover:underline"
                      >
                        {t.clearAll}
                      </button>
                    )}
                  </div>
                  {downloads.length === 0 ? (
                    <div className="text-center py-8 text-xs opacity-60">
                      No recent file downloads.
                    </div>
                  ) : (
                    downloads.map((dl) => (
                      <div
                        key={dl.id}
                        className={`p-2.5 rounded-xl border space-y-2 ${
                          isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">{dl.filename}</div>
                            <div className="text-[11px] opacity-60 tabular-nums">
                              {formatBytes(dl.receivedBytes)} / {formatBytes(dl.sizeBytes)} ·{' '}
                              {dl.status}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveDownload(dl.id)}
                            className="p-1 opacity-55 hover:opacity-100 hover:text-rose-500"
                            title="Remove"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {dl.status === 'downloading' || dl.status === 'paused' ? (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 rounded-full bg-current/15 overflow-hidden">
                              <div
                                className="h-full bg-blue-600 transition-all"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.round((dl.receivedBytes / Math.max(1, dl.sizeBytes)) * 100)
                                  )}%`,
                                }}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleDownloadPause(dl.id)}
                              className="p-1 rounded hover:bg-current/10"
                              title={dl.status === 'paused' ? 'Resume' : 'Pause'}
                            >
                              {dl.status === 'paused' ? (
                                <Play className="w-3 h-3" />
                              ) : (
                                <Pause className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        ) : dl.status === 'completed' ? (
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="flex items-center gap-1 text-emerald-500 font-medium">
                              <CheckCircle2 className="w-3 h-3" />
                              Saved
                            </span>
                            <button
                              type="button"
                              onClick={() => onTriggerFileDownload(dl)}
                              className="flex items-center gap-1 text-blue-500 hover:underline font-medium"
                            >
                              <FolderOpen className="w-3 h-3" />
                              <span>Save File</span>
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                </>
              )}

              {activePanel === 'notes' && (
                <div className="space-y-3">
                  <form onSubmit={handleNoteSubmit} className="space-y-2">
                    <input
                      type="text"
                      value={noteTitle}
                      onChange={(e) => setNoteTitle(e.target.value)}
                      placeholder="Note title..."
                      className={`w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none ${
                        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    />
                    <textarea
                      rows={3}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Jot down links or reading notes..."
                      className={`w-full px-2.5 py-1.5 text-xs rounded-lg border focus:outline-none resize-none ${
                        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    />
                    <button
                      type="submit"
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Save Note</span>
                    </button>
                  </form>

                  <div className="space-y-2 pt-2 border-t border-current/10">
                    {notes.map((n) => (
                      <div
                        key={n.id}
                        className={`p-2.5 rounded-xl border space-y-1 ${
                          isDark ? 'border-zinc-800 bg-zinc-900/60' : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{n.title}</span>
                          <button
                            type="button"
                            onClick={() => onDeleteNote(n.id)}
                            className="p-0.5 opacity-55 hover:opacity-100 hover:text-rose-500"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <p className="text-[11px] opacity-75 leading-relaxed whitespace-pre-wrap">
                          {n.content}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePanel === 'privacy' && (
                <div className="space-y-3 text-xs">
                  <div
                    className={`p-3 rounded-xl border space-y-2 ${
                      isDark ? 'border-zinc-800 bg-zinc-900/60' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="font-semibold flex items-center gap-2">
                      <Shield className="w-4 h-4 text-emerald-500" />
                      <span>Privacy Protection</span>
                    </div>
                    <p className="opacity-70 leading-relaxed">
                      Control global tracker blocking and HTTPS enforcement across all browsing tabs.
                    </p>
                  </div>

                  <label className="flex items-center justify-between py-2 px-1 cursor-pointer">
                    <span>Block Trackers & Ads</span>
                    <input
                      type="checkbox"
                      checked={settings.blockTrackers}
                      onChange={(e) => onUpdateSettings({ blockTrackers: e.target.checked })}
                      className="accent-blue-600"
                    />
                  </label>

                  <label className="flex items-center justify-between py-2 px-1 cursor-pointer">
                    <span>HTTPS-Only Upgrades</span>
                    <input
                      type="checkbox"
                      checked={settings.httpsOnly}
                      onChange={(e) => onUpdateSettings({ httpsOnly: e.target.checked })}
                      className="accent-blue-600"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => onNavigate('velo://settings')}
                    className="w-full py-2 rounded-lg border border-current/15 font-medium hover:bg-current/5"
                  >
                    Open Full Privacy Dashboard
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
