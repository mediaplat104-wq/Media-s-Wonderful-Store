import {
  BookmarkItem,
  BrowserSettings,
  ClosedTabEntry,
  CustomThemePreset,
  DownloadItem,
  FontFamilyId,
  HistoryEntry,
  PageStyleId,
  ReadingNote,
  SearchEngineId,
  ShortcutItem,
  UserProfile,
} from '../types/browser';

export interface PageStyleConfig {
  id: PageStyleId;
  name: string;
  tagline: string;
  isDark: boolean;
  defaultWallpaperId: string;
  defaultAccent: string;
  chromeBg: string;
  chromeBorder: string;
  chromeText: string;
  chromeMuted: string;
  surfaceBg: string;
  surfaceBorder: string;
  cardBg: string;
  canvasBg: string;
  swatchColors: [string, string, string];
}

export const PAGE_STYLE_CONFIGS: Record<PageStyleId, PageStyleConfig> = {
  modern: {
    id: 'modern',
    name: 'Modern',
    tagline: 'Clean minimalist slate & crisp geometry',
    isDark: false,
    defaultWallpaperId: 'alpine',
    defaultAccent: '#2563EB',
    chromeBg: 'bg-slate-100/95',
    chromeBorder: 'border-slate-200/90',
    chromeText: 'text-slate-900',
    chromeMuted: 'text-slate-500',
    surfaceBg: 'bg-white',
    surfaceBorder: 'border-slate-200',
    cardBg: 'bg-white/92 backdrop-blur-md',
    canvasBg: 'bg-slate-50',
    swatchColors: ['#F8FAFC', '#0F172A', '#2563EB'],
  },
  dark: {
    id: 'dark',
    name: 'Dark',
    tagline: 'Deep obsidian surfaces with sharp contrast',
    isDark: true,
    defaultWallpaperId: 'none-dark',
    defaultAccent: '#3B82F6',
    chromeBg: 'bg-zinc-950',
    chromeBorder: 'border-zinc-800',
    chromeText: 'text-zinc-100',
    chromeMuted: 'text-zinc-400',
    surfaceBg: 'bg-zinc-900',
    surfaceBorder: 'border-zinc-800',
    cardBg: 'bg-zinc-900/92 backdrop-blur-md',
    canvasBg: 'bg-zinc-950',
    swatchColors: ['#09090B', '#27272A', '#3B82F6'],
  },
  light: {
    id: 'light',
    name: 'Light',
    tagline: 'Pure daylight white with effortless clarity',
    isDark: false,
    defaultWallpaperId: 'none-light',
    defaultAccent: '#0F172A',
    chromeBg: 'bg-white',
    chromeBorder: 'border-slate-200',
    chromeText: 'text-slate-950',
    chromeMuted: 'text-slate-500',
    surfaceBg: 'bg-slate-50',
    surfaceBorder: 'border-slate-200',
    cardBg: 'bg-white',
    canvasBg: 'bg-white',
    swatchColors: ['#FFFFFF', '#F1F5F9', '#0F172A'],
  },
  gaming: {
    id: 'gaming',
    name: 'Gaming',
    tagline: 'Tactical cockpit aesthetic & neon accents',
    isDark: true,
    defaultWallpaperId: 'gaming',
    defaultAccent: '#06B6D4',
    chromeBg: 'bg-[#070B12]',
    chromeBorder: 'border-cyan-500/25',
    chromeText: 'text-slate-100',
    chromeMuted: 'text-cyan-200/70',
    surfaceBg: 'bg-[#0B1220]',
    surfaceBorder: 'border-cyan-500/30',
    cardBg: 'bg-[#0A101D]/82 backdrop-blur-xl',
    canvasBg: 'bg-[#05080F]',
    swatchColors: ['#05080F', '#06B6D4', '#F43F5E'],
  },
  colorful: {
    id: 'colorful',
    name: 'Colorful',
    tagline: 'Animated ambient gradients & vibrant energy',
    isDark: true,
    defaultWallpaperId: 'gradient-aurora',
    defaultAccent: '#F97316',
    chromeBg: 'bg-slate-950/90',
    chromeBorder: 'border-white/15',
    chromeText: 'text-white',
    chromeMuted: 'text-white/75',
    surfaceBg: 'bg-slate-900/90',
    surfaceBorder: 'border-white/15',
    cardBg: 'bg-slate-950/55 backdrop-blur-xl',
    canvasBg: 'velo-colorful-bg',
    swatchColors: ['#2563EB', '#0D9488', '#F97316'],
  },
  professional: {
    id: 'professional',
    name: 'Professional',
    tagline: 'Executive editorial balance & warm poise',
    isDark: false,
    defaultWallpaperId: 'professional',
    defaultAccent: '#9A6B32',
    chromeBg: 'bg-[#F5F2EC]',
    chromeBorder: 'border-[#E2DBD0]',
    chromeText: 'text-[#1E1B16]',
    chromeMuted: 'text-[#6E6659]',
    surfaceBg: 'bg-[#FAF8F4]',
    surfaceBorder: 'border-[#E2DBD0]',
    cardBg: 'bg-[#FAF8F4]/92 backdrop-blur-md',
    canvasBg: 'bg-[#EFECE4]',
    swatchColors: ['#F5F2EC', '#2C241B', '#9A6B32'],
  },
  glass: {
    id: 'glass',
    name: 'Glass',
    tagline: 'Translucent frosted layers over prism light',
    isDark: true,
    defaultWallpaperId: 'glass',
    defaultAccent: '#38BDF8',
    chromeBg: 'bg-slate-950/75 backdrop-blur-xl',
    chromeBorder: 'border-white/15',
    chromeText: 'text-white',
    chromeMuted: 'text-slate-300',
    surfaceBg: 'bg-slate-900/70 backdrop-blur-xl',
    surfaceBorder: 'border-white/15',
    cardBg: 'bg-white/12 backdrop-blur-2xl',
    canvasBg: 'bg-slate-950',
    swatchColors: ['#0F172A', '#38BDF8', '#E2E8F0'],
  },
  custom: {
    id: 'custom',
    name: 'Custom',
    tagline: 'Your own palette, wallpaper, icons & layout',
    isDark: false,
    defaultWallpaperId: 'alpine',
    defaultAccent: '#0D9488',
    chromeBg: 'bg-slate-100',
    chromeBorder: 'border-slate-200',
    chromeText: 'text-slate-900',
    chromeMuted: 'text-slate-500',
    surfaceBg: 'bg-white',
    surfaceBorder: 'border-slate-200',
    cardBg: 'bg-white/90 backdrop-blur-md',
    canvasBg: 'bg-slate-50',
    swatchColors: ['#0D9488', '#F8FAFC', '#1E293B'],
  },
};

