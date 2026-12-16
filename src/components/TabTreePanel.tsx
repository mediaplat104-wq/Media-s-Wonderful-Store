import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  EyeOff,
  FolderMinus,
  Globe,
  Home,
  Plus,
  RotateCw,
  Snowflake,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { BrowserTab, TabGroup, TabGroupColor } from '../types/browser';

const GROUP_HEX: Record<TabGroupColor, string> = {
  blue: '#2563EB',
  emerald: '#10B981',
  amber: '#F59E0B',
  rose: '#F43F5E',
  violet: '#8B5CF6',
  cyan: '#06B6D4',
};

interface TabTreePanelProps {
  tabs: BrowserTab[];
  tabGroups: TabGroup[];
  activeTabId: string;
  isDark: boolean;
  searchQuery: string;
  autoNestChildTabs: boolean;
  onSelectTab: (tabId: string) => void;
  onNewRootTab: () => void;
  onNewChildTab: (parentTabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onCloseTabBranch: (tabId: string) => void;
  onToggleMuteTab: (tabId: string) => void;
  onFreezeTab: (tabId: string) => void;
  onWakeTab: (tabId: string) => void;
  onFreezeInactiveTabs: () => void;
  onToggleTreeCollapse: (tabId: string) => void;
  onSetAllCollapsed: (collapsed: boolean) => void;
  onReparentTab: (tabId: string, newParentId: string | null) => void;
  onIndentTab: (tabId: string) => void;
  onOutdentTab: (tabId: string) => void;
  onToggleAutoNest: (enabled: boolean) => void;
}

export const TabTreePanel: React.FC<TabTreePanelProps> = ({
  tabs,
  tabGroups,
  activeTabId,
  isDark,
  searchQuery,
  autoNestChildTabs,
  onSelectTab,
  onNewRootTab,
  onNewChildTab,
  onCloseTab,
  onCloseTabBranch,
  onToggleMuteTab,
  onFreezeTab,
  onWakeTab,
  onFreezeInactiveTabs,
  onToggleTreeCollapse,
  onSetAllCollapsed,
  onReparentTab,
  onIndentTab,
  onOutdentTab,
  onToggleAutoNest,
}) => {
  const [draggedTabId, setDraggedTabId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | 'root' | null>(null);

  const tabIdSet = useMemo(() => new Set(tabs.map((t) => t.id)), [tabs]);
  const tabMap = useMemo(() => new Map(tabs.map((t) => [t.id, t])), [tabs]);
  const groupMap = useMemo(() => new Map(tabGroups.map((g) => [g.id, g])), [tabGroups]);

  const { roots, childrenByParent } = useMemo(() => {
    const map = new Map<string, BrowserTab[]>();
    const rootList: BrowserTab[] = [];
    for (const tab of tabs) {
      const pid = tab.parentTabId && tabIdSet.has(tab.parentTabId) && tab.parentTabId !== tab.id
        ? tab.parentTabId
        : null;
      if (!pid) {
        rootList.push(tab);
      } else {
        const list = map.get(pid) || [];
        list.push(tab);
        map.set(pid, list);
      }
    }
    return { roots: rootList, childrenByParent: map };
  }, [tabs, tabIdSet]);

  const q = searchQuery.trim().toLowerCase();

  const visibleIds = useMemo(() => {
    if (!q) return null;
    const set = new Set<string>();
    for (const tab of tabs) {
      if (tab.title.toLowerCase().includes(q) || tab.url.toLowerCase().includes(q)) {
        let curr: BrowserTab | undefined = tab;
        const guard = new Set<string>();
        while (curr && !guard.has(curr.id)) {
          guard.add(curr.id);
          set.add(curr.id);
          curr = curr.parentTabId ? tabMap.get(curr.parentTabId) : undefined;
        }
      }
    }
    return set;
  }, [tabs, tabMap, q]);

  const countDescendants = (tabId: string, seen = new Set<string>()): number => {
    if (seen.has(tabId)) return 0;
    seen.add(tabId);
    const kids = childrenByParent.get(tabId) || [];
    let total = kids.length;
    for (const k of kids) {
      total += countDescendants(k.id, seen);
    }
    return total;
  };

  const hasAnyParents = childrenByParent.size > 0;
  const frozenTabs = useMemo(() => tabs.filter((tb) => tb.isFrozen), [tabs]);
  const frozenSavedMb = useMemo(
    () => frozenTabs.reduce((sum, tb) => sum + (tb.estimatedMemoryMb || 90), 0),
    [frozenTabs]
  );
  const canFreezeInactive = tabs.some((tb) => tb.id !== activeTabId && !tb.isFrozen);

  const renderNode = (
    tab: BrowserTab,
    depth: number,
    siblingIndex: number,
    visited: Set<string>
  ): React.ReactNode => {
    if (visited.has(tab.id)) return null;
    if (visibleIds && !visibleIds.has(tab.id)) return null;

    const nextVisited = new Set(visited);
    nextVisited.add(tab.id);

    const children = (childrenByParent.get(tab.id) || []).filter(
      (c) => !visibleIds || visibleIds.has(c.id)
    );
    const hasChildren = children.length > 0;
    const isCollapsed = Boolean(tab.treeCollapsed) && !q;
    const isActive = tab.id === activeTabId;
    const group = tab.groupId ? groupMap.get(tab.groupId) : undefined;
    const isDropTarget = dropTargetId === tab.id && draggedTabId !== tab.id;
    const descendantCount = hasChildren ? countDescendants(tab.id) : 0;

    return (
      <div key={tab.id} className="select-none">
        <div
          draggable
          onDragStart={(e) => {
            setDraggedTabId(tab.id);
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', tab.id);
          }}
          onDragEnd={() => {
            setDraggedTabId(null);
            setDropTargetId(null);
          }}
          onDragOver={(e) => {
            if (!draggedTabId || draggedTabId === tab.id) return;
            e.preventDefault();
            setDropTargetId(tab.id);
          }}
          onDragLeave={() => {
            if (dropTargetId === tab.id) setDropTargetId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (draggedTabId && draggedTabId !== tab.id) {
              onReparentTab(draggedTabId, tab.id);
            }
            setDraggedTabId(null);
            setDropTargetId(null);
          }}
          style={{ paddingLeft: `${Math.min(depth, 5) * 14 + 6}px` }}
          className={`group relative flex items-center gap-1 pr-1.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
            isDropTarget
              ? 'ring-1 ring-blue-500 bg-blue-500/15'
              : isActive
              ? isDark
                ? 'bg-zinc-800 text-white font-medium'
                : 'bg-blue-50 text-blue-950 font-medium'
              : isDark
              ? 'text-zinc-300 hover:bg-zinc-900'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
          onClick={() => onSelectTab(tab.id)}
        >
          {/* Subtle Vertical Depth Guide Lines */}
          {depth > 0 &&
            Array.from({ length: Math.min(depth, 5) }).map((_, lvl) => (
              <span
                key={lvl}
                aria-hidden="true"
                style={{ left: `${lvl * 14 + 13}px` }}
                className={`absolute top-0 bottom-0 w-px ${
                  isDark ? 'bg-zinc-800' : 'bg-slate-200'
                }`}
              />
            ))}

          {/* Expand / Collapse Chevron */}
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleTreeCollapse(tab.id);
              }}
              className="p-0.5 rounded hover:bg-current/10 shrink-0"
              title={isCollapsed ? 'Expand child tabs' : 'Collapse child tabs'}
              aria-label={isCollapsed ? 'Expand child tabs' : 'Collapse child tabs'}
            >
              {isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5 opacity-75" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 opacity-75" />
              )}
            </button>
          ) : (
            <span className="w-4.5 shrink-0" />
          )}

          {/* Group Color Marker + Tab Icon */}
          {group && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: GROUP_HEX[group.color] }}
              title={`Group: ${group.name}`}
            />
          )}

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

          <span className={`truncate flex-1 ${tab.isFrozen ? 'opacity-65 italic' : ''}`}>
            {tab.title}
          </span>

          {tab.isFrozen && (
            <span className="text-[10px] font-mono tabular-nums text-sky-500 shrink-0">
              {tab.estimatedMemoryMb || 90} MB
            </span>
          )}

          {isCollapsed && descendantCount > 0 && (
            <span className="text-[10px] font-mono tabular-nums opacity-65 shrink-0">
              +{descendantCount}
            </span>
          )}

          {(tab.isPlayingMedia || tab.isMuted) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMuteTab(tab.id);
              }}
              className={`p-0.5 rounded shrink-0 ${
                tab.isMuted ? 'text-rose-500' : 'text-blue-500'
              }`}
              title={tab.isMuted ? 'Unmute tab' : 'Mute tab'}
            >
              {tab.isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            </button>
          )}

          {/* Hover Hierarchy & Tab Actions */}
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 shrink-0">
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
              className={`p-0.5 rounded hover:bg-current/10 ${
                tab.isFrozen ? 'text-amber-500' : 'text-sky-500'
              }`}
              title={tab.isFrozen ? 'Wake frozen tab' : 'Freeze tab to save RAM/CPU'}
              aria-label={tab.isFrozen ? `Wake ${tab.title}` : `Freeze ${tab.title}`}
            >
              {tab.isFrozen ? <Zap className="w-3 h-3" /> : <Snowflake className="w-3 h-3" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNewChildTab(tab.id);
              }}
              className="p-0.5 rounded hover:bg-current/10"
              title="New nested child tab"
              aria-label={`Add child tab under ${tab.title}`}
            >
              <Plus className="w-3 h-3" />
            </button>

            {tab.parentTabId && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOutdentTab(tab.id);
                }}
                className="p-0.5 rounded hover:bg-current/10"
                title="Promote level (outdent)"
                aria-label={`Outdent ${tab.title}`}
              >
                <ArrowLeft className="w-3 h-3" />
              </button>
            )}

            {siblingIndex > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onIndentTab(tab.id);
                }}
                className="p-0.5 rounded hover:bg-current/10"
                title="Nest under previous tab (indent)"
                aria-label={`Indent ${tab.title}`}
              >
                <ArrowRight className="w-3 h-3" />
              </button>
            )}

            {hasChildren && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTabBranch(tab.id);
                }}
                className="p-0.5 rounded hover:text-rose-500"
                title="Close tab and all nested children"
                aria-label={`Close branch ${tab.title}`}
              >
                <FolderMinus className="w-3 h-3" />
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCloseTab(tab.id);
              }}
              className="p-0.5 rounded hover:text-rose-500"
              title={hasChildren ? 'Close tab (promotes children)' : 'Close tab'}
              aria-label={`Close ${tab.title}`}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {hasChildren && !isCollapsed && (
          <div className="space-y-0.5 mt-0.5">
            {children.map((child, idx) => renderNode(child, depth + 1, idx, nextVisited))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Tree Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <span className="text-[11px] opacity-65 font-mono tabular-nums">
          {tabs.length} {tabs.length === 1 ? 'tab' : 'tabs'} · {roots.length}{' '}
          {roots.length === 1 ? 'root' : 'roots'}
          {frozenTabs.length > 0 ? ` · ${frozenTabs.length} frozen (${frozenSavedMb} MB)` : ''}
        </span>
        <div className="flex items-center gap-1.5">
          {canFreezeInactive && (
            <button
              type="button"
              onClick={onFreezeInactiveTabs}
              className="inline-flex items-center gap-1 text-[11px] text-sky-500 hover:underline font-medium"
              title="Freeze all background tabs to save RAM and CPU"
            >
              <Snowflake className="w-3 h-3" />
              <span>Freeze Inactive</span>
            </button>
          )}
          {canFreezeInactive && hasAnyParents && (
            <span className="text-[11px] opacity-35">·</span>
          )}
          {hasAnyParents && (
            <>
              <button
                type="button"
                onClick={() => onSetAllCollapsed(false)}
                className="text-[11px] opacity-70 hover:opacity-100 hover:underline"
              >
                Expand
              </button>
              <span className="text-[11px] opacity-35">·</span>
              <button
                type="button"
                onClick={() => onSetAllCollapsed(true)}
                className="text-[11px] opacity-70 hover:opacity-100 hover:underline"
              >
                Collapse
              </button>
            </>
          )}
        </div>
      </div>

      {/* Root Drop Target (visible while dragging) */}
      {draggedTabId && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDropTargetId('root');
          }}
          onDragLeave={() => {
            if (dropTargetId === 'root') setDropTargetId(null);
          }}
          onDrop={(e) => {
            e.preventDefault();
            onReparentTab(draggedTabId, null);
            setDraggedTabId(null);
            setDropTargetId(null);
          }}
          className={`px-2.5 py-2 rounded-lg border border-dashed text-[11px] text-center font-medium transition-colors ${
            dropTargetId === 'root'
              ? 'border-blue-500 bg-blue-500/15 text-blue-500'
              : 'border-current/25 opacity-75'
          }`}
        >
          Drop here to move to top root level
        </div>
      )}

      {/* Vertical Tab Hierarchy */}
      <div className="space-y-0.5">
        {roots.length === 0 || (visibleIds && visibleIds.size === 0) ? (
          <div className="text-center py-6 text-xs opacity-60">No matching open tabs.</div>
        ) : (
          roots.map((rootTab, idx) => renderNode(rootTab, 0, idx, new Set()))
        )}
      </div>

      {/* Add Root Tab + Auto-Nest Preference */}
      <div className="pt-2 border-t border-current/10 space-y-2.5">
        <button
          type="button"
          onClick={onNewRootTab}
          className={`w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            isDark
              ? 'border-zinc-800 hover:bg-zinc-900 text-zinc-200'
              : 'border-slate-200 hover:bg-slate-50 text-slate-800'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Root Tab</span>
        </button>

        <label className="flex items-center justify-between gap-2 text-[11px] opacity-80 cursor-pointer px-0.5">
          <span>Auto-nest links opened in new tabs</span>
          <input
            type="checkbox"
            checked={autoNestChildTabs}
            onChange={(e) => onToggleAutoNest(e.target.checked)}
            className="accent-blue-600 rounded"
          />
        </label>

        <p className="text-[11px] opacity-50 leading-snug px-0.5">
          Drag a tab onto another to nest it, or use + / arrow controls on any row.
        </p>
      </div>
    </div>
  );
};
