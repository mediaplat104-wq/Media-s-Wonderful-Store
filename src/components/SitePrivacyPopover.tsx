import {
  Camera,
  Code2,
  Cookie,
  ExternalLink,
  Lock,
  MapPin,
  RotateCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from 'lucide-react';
import React from 'react';
import {
  BlockedResourceEntry,
  BlockedStats,
  BrowserSettings,
  SitePermission,
  WebViewMode,
} from '../types/browser';
import { getDomainFromUrl } from '../utils/storage';

interface SitePrivacyPopoverProps {
  url: string;
  viewMode: WebViewMode;
  isIncognito: boolean;
  settings: BrowserSettings;
  tabBlockedEntries: BlockedResourceEntry[];
  blockedStats: BlockedStats;
  anchor?: 'left' | 'right';
  onToggleGlobalAdblock: (enabled: boolean) => void;
  onUpdateSitePermission: (domain: string, patch: Partial<SitePermission>) => void;
  onSwitchToProxy: () => void;
  onRefreshPage: () => void;
  onResetBlockedStats: () => void;
  onClearSiteData: (domain: string) => void;
  onOpenSettings: () => void;
  onClose: () => void;
}

export const SitePrivacyPopover: React.FC<SitePrivacyPopoverProps> = ({
  url,
  viewMode,
  isIncognito,
  settings,
  tabBlockedEntries,
  blockedStats,
  anchor = 'left',
  onToggleGlobalAdblock,
  onUpdateSitePermission,
  onSwitchToProxy,
  onRefreshPage,
  onResetBlockedStats,
  onClearSiteData,
  onOpenSettings,
  onClose,
}) => {
  const isInternal = url.startsWith('velo://');
  const domain = getDomainFromUrl(url);
  const isHttps = url.startsWith('https://') || isInternal;

  const perm: SitePermission = settings.sitePermissions[domain] || {
    domain,
    javascript: true,
    popups: false,
    cookies: !isIncognito,
    location: 'ask',
    camera: 'ask',
    trackerBlocking: settings.blockTrackers,
  };

  const shieldActive = isInternal ? settings.blockTrackers : perm.trackerBlocking;
  const pageAds = tabBlockedEntries.filter((e) => e.category === 'ad').length;
  const pageTrackers = tabBlockedEntries.filter((e) => e.category === 'tracker').length;
  const pageMalicious = tabBlockedEntries.filter((e) => e.category === 'malicious').length;
  const pageTotal = tabBlockedEntries.length;
  const lifetimeTotal = blockedStats.ads + blockedStats.trackers + blockedStats.malicious;

  const displayAds = isInternal ? blockedStats.ads : pageAds;
  const displayTrackers = isInternal ? blockedStats.trackers : pageTrackers;
  const displayMalicious = isInternal ? blockedStats.malicious : pageMalicious;

  const recentBlocked = [...tabBlockedEntries].reverse().slice(0, 25);

  const handlePrimaryShieldToggle = () => {
    const next = !shieldActive;
    if (isInternal) {
      onToggleGlobalAdblock(next);
    } else {
      onUpdateSitePermission(domain, { trackerBlocking: next });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50"
      onClick={onClose}
      role="dialog"
      aria-label="Website settings and privacy controls"
    >
      <div
        className={`absolute top-24 ${
          anchor === 'right' ? 'right-3 sm:right-16' : 'left-3 sm:left-24'
        } w-[372px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-7rem)] overflow-y-auto velo-scroll rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-2xl p-4 space-y-4`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Connection Identity Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-zinc-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isInternal
                  ? 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200'
                  : isHttps
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
              }`}
            >
              {isInternal ? (
                <Shield className="w-4 h-4" />
              ) : isHttps ? (
                <Lock className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{domain}</div>
              <div className="text-xs text-slate-500 dark:text-zinc-400">
                {isInternal
                  ? 'Velo Protected Workspace'
                  : isHttps
                  ? 'Encrypted HTTPS Connection'
                  : 'Unencrypted HTTP Connection'}
              </div>
            </div>
          </div>
          {isIncognito && (
            <span className="text-xs font-medium text-violet-600 dark:text-violet-400 whitespace-nowrap shrink-0">
              Private
            </span>
          )}
        </div>

        {/* Active Ad-Blocker & Malicious Tracker Counter Widget */}
        <section
          aria-label="Active ad-blocker counter and controls"
          className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/75 dark:bg-zinc-950/70 p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  shieldActive
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'bg-slate-200/80 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                }`}
              >
                {shieldActive ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <ShieldOff className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">Ad & Tracker Blocker</div>
                <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                  {shieldActive
                    ? isInternal
                      ? 'Active across browsed sites'
                      : `Blocking ads & trackers on ${domain}`
                    : isInternal
                    ? 'Shield paused globally'
                    : `Paused on ${domain}`}
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={shieldActive}
              aria-label="Toggle Ad & Tracker Blocker"
              onClick={handlePrimaryShieldToggle}
              className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                shieldActive ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                  shieldActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Live Numeric Counters */}
          <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-zinc-800 border-y border-slate-200/80 dark:border-zinc-800 py-2.5 text-center">
            <div className="px-2">
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {isInternal ? lifetimeTotal.toLocaleString() : pageTotal.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                {isInternal ? 'Total Blocked' : 'On This Page'}
              </div>
            </div>
            <div className="px-2">
              <div className="text-lg font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                {displayAds.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">Ads Blocked</div>
            </div>
            <div className="px-2">
              <div className="text-lg font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                {(displayTrackers + displayMalicious).toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                Trackers & Threats
              </div>
            </div>
          </div>

          {/* Summary Line & Breakdown */}
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
            <span className="truncate font-mono tabular-nums">
              {isInternal
                ? `${blockedStats.trackers} trackers · ${blockedStats.malicious} malicious`
                : `${pageTrackers} trackers · ${pageMalicious} malicious · ${lifetimeTotal.toLocaleString()} total`}
            </span>
            {!isInternal && (
              <button
                type="button"
                onClick={onRefreshPage}
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 font-medium"
                title="Reload page to re-scan resources"
              >
                <RotateCw className="w-3 h-3" />
                <span>Rescan</span>
              </button>
            )}
          </div>

          {/* Direct Frame Warning if Proxy Blocking Bypassed */}
          {!isInternal && viewMode === 'direct' && (
            <div className="flex items-center justify-between gap-2 pt-1 text-xs text-amber-700 dark:text-amber-300 border-t border-slate-200/70 dark:border-zinc-800">
              <span className="leading-snug">
                Direct Frame bypasses proxy inspection. Switch to Smart Proxy for live blocking.
              </span>
              <button
                type="button"
                onClick={onSwitchToProxy}
                className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 whitespace-nowrap shrink-0"
              >
                Use Smart Proxy
              </button>
            </div>
          )}

          {/* Real-Time Blocked Feed on External Pages */}
          {!isInternal && (
            <div className="pt-1 border-t border-slate-200/70 dark:border-zinc-800 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                <span>Live Blocked Activity</span>
                {lifetimeTotal > 0 && (
                  <button
                    type="button"
                    onClick={onResetBlockedStats}
                    className="hover:text-rose-500 transition-colors"
                  >
                    Reset Totals
                  </button>
                )}
              </div>

              {recentBlocked.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-zinc-400 py-1.5">
                  {shieldActive
                    ? 'No ads, trackers, or malicious scripts detected on this page.'
                    : 'Blocker is paused for this site. Turn on the switch to resume filtering.'}
                </div>
              ) : (
                <div className="max-h-32 overflow-y-auto velo-scroll divide-y divide-slate-200/70 dark:divide-zinc-800/80">
                  {recentBlocked.map((entry) => (
                    <div
                      key={entry.id}
                      className="py-1.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-medium truncate text-slate-800 dark:text-zinc-200">
                          {entry.host}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                          {entry.rule}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          entry.category === 'malicious'
                            ? 'text-rose-600 dark:text-rose-400'
                            : entry.category === 'ad'
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {entry.category === 'malicious'
                          ? 'Malicious'
                          : entry.category === 'ad'
                          ? 'Ad'
                          : 'Tracker'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Global Default Quick Control when on External Site */}
          {!isInternal && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-zinc-800 text-xs">
              <span className="text-slate-600 dark:text-zinc-400">
                Global Shield Default
              </span>
              <button
                type="button"
                onClick={() => onToggleGlobalAdblock(!settings.blockTrackers)}
                className={`font-semibold whitespace-nowrap shrink-0 hover:underline ${
                  settings.blockTrackers
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                {settings.blockTrackers ? 'Enabled for all sites' : 'Paused globally'}
              </button>
            </div>
          )}
        </section>

        {/* Per-Site Permissions */}
        {!isInternal && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2.5 text-sm">
                <Code2 className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                <span>JavaScript</span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSitePermission(domain, { javascript: !perm.javascript })}
                className={`w-10 h-5.5 rounded-full transition-colors p-0.5 ${
                  perm.javascript ? 'bg-blue-600' : 'bg-slate-300 dark:bg-zinc-700'
                }`}
                aria-pressed={perm.javascript}
              >
                <span
                  className={`block w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                    perm.javascript ? 'translate-x-4.5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2.5 text-sm">
                <Cookie className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                <span>Cookies & Storage</span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSitePermission(domain, { cookies: !perm.cookies })}
                className={`w-10 h-5.5 rounded-full transition-colors p-0.5 ${
                  perm.cookies ? 'bg-blue-600' : 'bg-slate-300 dark:bg-zinc-700'
                }`}
                aria-pressed={perm.cookies}
              >
                <span
                  className={`block w-4.5 h-4.5 rounded-full bg-white transition-transform ${
                    perm.cookies ? 'translate-x-4.5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2.5 text-sm">
                <MapPin className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                <span>Location</span>
              </div>
              <select
                value={perm.location}
                onChange={(e) =>
                  onUpdateSitePermission(domain, {
                    location: e.target.value as 'ask' | 'allow' | 'block',
                  })
                }
                className="text-xs rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-2 py-1"
              >
                <option value="ask">Ask</option>
                <option value="allow">Allow</option>
                <option value="block">Block</option>
              </select>
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2.5 text-sm">
                <Camera className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
                <span>Camera & Mic</span>
              </div>
              <select
                value={perm.camera}
                onChange={(e) =>
                  onUpdateSitePermission(domain, {
                    camera: e.target.value as 'ask' | 'allow' | 'block',
                  })
                }
                className="text-xs rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-2 py-1"
              >
                <option value="ask">Ask</option>
                <option value="allow">Allow</option>
                <option value="block">Block</option>
              </select>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-2 border-t border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-2">
          {!isInternal ? (
            <button
              type="button"
              onClick={() => {
                onClearSiteData(domain);
                onClose();
              }}
              className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline px-2 py-1.5 rounded-md"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Site Data</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onResetBlockedStats}
              disabled={lifetimeTotal === 0}
              className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400 hover:text-rose-500 disabled:opacity-40 disabled:pointer-events-none px-2 py-1.5 rounded-md"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Counter</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline px-2 py-1.5 rounded-md"
          >
            <span>Privacy Settings</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