export interface WallpaperOption {
  id: string;
  label: string;
  type: 'image' | 'gradient' | 'solid';
  src?: string;
  cssValue?: string;
  isDarkSurface: boolean;
}

export const WALLPAPER_OPTIONS: WallpaperOption[] = [
  {
    id: 'alpine',
    label: 'Alpine Pavilion',
    type: 'image',
    src: '/src/assets/images/wallpaper_modern_alpine_1797360936892.jpg',
    isDarkSurface: false,
  },
  {
    id: 'gaming',
    label: 'Night Horizon',
    type: 'image',
    src: '/src/assets/images/wallpaper_gaming_arena_1797360936596.jpg',
    isDarkSurface: true,
  },
  {
    id: 'glass',
    label: 'Prism Glass',
    type: 'image',
    src: '/src/assets/images/wallpaper_glass_prism_1797360938754.jpg',
    isDarkSurface: true,
  },
  {
    id: 'professional',
    label: 'Executive Study',
    type: 'image',
    src: '/src/assets/images/wallpaper_professional_library_1797360937660.jpg',
    isDarkSurface: true,
  },
  {
    id: 'gradient-aurora',
    label: 'Vibrant Spectrum',
    type: 'gradient',
    cssValue: 'velo-colorful-bg',
    isDarkSurface: true,
  },
  {
    id: 'gradient-dusk',
    label: 'Cobalt Dusk',
    type: 'gradient',
    cssValue: 'bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900',
    isDarkSurface: true,
  },
  {
    id: 'none-light',
    label: 'Clean Paper',
    type: 'solid',
    cssValue: 'bg-white',
    isDarkSurface: false,
  },
  {
    id: 'none-dark',
    label: 'Obsidian Matte',
    type: 'solid',
    cssValue: 'bg-zinc-950',
    isDarkSurface: true,
  },
];

