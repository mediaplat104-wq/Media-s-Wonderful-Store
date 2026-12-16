import {
  Check,
  Cpu,
  Download,
  Globe,
  Layout,
  Palette,
  RotateCcw,
  Search,
  Shield,
  Snowflake,
  Trash2,
  Upload,
  User,
  X,
  Zap,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import {
  FONT_FAMILIES,
  PAGE_STYLE_CONFIGS,
  SEARCH_ENGINES,
  WALLPAPER_OPTIONS,
} from '../data/presets';
import {
  BrowserSettings,
  BrowserTab,
  FontFamilyId,
  LanguageId,
  PageStyleId,
  SearchBarStyleId,
  SearchEngineId,
  UserProfile,
} from '../types/browser';
import { isSettingsDark } from '../utils/color';

interface SettingsDashboardProps {
  settings: BrowserSettings;
  tabs: BrowserTab[];
  customWallpaperUrl: string | null;
  profiles: UserProfile[];
  activeProfile: UserProfile;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onFreezeInactiveTabs: () => void;
  onWakeAllTabs: () => void;
  onApplyPageStyle: (styleId: PageStyleId) => void;
  onUploadWallpaper: (file: File) => void;
  onUpdateProfile: (profileId: string, patch: Partial<UserProfile>) => void;
  onSelectProfile: (profileId: string) => void;
  onCreateProfile: (name: string, email: string, role: string) => void;
  onClearHistory: () => void;
  onClearDownloads: () => void;
  onClearSitePermissions: () => void;
  onExportData: () => void;
  onResetAll: () => void;
}

type SettingsTabId =
  | 'appearance'
  | 'homepage'
  | 'performance'
  | 'search'
  | 'privacy'
  | 'downloads'
  | 'language'
  | 'account';

const SECTIONS: Array<{
  id: SettingsTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'appearance', label: 'Appearance & Styles', icon: Palette },
  { id: 'homepage', label: 'Homepage & Layout', icon: Layout },
  { id: 'performance', label: 'Memory & Tab Freezing', icon: Cpu },
  { id: 'search', label: 'Search & Address Bar', icon: Search },
  { id: 'privacy', label: 'Privacy & Security', icon: Shield },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'language', label: 'Language & Region', icon: Globe },
  { id: 'account', label: 'Profile & Account', icon: User },
];

