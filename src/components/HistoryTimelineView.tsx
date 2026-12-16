import {
  BookmarkPlus,
  Clock,
  ExternalLink,
  FolderKanban,
  Layers,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  ClosedTabEntry,
  HistoryEntry,
  ResearchSessionSnapshot,
  TabGroupColor,
} from '../types/browser';
import { formatRelativeTime, getDomainFromUrl } from '../utils/storage';

type TimelineFilter = 'all' | 'sessions' | 'closed' | 'saved';

interface TimelineEvent {
  id: string;
  kind: 'visited' | 'closed';
  title: string;
  url: string;
  timestamp: number;
  groupName?: string;
  groupColor?: TabGroupColor;
  sourceId: string;
}

interface TimelineSessionCluster {
  id: string;
  label: string;
  timeRange: string;
  startTs: number;
  endTs: number;
  events: TimelineEvent[];
  uniqueTabs: Array<{ title: string; url: string }>;
  closedCount: number;
  groupColor: TabGroupColor;
}

interface HistoryTimelineViewProps {
  isDark: boolean;
  history: HistoryEntry[];
  closedTabs: ClosedTabEntry[];
  savedSessions: ResearchSessionSnapshot[];
  openResearchTabCount: number;
  onNavigate: (url: string, newTab?: boolean) => void;
  onRestoreClosedTab: (entry: ClosedTabEntry) => void;
  onRestoreSession: (
    tabs: Array<{ title: string; url: string }>,
    sessionName: string,
    color?: TabGroupColor
  ) => void;
  onSaveCurrentSession: (name: string) => void;
  onDeleteSavedSession: (id: string) => void;
  onDeleteClosedTab: (id: string) => void;
  onDeleteHistoryItem: (id: string) => void;
  onClearHistory: () => void;
  onClearClosedTabs: () => void;
}

const GROUP_HEX: Record<TabGroupColor, string> = {
  blue: '#2563EB',
  emerald: '#10B981',
  amber: '#F59E0B',
  rose: '#F43F5E',
  violet: '#8B5CF6',
  cyan: '#06B6D4',
};

const SESSION_COLORS: TabGroupColor[] = ['blue', 'emerald', 'violet', 'amber', 'cyan', 'rose'];

function formatClockTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDayLabel(ts: number): string {
  const target = new Date(ts);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate()
  ).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return target.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export const HistoryTimelineView: React.FC<HistoryTimelineViewProps> = ({
  isDark,
  history,
  closedTabs,
  savedSessions,
  openResearchTabCount,
  onNavigate,
  onRestoreClosedTab,
  onRestoreSession,
  onSaveCurrentSession,
  onDeleteSavedSession,
  onDeleteClosedTab,
  onDeleteHistoryItem,
  onClearHistory,
  onClearClosedTabs,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [savingSession, setSavingSession] = useState(false);
  const [sessionNameDraft, setSessionNameDraft] = useState('');

  const q = searchQuery.trim().toLowerCase();

  const filteredClosedTabs = useMemo(
    () =>
      closedTabs.filter(
        (c) =>
          !q ||
          c.title.toLowerCase().includes(q) ||
          c.url.toLowerCase().includes(q) ||
          (c.groupName && c.groupName.toLowerCase().includes(q))
      ),
    [closedTabs, q]
  );

  const filteredSavedSessions = useMemo(
    () =>
      savedSessions.filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.tabs.some(
            (tb) => tb.title.toLowerCase().includes(q) || tb.url.toLowerCase().includes(q)
          )
      ),
    [savedSessions, q]
  );

  const sessionClusters = useMemo<TimelineSessionCluster[]>(() => {
    const combined: TimelineEvent[] = [];

    if (filter === 'all' || filter === 'sessions') {
      for (const h of history) {
        if (
          q &&
          !h.title.toLowerCase().includes(q) &&
          !h.url.toLowerCase().includes(q)
        ) {
          continue;
        }
        combined.push({
          id: `v-${h.id}`,
          kind: 'visited',
          title: h.title,
          url: h.url,
          timestamp: h.visitedAt,
          sourceId: h.id,
        });
      }
    }

    if (filter === 'all' || filter === 'closed' || filter === 'sessions') {
      for (const c of filteredClosedTabs) {
        combined.push({
          id: `c-${c.id}`,
          kind: 'closed',
          title: c.title,
          url: c.url,
          timestamp: c.closedAt,
          groupName: c.groupName,
          groupColor: c.groupColor,
          sourceId: c.id,
        });
      }
    }

    combined.sort((a, b) => b.timestamp - a.timestamp);
    if (combined.length === 0) return [];

    const SESSION_GAP_MS = 45 * 60 * 1000;
    const clusters: TimelineSessionCluster[] = [];
    let currentEvents: TimelineEvent[] = [combined[0]];

    const pushCluster = (events: TimelineEvent[], index: number) => {
      const startTs = events[events.length - 1].timestamp;
      const endTs = events[0].timestamp;
      const day = formatDayLabel(endTs);
      const startTime = formatClockTime(startTs);
      const endTime = formatClockTime(endTs);
      const timeRange = startTime === endTime ? startTime : `${startTime} – ${endTime}`;

      const seenUrls = new Set<string>();
      const uniqueTabs: Array<{ title: string; url: string }> = [];
      let closedCount = 0;
      let explicitGroupName: string | undefined;
      let explicitColor: TabGroupColor | undefined;

      for (const ev of events) {
        if (ev.kind === 'closed') {
          closedCount += 1;
          if (!explicitGroupName && ev.groupName) explicitGroupName = ev.groupName;
          if (!explicitColor && ev.groupColor) explicitColor = ev.groupColor;
        }
        if (!seenUrls.has(ev.url)) {
          seenUrls.add(ev.url);
          uniqueTabs.push({ title: ev.title, url: ev.url });
        }
      }

      const label = explicitGroupName
        ? `${day} · ${explicitGroupName}`
        : `${day} Research Session`;

      clusters.push({
        id: `sess-${startTs}-${index}`,
        label,
        timeRange,
        startTs,
        endTs,
        events,
        uniqueTabs,
        closedCount,
        groupColor: explicitColor || SESSION_COLORS[index % SESSION_COLORS.length],
      });
    };

    for (let i = 1; i < combined.length; i++) {
      const prev = combined[i - 1];
      const curr = combined[i];
      const sameDay = formatDayLabel(prev.timestamp) === formatDayLabel(curr.timestamp);
      if (sameDay && prev.timestamp - curr.timestamp <= SESSION_GAP_MS) {
        currentEvents.push(curr);
      } else {
        pushCluster(currentEvents, clusters.length);
        currentEvents = [curr];
      }
    }
    pushCluster(currentEvents, clusters.length);

    return clusters;
  }, [history, filteredClosedTabs, filter, q]);

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultName = `Research Session (${formatClockTime(Date.now())})`;
    onSaveCurrentSession(sessionNameDraft.trim() || defaultName);
    setSessionNameDraft('');
    setSavingSession(false);
  };

  return (
    <div
      className={`w-full h-full overflow-y-auto velo-scroll ${
        isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">History & Session Timeline</h1>
            <p className="text-xs sm:text-sm opacity-65 tabular-nums">
              {sessionClusters.length} {sessionClusters.length === 1 ? 'session' : 'sessions'} ·{' '}
              {history.length} visited pages · {closedTabs.length} closed tabs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {openResearchTabCount > 0 && (
              <button
                type="button"
                onClick={() => setSavingSession(!savingSession)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap shrink-0 transition-colors"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Save Open Tabs ({openResearchTabCount})</span>
              </button>
            )}

            {(history.length > 0 || closedTabs.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  onClearClosedTabs();
                }}
                className="px-3.5 py-2 rounded-lg border border-rose-500/30 text-rose-500 text-xs font-medium hover:bg-rose-500/10 whitespace-nowrap shrink-0 transition-colors"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Save Current Open Tabs Snapshot Form */}
        {savingSession && (
          <form
            onSubmit={handleSaveSubmit}
            className={`p-4 rounded-xl border flex flex-wrap items-center gap-3 ${
              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
            }`}
          >
            <FolderKanban className="w-4 h-4 text-blue-500 shrink-0" />
            <input
              type="text"
              value={sessionNameDraft}
              onChange={(e) => setSessionNameDraft(e.target.value)}
              placeholder={`Name this ${openResearchTabCount}-tab research session (e.g. API Architecture)...`}
              autoFocus
              className={`flex-1 min-w-[200px] px-3 py-2 text-xs sm:text-sm rounded-lg border focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
              }`}
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
              >
                Save Snapshot
              </button>
              <button
                type="button"
                onClick={() => setSavingSession(false)}
                className="px-3 py-2 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[240px] ${
              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
            }`}
          >
            <Search className="w-4 h-4 opacity-50 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter sessions, closed tabs, domains, or groups..."
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-0.5 rounded opacity-60 hover:opacity-100"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            className={`flex items-center gap-1 p-1 rounded-xl border shrink-0 ${
              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
            }`}
          >
            {(
              [
                { id: 'all', label: 'All Activity' },
                { id: 'sessions', label: 'Sessions' },
                { id: 'closed', label: `Closed (${closedTabs.length})` },
                { id: 'saved', label: `Saved (${savedSessions.length})` },
              ] as Array<{ id: TimelineFilter; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  filter === item.id
                    ? 'bg-blue-600 text-white'
                    : 'opacity-75 hover:opacity-100 hover:bg-current/5'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Recently Closed Quick Reopen Strip */}
        {(filter === 'all' || filter === 'closed') && filteredClosedTabs.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-blue-500" />
                <h2 className="text-sm font-semibold">Recently Closed Tabs</h2>
                <span className="text-xs opacity-60 tabular-nums">
                  · {filteredClosedTabs.length} ready to restore
                </span>
              </div>
              {filteredClosedTabs.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onRestoreSession(
                      filteredClosedTabs.slice(0, 8).map((c) => ({ title: c.title, url: c.url })),
                      'Restored Closed Tabs',
                      filteredClosedTabs[0]?.groupColor || 'blue'
                    )
                  }
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  Reopen All Recent
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredClosedTabs.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border ${
                    isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-semibold truncate">{item.title}</div>
                    <div className="flex items-center gap-1.5 text-[11px] opacity-65 truncate tabular-nums">
                      {item.groupColor && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: GROUP_HEX[item.groupColor] }}
                        />
                      )}
                      {item.groupName && (
                        <>
                          <span className="truncate font-medium">{item.groupName}</span>
                          <span>·</span>
                        </>
                      )}
                      <span className="truncate">{getDomainFromUrl(item.url)}</span>
                      <span>·</span>
                      <span className="shrink-0">{formatRelativeTime(item.closedAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreClosedTab(item)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600/12 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reopen</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteClosedTab(item.id)}
                      className="p-1.5 rounded-lg opacity-45 hover:opacity-100 hover:text-rose-500"
                      aria-label={`Remove ${item.title}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Saved Research Session Snapshots */}
        {(filter === 'all' || filter === 'saved') && filteredSavedSessions.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-emerald-500" />
              <h2 className="text-sm font-semibold">Saved Research Sessions</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredSavedSessions.map((snap) => (
                <div
                  key={snap.id}
                  className={`p-4 rounded-xl border space-y-3 ${
                    isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{snap.name}</div>
                      <div className="text-xs opacity-60 tabular-nums">
                        {snap.tabs.length} {snap.tabs.length === 1 ? 'tab' : 'tabs'} · Saved{' '}
                        {formatRelativeTime(snap.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onRestoreSession(
                            snap.tabs.map((tb) => ({ title: tb.title, url: tb.url })),
                            snap.name,
                            snap.tabs[0]?.groupColor || 'emerald'
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 whitespace-nowrap shrink-0"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Restore Group</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedSession(snap.id)}
                        className="p-1.5 rounded-lg opacity-50 hover:opacity-100 hover:text-rose-500"
                        aria-label={`Delete ${snap.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1 pt-2 border-t border-current/10">
                    {snap.tabs.slice(0, 4).map((tb, idx) => (
                      <div
                        key={`${tb.url}-${idx}`}
                        className="flex items-center justify-between gap-2 text-xs opacity-80"
                      >
                        <button
                          type="button"
                          onClick={() => onNavigate(tb.url, true)}
                          className="truncate hover:underline text-left flex-1"
                        >
                          {tb.title}
                        </button>
                        <span className="text-[11px] opacity-55 shrink-0">
                          {getDomainFromUrl(tb.url)}
                        </span>
                      </div>
                    ))}
                    {snap.tabs.length > 4 && (
                      <div className="text-[11px] opacity-55 tabular-nums">
                        +{snap.tabs.length - 4} more tabs
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Chronological Visual Session Timeline */}
        {filter !== 'saved' && (
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 opacity-70" />
              <h2 className="text-sm font-semibold">Chronological Session Timeline</h2>
            </div>

            {sessionClusters.length === 0 ? (
              <div
                className={`p-10 rounded-xl border text-center space-y-2 ${
                  isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
                }`}
              >
                <Clock className="w-6 h-6 mx-auto opacity-45" />
                <div className="text-sm font-medium">No matching timeline activity</div>
                <p className="text-xs opacity-60">
                  Visited sites and closed tabs automatically group here into restorable research
                  sessions.
                </p>
              </div>
            ) : (
              <div className="relative pl-7 sm:pl-9 space-y-6">
                {/* Continuous Vertical Timeline Rail */}
                <div
                  aria-hidden="true"
                  className={`absolute left-3 sm:left-4 top-2 bottom-4 w-px ${
                    isDark ? 'bg-zinc-800' : 'bg-slate-200'
                  }`}
                />

                {sessionClusters.map((cluster) => (
                  <div key={cluster.id} className="relative space-y-2.5">
                    {/* Timeline Node Marker */}
                    <div
                      aria-hidden="true"
                      className={`absolute -left-7 sm:-left-9 top-1 w-6 h-6 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center ${
                        isDark ? 'bg-zinc-900 border-zinc-700' : 'bg-white border-slate-300'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: GROUP_HEX[cluster.groupColor] }}
                      />
                    </div>

                    {/* Session Header Card */}
                    <div
                      className={`rounded-xl border overflow-hidden ${
                        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div
                        className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b ${
                          isDark
                            ? 'bg-zinc-900/90 border-zinc-800'
                            : 'bg-slate-50/80 border-slate-200'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-semibold truncate">{cluster.label}</div>
                          <div className="text-xs opacity-65 font-mono tabular-nums">
                            {cluster.timeRange} · {cluster.uniqueTabs.length}{' '}
                            {cluster.uniqueTabs.length === 1 ? 'site' : 'sites'}
                            {cluster.closedCount > 0 ? ` · ${cluster.closedCount} closed` : ''}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            onRestoreSession(
                              cluster.uniqueTabs,
                              cluster.label,
                              cluster.groupColor
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-600/30 bg-blue-600/10 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Restore Session ({cluster.uniqueTabs.length})</span>
                        </button>
                      </div>

                      {/* Chronological Events inside this Session */}
                      <div className="divide-y divide-current/8">
                        {cluster.events.map((ev) => (
                          <div
                            key={ev.id}
                            className="group flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-current/[0.03] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span className="text-[11px] font-mono tabular-nums opacity-55 w-16 shrink-0">
                                {formatClockTime(ev.timestamp)}
                              </span>

                              <button
                                type="button"
                                onClick={() =>
                                  ev.kind === 'closed'
                                    ? onRestoreClosedTab({
                                        id: ev.sourceId,
                                        title: ev.title,
                                        url: ev.url,
                                        closedAt: ev.timestamp,
                                        groupName: ev.groupName,
                                        groupColor: ev.groupColor,
                                      })
                                    : onNavigate(ev.url)
                                }
                                className="min-w-0 flex-1 text-left"
                              >
                                <div className="text-xs sm:text-sm font-medium truncate">
                                  {ev.title}
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] opacity-60 truncate">
                                  <span className="truncate">{getDomainFromUrl(ev.url)}</span>
                                  <span>·</span>
                                  <span
                                    className={
                                      ev.kind === 'closed'
                                        ? 'text-blue-600 dark:text-blue-400 font-medium'
                                        : ''
                                    }
                                  >
                                    {ev.kind === 'closed' ? 'Closed Tab' : 'Visited'}
                                  </span>
                                  {ev.groupName && (
                                    <>
                                      <span>·</span>
                                      <span className="truncate">{ev.groupName}</span>
                                    </>
                                  )}
                                </div>
                              </button>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {ev.kind === 'closed' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRestoreClosedTab({
                                      id: ev.sourceId,
                                      title: ev.title,
                                      url: ev.url,
                                      closedAt: ev.timestamp,
                                      groupName: ev.groupName,
                                      groupColor: ev.groupColor,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-current/15 text-[11px] font-medium hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-colors whitespace-nowrap shrink-0"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onNavigate(ev.url, true)}
                                  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-current/10 transition-opacity"
                                  title="Open in new tab"
                                  aria-label={`Open ${ev.title} in new tab`}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  ev.kind === 'closed'
                                    ? onDeleteClosedTab(ev.sourceId)
                                    : onDeleteHistoryItem(ev.sourceId)
                                }
                                className="opacity-45 group-hover:opacity-100 p-1.5 rounded-lg hover:text-rose-500 transition-opacity"
                                aria-label={`Delete ${ev.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