export const SEARCH_ENGINES: Record<
  SearchEngineId,
  { name: string; domain: string; searchUrl: (q: string) => string }
> = {
  duckduckgo: {
    name: 'DuckDuckGo',
    domain: 'duckduckgo.com',
    searchUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  google: {
    name: 'Google',
    domain: 'google.com',
    searchUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  bing: {
    name: 'Bing',
    domain: 'bing.com',
    searchUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
  wikipedia: {
    name: 'Wikipedia',
    domain: 'en.wikipedia.org',
    searchUrl: (q) => `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}`,
  },
  brave: {
    name: 'Brave Search',
    domain: 'search.brave.com',
    searchUrl: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}`,
  },
};

export const FONT_FAMILIES: Record<FontFamilyId, { label: string; css: string; sample: string }> = {
  'plus-jakarta': {
    label: 'Plus Jakarta Sans',
    css: '"Plus Jakarta Sans", sans-serif',
    sample: 'Balanced geometric clarity',
  },
  'dm-sans': {
    label: 'DM Sans',
    css: '"DM Sans", sans-serif',
    sample: 'Crisp technical readability',
  },
  outfit: {
    label: 'Outfit',
    css: '"Outfit", sans-serif',
    sample: 'Contemporary architectural edge',
  },
  manrope: {
    label: 'Manrope',
    css: '"Manrope", sans-serif',
    sample: 'Refined editorial precision',
  },
  playfair: {
    label: 'Playfair Display',
    css: '"Playfair Display", Georgia, serif',
    sample: 'Classic serif distinction',
  },
  jetbrains: {
    label: 'JetBrains Mono',
    css: '"JetBrains Mono", monospace',
    sample: 'Monospace engineering rhythm',
  },
};

export const DEFAULT_SHORTCUTS: ShortcutItem[] = [
  {
    id: 'sc-wivlex',
    title: 'WIVLEX TV',
    url: 'https://mgx-ygb63ftoek.atoms.world/',
    iconText: 'W',
    accentColor: '#EF4444',
    category: 'Media',
  },
  {
    id: 'sc-coyouotv',
    title: 'coyouotv',
    url: 'https://coyouotv.ai.studio',
    iconText: 'C',
    accentColor: '#2563EB',
    category: 'Media',
  },
  {
    id: 'sc-wiki',
    title: 'Wikipedia',
    url: 'https://en.wikipedia.org',
    iconText: 'W',
    accentColor: '#334155',
    category: 'Reference',
  },
  {
    id: 'sc-hn',
    title: 'Hacker News',
    url: 'https://news.ycombinator.com',
    iconText: 'Y',
    accentColor: '#EA580C',
    category: 'Technology',
  },
  {
    id: 'sc-mdn',
    title: 'MDN Web Docs',
    url: 'https://developer.mozilla.org',
    iconText: 'M',
    accentColor: '#2563EB',
    category: 'Developer',
  },
  {
    id: 'sc-github',
    title: 'GitHub',
    url: 'https://github.com/explore',
    iconText: 'G',
    accentColor: '#0F172A',
    category: 'Developer',
  },
  {
    id: 'sc-npr',
    title: 'NPR News',
    url: 'https://text.npr.org',
    iconText: 'N',
    accentColor: '#DC2626',
    category: 'News',
  },
  {
    id: 'sc-archive',
    title: 'Internet Archive',
    url: 'https://archive.org',
    iconText: 'A',
    accentColor: '#475569',
    category: 'Reference',
  },
  {
    id: 'sc-osm',
    title: 'OpenStreetMap',
    url: 'https://www.openstreetmap.org',
    iconText: 'O',
    accentColor: '#16A34A',
    category: 'Maps',
  },
  {
    id: 'sc-example',
    title: 'Example Domain',
    url: 'https://example.com',
    iconText: 'E',
    accentColor: '#0284C7',
    category: 'Web',
  },
];

export const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  {
    id: 'bm-1',
    title: 'Wikipedia — The Free Encyclopedia',
    url: 'https://en.wikipedia.org',
    folder: 'Reference',
    createdAt: Date.now() - 86400000 * 3,
    accentColor: '#334155',
  },
  {
    id: 'bm-2',
    title: 'Hacker News',
    url: 'https://news.ycombinator.com',
    folder: 'Reading',
    createdAt: Date.now() - 86400000 * 2,
    accentColor: '#EA580C',
  },
  {
    id: 'bm-3',
    title: 'MDN Web Docs',
    url: 'https://developer.mozilla.org',
    folder: 'Work',
    createdAt: Date.now() - 86400000,
    accentColor: '#2563EB',
  },
  {
    id: 'bm-4',
    title: 'NPR Text Edition',
    url: 'https://text.npr.org',
    folder: 'Reading',
    createdAt: Date.now() - 3600000 * 8,
    accentColor: '#DC2626',
  },
];

export const DEFAULT_HISTORY: HistoryEntry[] = [
  {
    id: 'hist-1',
    title: 'Wikipedia — The Free Encyclopedia',
    url: 'https://en.wikipedia.org',
    visitedAt: Date.now() - 1000 * 60 * 18,
  },
  {
    id: 'hist-2',
    title: 'MDN Web Docs — Web APIs',
    url: 'https://developer.mozilla.org',
    visitedAt: Date.now() - 1000 * 60 * 24,
  },
  {
    id: 'hist-3',
    title: 'Hacker News',
    url: 'https://news.ycombinator.com',
    visitedAt: Date.now() - 1000 * 60 * 120,
  },
  {
    id: 'hist-4',
    title: 'NPR Text Edition',
    url: 'https://text.npr.org',
    visitedAt: Date.now() - 1000 * 60 * 132,
  },
  {
    id: 'hist-5',
    title: 'Internet Archive — Digital Library',
    url: 'https://archive.org',
    visitedAt: Date.now() - 1000 * 60 * 60 * 26,
  },
  {
    id: 'hist-6',
    title: 'OpenStreetMap',
    url: 'https://www.openstreetmap.org',
    visitedAt: Date.now() - 1000 * 60 * 60 * 26 - 1000 * 60 * 8,
  },
];

export const DEFAULT_CLOSED_TABS: ClosedTabEntry[] = [
  {
    id: 'closed-1',
    title: 'MDN Web Docs — Web APIs',
    url: 'https://developer.mozilla.org',
    closedAt: Date.now() - 1000 * 60 * 14,
    groupName: 'Architecture Docs',
    groupColor: 'blue',
  },
  {
    id: 'closed-2',
    title: 'GitHub Explore',
    url: 'https://github.com/explore',
    closedAt: Date.now() - 1000 * 60 * 16,
    groupName: 'Architecture Docs',
    groupColor: 'blue',
  },
  {
    id: 'closed-3',
    title: 'NPR Text Edition',
    url: 'https://text.npr.org',
    closedAt: Date.now() - 1000 * 60 * 118,
    groupName: 'Morning Reading',
    groupColor: 'emerald',
  },
];

export const DEFAULT_DOWNLOADS: DownloadItem[] = [
  {
    id: 'dl-1',
    filename: 'example-reference-page.html',
    url: 'https://example.com',
    sizeBytes: 1256,
    receivedBytes: 1256,
    status: 'completed',
    mimeType: 'text/html',
    startedAt: Date.now() - 1000 * 60 * 90,
  },
  {
    id: 'dl-2',
    filename: 'wikipedia-homepage-snapshot.html',
    url: 'https://en.wikipedia.org',
    sizeBytes: 94210,
    receivedBytes: 94210,
    status: 'completed',
    mimeType: 'text/html',
    startedAt: Date.now() - 1000 * 60 * 60 * 5,
  },
];

export const DEFAULT_NOTES: ReadingNote[] = [
  {
    id: 'note-1',
    title: 'Research Workspace',
    content: 'Use Reader View in the address bar whenever reviewing long-form technical articles.',
    color: 'amber',
    updatedAt: Date.now() - 1000 * 60 * 40,
  },
  {
    id: 'note-2',
    title: 'Quick Reminder',
    content: 'Customize page styles, wallpapers, or reorder homepage widgets anytime from Customize Homepage.',
    color: 'sky',
    updatedAt: Date.now() - 1000 * 60 * 15,
  },
];

export const DEFAULT_PROFILES: UserProfile[] = [
  {
    id: 'personal',
    name: 'Alex Mercer',
    email: 'alex.mercer@velobrowser.app',
    avatarUrl: '/src/assets/images/avatar_profile_default_1797360939337.jpg',
    role: 'Personal Profile',
  },
  {
    id: 'work',
    name: 'Studio Workspace',
    email: 'studio@velobrowser.app',
    avatarUrl: '/src/assets/images/avatar_profile_default_1797360939337.jpg',
    role: 'Work Profile',
  },
];

export const DEFAULT_CUSTOM_THEMES: CustomThemePreset[] = [
  {
    id: 'theme-nordic-slate',
    name: 'Nordic Slate',
    tagline: 'Crisp porcelain cards with cool cobalt accents',
    pageStyle: 'custom',
    accentColor: '#1D4ED8',
    secondaryAccentColor: '#0EA5E9',
    customSurfaceColor: '#F8FAFC',
    customTextColor: '#0F172A',
    customIconStyle: 'rounded',
    wallpaperId: 'alpine',
    wallpaperOverlayOpacity: 0.2,
    wallpaperBlur: 0,
    searchBarStyle: 'elevated',
    fontFamily: 'plus-jakarta',
    createdAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'theme-midnight-emerald',
    name: 'Midnight Emerald',
    tagline: 'Deep charcoal surfaces paired with vivid teal highlights',
    pageStyle: 'custom',
    accentColor: '#0D9488',
    secondaryAccentColor: '#2DD4BF',
    customSurfaceColor: '#111827',
    customTextColor: '#FFFFFF',
    customIconStyle: 'square',
    wallpaperId: 'gradient-dusk',
    wallpaperOverlayOpacity: 0.35,
    wallpaperBlur: 4,
    searchBarStyle: 'glass',
    fontFamily: 'dm-sans',
    createdAt: Date.now() - 86400000,
  },
];

export const DEFAULT_SETTINGS: BrowserSettings = {
  pageStyle: 'modern',
  wallpaperId: 'alpine',
  customWallpaperKey: null,
  wallpaperOverlayOpacity: 0.28,
  wallpaperBlur: 0,
  accentColor: '#2563EB',
  secondaryAccentColor: '#0EA5E9',
  customAccents: ['#059669', '#D97706'],
  customThemes: DEFAULT_CUSTOM_THEMES,
  activeCustomThemeId: null,
  customSurfaceColor: '#FFFFFF',
  customTextColor: '#0F172A',
  customIconStyle: 'rounded',
  searchEngine: 'duckduckgo',
  searchBarStyle: 'elevated',
  searchBarMode: 'web',
  searchPlaceholder: 'Search the web or enter a URL...',
  shortcutsLayout: 'grid',
  shortcutsColumns: 4,
  homepageElementsOrder: ['clock', 'search', 'shortcuts', 'notes', 'recent', 'brief'],
  hiddenHomepageElements: [],
  fontFamily: 'plus-jakarta',
  fontSize: 'medium',
  density: 'comfortable',
  sidebarPosition: 'left',
  sidebarOpen: false,
  sidebarActivePanel: 'tabs',
  sidebarVisiblePanels: ['tabs', 'ai', 'bookmarks', 'history', 'downloads', 'notes', 'privacy'],
  showBookmarksBar: true,
  language: 'en',
  blockTrackers: true,
  httpsOnly: true,
  openSearchInNewTab: false,
  autoNestChildTabs: true,
  autoFreezeTabs: true,
  autoFreezeMinutes: 15,
  freezePinnedTabs: false,
  freezePlayingMediaTabs: false,
  autoWakeFrozenTabs: false,
  neverFreezeDomains: [],
  askWhereToSave: false,
  clearDownloadsOnExit: false,
  sitePermissions: {},
};