export const SettingsDashboard: React.FC<SettingsDashboardProps> = ({
  settings,
  tabs,
  customWallpaperUrl,
  profiles,
  activeProfile,
  onUpdateSettings,
  onFreezeInactiveTabs,
  onWakeAllTabs,
  onApplyPageStyle,
  onUploadWallpaper,
  onUpdateProfile,
  onSelectProfile,
  onCreateProfile,
  onClearHistory,
  onClearDownloads,
  onClearSitePermissions,
  onExportData,
  onResetAll,
}) => {
  const [section, setSection] = useState<SettingsTabId>('appearance');
  const [profileName, setProfileName] = useState(activeProfile.name);
  const [profileEmail, setProfileEmail] = useState(activeProfile.email);
  const [newProfileName, setNewProfileName] = useState('');
  const [newExcludedDomain, setNewExcludedDomain] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isDark = isSettingsDark(settings);

  const cardClass = isDark
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-white border-slate-200 text-slate-900';

  const inputClass = isDark
    ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
    : 'bg-slate-50 border-slate-200 text-slate-900';

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile(activeProfile.id, {
      name: profileName.trim() || activeProfile.name,
      email: profileEmail.trim() || activeProfile.email,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleAddProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    onCreateProfile(newProfileName.trim(), 'user@velobrowser.app', 'Custom Profile');
    setNewProfileName('');
  };

  return (
    <div
      className={`w-full h-full overflow-y-auto velo-scroll ${
        isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 flex flex-col md:flex-row gap-8">
        {/* Left Navigation */}
        <aside className="w-full md:w-64 shrink-0 space-y-1">
          <div className="px-3 pb-4">
            <h1 className="text-2xl font-bold tracking-tight" style={{ fontFamily: 'var(--velo-font-display)' }}>
              Settings
            </h1>
            <p className="text-xs opacity-65 mt-1">
              Customize Velo Browser appearance, privacy, and preferences
            </p>
          </div>
          <nav className="flex md:flex-col gap-1 overflow-x-auto pb-2 md:pb-0">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-blue-600 text-white'
                      : isDark
                      ? 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-950'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Settings Panel */}
        <main className="flex-1 min-w-0 space-y-6">
          {section === 'appearance' && (
            <>
              <div className={`rounded-2xl border p-6 space-y-4 ${cardClass}`}>
                <div>
                  <h2 className="text-base font-semibold">Browser & Homepage Page Style</h2>
                  <p className="text-xs opacity-65 mt-0.5">
                    Select any of the 8 visual themes to restyle your browser chrome and homepage.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(Object.keys(PAGE_STYLE_CONFIGS) as PageStyleId[]).map((pid) => {
                    const cfg = PAGE_STYLE_CONFIGS[pid];
                    const active = settings.pageStyle === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => onApplyPageStyle(pid)}
                        className={`p-3.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-blue-600 ring-2 ring-blue-500/30'
                            : 'border-current/15 hover:border-current/35'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2.5">
                          <span className="text-sm font-semibold">{cfg.name}</span>
                          <div className="flex -space-x-1">
                            {cfg.swatchColors.map((c, idx) => (
                              <span
                                key={idx}
                                className="w-3.5 h-3.5 rounded-full border border-black/20"
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-xs opacity-65">{cfg.tagline}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={`rounded-2xl border p-6 space-y-5 ${cardClass}`}>
                <h2 className="text-base font-semibold">Typography & Interface</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-sm">
                    <span className="text-xs font-medium opacity-70">Interface Font</span>
                    <select
                      value={settings.fontFamily}
                      onChange={(e) =>
                        onUpdateSettings({ fontFamily: e.target.value as FontFamilyId })
                      }
                      className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                    >
                      {Object.entries(FONT_FAMILIES).map(([id, f]) => (
                        <option key={id} value={id}>
                          {f.label} — {f.sample}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1.5 text-sm">
                    <span className="text-xs font-medium opacity-70">Font Size Scale</span>
                    <select
                      value={settings.fontSize}
                      onChange={(e) =>
                        onUpdateSettings({
                          fontSize: e.target.value as BrowserSettings['fontSize'],
                        })
                      }
                      className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                    >
                      <option value="small">Small (Compact)</option>
                      <option value="medium">Medium (Default)</option>
                      <option value="large">Large (Accessible)</option>
                    </select>
                  </label>

                  <label className="space-y-1.5 text-sm">
                    <span className="text-xs font-medium opacity-70">Sidebar Position</span>
                    <select
                      value={settings.sidebarPosition}
                      onChange={(e) =>
                        onUpdateSettings({
                          sidebarPosition: e.target.value as 'left' | 'right',
                        })
                      }
                      className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                    >
                      <option value="left">Left Side</option>
                      <option value="right">Right Side</option>
                    </select>
                  </label>

                  <div className="flex items-center justify-between pt-4">
                    <div>
                      <div className="text-sm font-medium">Show Bookmarks Bar</div>
                      <div className="text-xs opacity-60">Pin quick bookmarks under toolbar</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.showBookmarksBar}
                      onChange={(e) => onUpdateSettings({ showBookmarksBar: e.target.checked })}
                      className="w-4 h-4 accent-blue-600"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <div>
                      <div className="text-sm font-medium">Auto-Nest New Tabs in Tree View</div>
                      <div className="text-xs opacity-60">
                        Automatically nest links opened in new tabs under their parent tab
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.autoNestChildTabs}
                      onChange={(e) => onUpdateSettings({ autoNestChildTabs: e.target.checked })}
                      className="w-4 h-4 accent-blue-600"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'homepage' && (
            <div className={`rounded-2xl border p-6 space-y-6 ${cardClass}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold">Homepage Background & Layout</h2>
                  <p className="text-xs opacity-65 mt-0.5">
                    Choose a curated backdrop, upload your own photo, or toggle grid vs list view.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Background</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadWallpaper(f);
                  }}
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {WALLPAPER_OPTIONS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => onUpdateSettings({ wallpaperId: wp.id })}
                    className={`rounded-xl overflow-hidden border text-left transition-all ${
                      settings.wallpaperId === wp.id
                        ? 'ring-2 ring-blue-600 border-blue-600'
                        : 'border-current/15'
                    }`}
                  >
                    <div className="h-20 w-full">
                      {wp.type === 'image' && wp.src ? (
                        <img
                          src={wp.src}
                          alt={wp.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className={`w-full h-full ${wp.cssValue}`} />
                      )}
                    </div>
                    <div className="px-2.5 py-1.5 text-xs font-medium truncate">{wp.label}</div>
                  </button>
                ))}
                {customWallpaperUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ wallpaperId: 'custom-upload' })}
                    className={`rounded-xl overflow-hidden border text-left ${
                      settings.wallpaperId === 'custom-upload'
                        ? 'ring-2 ring-blue-600 border-blue-600'
                        : 'border-current/15'
                    }`}
                  >
                    <img
                      src={customWallpaperUrl}
                      alt="Uploaded wallpaper"
                      className="h-20 w-full object-cover"
                    />
                    <div className="px-2.5 py-1.5 text-xs font-medium truncate">Personal Photo</div>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-current/10">
                <label className="space-y-1.5 text-sm">
                  <span className="text-xs font-medium opacity-70">Shortcuts Layout</span>
                  <select
                    value={settings.shortcutsLayout}
                    onChange={(e) =>
                      onUpdateSettings({ shortcutsLayout: e.target.value as 'grid' | 'list' })
                    }
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                  >
                    <option value="grid">Grid Tiles</option>
                    <option value="list">Compact List</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-sm">
                  <span className="text-xs font-medium opacity-70">Search Bar Style</span>
                  <select
                    value={settings.searchBarStyle}
                    onChange={(e) =>
                      onUpdateSettings({ searchBarStyle: e.target.value as SearchBarStyleId })
                    }
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                  >
                    <option value="elevated">Elevated</option>
                    <option value="classic">Classic</option>
                    <option value="glass">Glass</option>
                    <option value="minimal">Minimal Underline</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {section === 'performance' && (() => {
            const frozenTabs = tabs.filter((tb) => tb.isFrozen);
            const activeTabsCount = tabs.length - frozenTabs.length;
            const ramSavedMb = frozenTabs.reduce((sum, tb) => sum + (tb.estimatedMemoryMb || 90), 0);
            const handleAddExcludedDomain = (e: React.FormEvent) => {
              e.preventDefault();
              const clean = newExcludedDomain
                .trim()
                .toLowerCase()
                .replace(/^https?:\/\//, '')
                .replace(/\/.*$/, '');
              if (!clean) return;
              if (!settings.neverFreezeDomains.includes(clean)) {
                onUpdateSettings({
                  neverFreezeDomains: [...settings.neverFreezeDomains, clean],
                });
              }
              setNewExcludedDomain('');
            };

            return (
              <div className="space-y-6">
                <div className={`rounded-2xl border p-6 space-y-5 ${cardClass}`}>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-semibold">Memory Saver &amp; Tab Suspension</h2>
                      <p className="text-xs opacity-65 mt-0.5">
                        Automatically or manually hibernate inactive background tabs to reduce RAM and CPU load.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={onFreezeInactiveTabs}
                        disabled={activeTabsCount <= 1}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        <Snowflake className="w-3.5 h-3.5" />
                        <span>Freeze Inactive Tabs</span>
                      </button>
                      {frozenTabs.length > 0 && (
                        <button
                          type="button"
                          onClick={onWakeAllTabs}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                        >
                          <Zap className="w-3.5 h-3.5 text-amber-500" />
                          <span>Wake All ({frozenTabs.length})</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-current/10">
                    <div>
                      <div className="text-xs opacity-60">Active Tabs</div>
                      <div className="text-2xl font-semibold font-mono tabular-nums mt-0.5">
                        {activeTabsCount}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs opacity-60">Frozen Tabs</div>
                      <div className="text-2xl font-semibold font-mono tabular-nums text-sky-500 mt-0.5">
                        {frozenTabs.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs opacity-60">Estimated RAM Freed</div>
                      <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-500 mt-0.5">
                        ~{ramSavedMb} MB
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                      <div>
                        <div className="text-sm font-medium">Automatic Tab Freezing</div>
                        <div className="text-xs opacity-60">
                          Suspend background tabs automatically after they sit idle
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.autoFreezeTabs}
                        onChange={(e) => onUpdateSettings({ autoFreezeTabs: e.target.checked })}
                        className="w-4 h-4 accent-blue-600"
                      />
                    </label>

                    <label className="block space-y-1.5 text-sm max-w-sm">
                      <span className="text-xs font-medium opacity-70">
                        Freeze Inactive Tabs After
                      </span>
                      <select
                        value={String(settings.autoFreezeMinutes)}
                        disabled={!settings.autoFreezeTabs}
                        onChange={(e) =>
                          onUpdateSettings({ autoFreezeMinutes: Number(e.target.value) })
                        }
                        className={`w-full rounded-xl border px-3 py-2.5 text-sm disabled:opacity-50 ${inputClass}`}
                      >
                        <option value="0.5">30 seconds (Quick Test)</option>
                        <option value="1">1 minute</option>
                        <option value="5">5 minutes</option>
                        <option value="15">15 minutes (Recommended)</option>
                        <option value="30">30 minutes</option>
                        <option value="60">1 hour</option>
                      </select>
                    </label>

                    <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                      <div>
                        <div className="text-sm font-medium">Keep Pinned Tabs Active</div>
                        <div className="text-xs opacity-60">
                          Prevent pinned tabs from being automatically suspended
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={!settings.freezePinnedTabs}
                        onChange={(e) =>
                          onUpdateSettings({ freezePinnedTabs: !e.target.checked })
                        }
                        className="w-4 h-4 accent-blue-600"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                      <div>
                        <div className="text-sm font-medium">Keep Audio/Video Tabs Active</div>
                        <div className="text-xs opacity-60">
                          Never suspend background tabs while media is actively playing
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={!settings.freezePlayingMediaTabs}
                        onChange={(e) =>
                          onUpdateSettings({ freezePlayingMediaTabs: !e.target.checked })
                        }
                        className="w-4 h-4 accent-blue-600"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                      <div>
                        <div className="text-sm font-medium">Auto-Wake Frozen Tabs on Click</div>
                        <div className="text-xs opacity-60">
                          Immediately reload frozen tabs when selected instead of showing the suspended summary screen
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.autoWakeFrozenTabs}
                        onChange={(e) =>
                          onUpdateSettings({ autoWakeFrozenTabs: e.target.checked })
                        }
                        className="w-4 h-4 accent-blue-600"
                      />
                    </label>
                  </div>
                </div>

                <div className={`rounded-2xl border p-6 space-y-4 ${cardClass}`}>
                  <div>
                    <h3 className="text-sm font-semibold">Always Keep Active Sites</h3>
                    <p className="text-xs opacity-60 mt-0.5">
                      Domains listed here will never be automatically frozen in the background.
                    </p>
                  </div>

                  <form onSubmit={handleAddExcludedDomain} className="flex gap-2 max-w-md">
                    <input
                      type="text"
                      value={newExcludedDomain}
                      onChange={(e) => setNewExcludedDomain(e.target.value)}
                      placeholder="e.g. docs.google.com or github.com"
                      className={`flex-1 rounded-xl border px-3 py-2 text-xs ${inputClass}`}
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl border border-current/20 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                    >
                      Add Site
                    </button>
                  </form>

                  {settings.neverFreezeDomains.length === 0 ? (
                    <p className="text-xs opacity-55">No excluded domains added yet.</p>
                  ) : (
                    <div className="divide-y divide-current/10">
                      {settings.neverFreezeDomains.map((dom) => (
                        <div
                          key={dom}
                          className="py-2 flex items-center justify-between gap-3 text-xs"
                        >
                          <span className="font-medium">{dom}</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                neverFreezeDomains: settings.neverFreezeDomains.filter(
                                  (d) => d !== dom
                                ),
                              })
                            }
                            className="p-1 rounded opacity-60 hover:opacity-100 hover:text-rose-500"
                            aria-label={`Remove ${dom}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {section === 'search' && (
            <div className={`rounded-2xl border p-6 space-y-5 ${cardClass}`}>
              <h2 className="text-base font-semibold">Search Engine & Address Bar</h2>
              <label className="block space-y-1.5 text-sm">
                <span className="text-xs font-medium opacity-70">Default Search Engine</span>
                <select
                  value={settings.searchEngine}
                  onChange={(e) =>
                    onUpdateSettings({ searchEngine: e.target.value as SearchEngineId })
                  }
                  className={`w-full max-w-sm rounded-xl border px-3 py-2.5 text-sm ${inputClass}`}
                >
                  {Object.entries(SEARCH_ENGINES).map(([id, eng]) => (
                    <option key={id} value={id}>
                      {eng.name} ({eng.domain})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center justify-between py-2 max-w-md cursor-pointer">
                <div>
                  <div className="text-sm font-medium">Open homepage searches in new tab</div>
                  <div className="text-xs opacity-60">Keep your homepage open while browsing</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.openSearchInNewTab}
                  onChange={(e) => onUpdateSettings({ openSearchInNewTab: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            </div>
          )}

          {section === 'privacy' && (
            <div className="space-y-6">
              <div className={`rounded-2xl border p-6 space-y-4 ${cardClass}`}>
                <h2 className="text-base font-semibold">Privacy & Security Controls</h2>
                <label className="flex items-center justify-between py-2 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">Block Third-Party Trackers & Ads</div>
                    <div className="text-xs opacity-60">
                      Strip known analytics and ad network scripts in Proxy View
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.blockTrackers}
                    onChange={(e) => onUpdateSettings({ blockTrackers: e.target.checked })}
                    className="w-4 h-4 accent-blue-600"
                  />
                </label>

                <label className="flex items-center justify-between py-2 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">HTTPS-Only Mode</div>
                    <div className="text-xs opacity-60">
                      Upgrade unencrypted website addresses automatically
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.httpsOnly}
                    onChange={(e) => onUpdateSettings({ httpsOnly: e.target.checked })}
                    className="w-4 h-4 accent-blue-600"
                  />
                </label>

                <div className="pt-4 border-t border-current/10 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-rose-500/30 text-rose-500 text-xs font-medium hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Browsing History</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearSitePermissions}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-current/15 text-xs font-medium hover:bg-current/5"
                  >
                    <span>Reset Site Permissions</span>
                  </button>
                </div>
              </div>

              <div className={`rounded-2xl border p-6 space-y-3 ${cardClass}`}>
                <h3 className="text-sm font-semibold">Custom Site Permissions</h3>
                {Object.keys(settings.sitePermissions).length === 0 ? (
                  <p className="text-xs opacity-60">
                    No custom per-site overrides yet. Click the padlock icon in the address bar on
                    any website to customize JavaScript, cookies, location, or camera permissions.
                  </p>
                ) : (
                  <div className="divide-y divide-current/10">
                    {Object.values(settings.sitePermissions).map((perm) => (
                      <div
                        key={perm.domain}
                        className="py-2.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <span className="font-medium">{perm.domain}</span>
                        <span className="opacity-70">
                          JS: {perm.javascript ? 'On' : 'Off'} · Cookies:{' '}
                          {perm.cookies ? 'On' : 'Off'} · Location: {perm.location}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'downloads' && (
            <div className={`rounded-2xl border p-6 space-y-4 ${cardClass}`}>
              <h2 className="text-base font-semibold">Downloads & Files</h2>
              <label className="flex items-center justify-between py-2 cursor-pointer">
                <div>
                  <div className="text-sm font-medium">Ask where to save each file</div>
                  <div className="text-xs opacity-60">Prompt before saving snapshots and files</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.askWhereToSave}
                  onChange={(e) => onUpdateSettings({ askWhereToSave: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>

              <label className="flex items-center justify-between py-2 cursor-pointer">
                <div>
                  <div className="text-sm font-medium">Clear completed downloads on exit</div>
                  <div className="text-xs opacity-60">Keep downloads list minimal across sessions</div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.clearDownloadsOnExit}
                  onChange={(e) => onUpdateSettings({ clearDownloadsOnExit: e.target.checked })}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onClearDownloads}
                  className="px-3.5 py-2 rounded-xl border border-rose-500/30 text-rose-500 text-xs font-medium hover:bg-rose-500/10"
                >
                  Clear Downloads History
                </button>
              </div>
            </div>
          )}

          {section === 'language' && (
            <div className={`rounded-2xl border p-6 space-y-4 ${cardClass}`}>
              <h2 className="text-base font-semibold">Browser Language</h2>
              <p className="text-xs opacity-65">
                Choose the display language for Velo Browser menus, controls, and homepage labels.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl">
                {(
                  [
                    { id: 'en', name: 'English', native: 'English' },
                    { id: 'es', name: 'Spanish', native: 'Español' },
                    { id: 'fr', name: 'French', native: 'Français' },
                    { id: 'de', name: 'German', native: 'Deutsch' },
                    { id: 'ja', name: 'Japanese', native: '日本語' },
                  ] as Array<{ id: LanguageId; name: string; native: string }>
                ).map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => onUpdateSettings({ language: lang.id })}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      settings.language === lang.id
                        ? 'border-blue-600 bg-blue-600/10 text-blue-500'
                        : 'border-current/15 hover:border-current/35'
                    }`}
                  >
                    <div className="text-sm font-semibold">{lang.native}</div>
                    <div className="text-xs opacity-65">{lang.name}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {section === 'account' && (
            <div className="space-y-6">
              <div className={`rounded-2xl border p-6 space-y-5 ${cardClass}`}>
                <div className="flex items-center gap-4">
                  <img
                    src={activeProfile.avatarUrl}
                    alt={activeProfile.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover border border-current/15"
                  />
                  <div>
                    <h2 className="text-base font-semibold">{activeProfile.name}</h2>
                    <p className="text-xs opacity-65">
                      {activeProfile.role} · {activeProfile.email}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-sm">
                    <span className="text-xs font-medium opacity-70">Display Name</span>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${inputClass}`}
                    />
                  </label>
                  <label className="space-y-1.5 text-sm">
                    <span className="text-xs font-medium opacity-70">Account Email</span>
                    <input
                      type="email"
                      value={profileEmail}
                      onChange={(e) => setProfileEmail(e.target.value)}
                      className={`w-full rounded-xl border px-3 py-2 text-sm ${inputClass}`}
                    />
                  </label>
                  <div className="sm:col-span-2 flex items-center gap-3">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                    >
                      Save Profile
                    </button>
                    {savedNotice && (
                      <span className="flex items-center gap-1 text-xs text-emerald-500 font-medium">
                        <Check className="w-3.5 h-3.5" />
                        Saved
                      </span>
                    )}
                  </div>
                </form>
              </div>

              <div className={`rounded-2xl border p-6 space-y-4 ${cardClass}`}>
                <h3 className="text-sm font-semibold">Browser Profiles & Data</h3>
                <div className="flex flex-wrap gap-2">
                  {profiles.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectProfile(p.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium ${
                        p.id === activeProfile.id
                          ? 'border-blue-600 bg-blue-600/10 text-blue-500'
                          : 'border-current/15'
                      }`}
                    >
                      <img
                        src={p.avatarUrl}
                        alt={p.name}
                        className="w-5 h-5 rounded-full object-cover"
                      />
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAddProfile} className="flex gap-2 max-w-sm">
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="New profile name..."
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs ${inputClass}`}
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl border border-current/20 text-xs font-medium hover:bg-current/5"
                  >
                    Create
                  </button>
                </form>

                <div className="pt-4 border-t border-current/10 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={onExportData}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-current/15 text-xs font-medium hover:bg-current/5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Browser Backup (JSON)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetAll}
                    className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-rose-500/30 text-rose-500 text-xs font-medium hover:bg-rose-500/10"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Browser to Defaults</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
