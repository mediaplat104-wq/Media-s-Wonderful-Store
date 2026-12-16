export type PageStyleId =
  | 'modern'
  | 'dark'
  | 'light'
  | 'gaming'
  | 'colorful'
  | 'professional'
  | 'glass'
  | 'custom';

export type SearchEngineId = 'duckduckgo' | 'google' | 'bing' | 'wikipedia' | 'brave';
export type SearchBarStyleId = 'classic' | 'elevated' | 'minimal' | 'glass';
export type CustomIconStyleId = 'rounded' | 'square' | 'outline' | 'monogram';
export type ShortcutsLayout = 'grid' | 'list';
export type HomepageElementId = 'clock' | 'search' | 'shortcuts' | 'notes' | 'recent' | 'brief';
export type SidebarPanelId = 'tabs' | 'ai' | 'bookmarks' | 'history' | 'downloads' | 'notes' | 'privacy';
export type FontFamilyId = 'plus-jakarta' | 'dm-sans' | 'outfit' | 'manrope' | 'playfair' | 'jetbrains';
export type LanguageId = 'en' | 'es' | 'fr' | 'de' | 'ja';
export type WebViewMode = 'proxy' | 'direct' | 'reader';
export type TabGroupColor = 'blue' | 'emerald' | 'amber' | 'rose' | 'violet' | 'cyan';

export interface TabGroup {
  id: string;
  name: string;
  color: TabGroupColor;
  collapsed: boolean;
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  historyStack: string[];
  historyIndex: number;
  isLoading: boolean;
  isIncognito: boolean;
  isPinned: boolean;
  isMuted: boolean;
  isPlayingMedia?: boolean;
  hasMedia?: boolean;
  viewMode: WebViewMode;
  reloadKey: number;
  groupId?: string | null;
  parentTabId?: string | null;
  treeCollapsed?: boolean;
  isFrozen?: boolean;
  frozenAt?: number | null;
  lastActiveAt?: number;
  estimatedMemoryMb?: number;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  folder: string;
  createdAt: number;
  accentColor: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

export interface DownloadItem {
  id: string;
  filename: string;
  url: string;
  sizeBytes: number;
  receivedBytes: number;
  status: 'downloading' | 'paused' | 'completed' | 'canceled' | 'failed';
  mimeType: string;
  startedAt: number;
}

export interface ShortcutItem {
  id: string;
  title: string;
  url: string;
  iconText: string;
  accentColor: string;
  category: string;
}

export type StickyNoteColor = 'amber' | 'sky' | 'emerald' | 'rose' | 'neutral';

export interface ReadingNote {
  id: string;
  title: string;
  content: string;
  url?: string;
  color?: StickyNoteColor;
  updatedAt: number;
}

export interface SitePermission {
  domain: string;
  javascript: boolean;
  popups: boolean;
  cookies: boolean;
  location: 'ask' | 'allow' | 'block';
  camera: 'ask' | 'allow' | 'block';
  trackerBlocking: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  role: string;
}

export type ColorHarmonyMode = 'monochrome' | 'analogous' | 'complementary' | 'triadic';

export interface CustomThemePreset {
  id: string;
  name: string;
  tagline: string;
  pageStyle: PageStyleId;
  accentColor: string;
  secondaryAccentColor: string;
  customSurfaceColor: string;
  customTextColor: string;
  customIconStyle: CustomIconStyleId;
  wallpaperId: string;
  wallpaperOverlayOpacity: number;
  wallpaperBlur: number;
  searchBarStyle: SearchBarStyleId;
  fontFamily: FontFamilyId;
  createdAt: number;
}

export interface BrowserSettings {
  pageStyle: PageStyleId;
  wallpaperId: string;
  customWallpaperKey: string | null;
  wallpaperOverlayOpacity: number;
  wallpaperBlur: number;
  accentColor: string;
  secondaryAccentColor: string;
  customAccents: string[];
  customThemes: CustomThemePreset[];
  activeCustomThemeId: string | null;
  customSurfaceColor: string;
  customTextColor: string;
  customIconStyle: CustomIconStyleId;
  searchEngine: SearchEngineId;
  searchBarStyle: SearchBarStyleId;
  searchBarMode: 'web' | 'ai' | 'video' | 'video-photo' | 'multi-image-video' | 'photo';
  searchPlaceholder: string;
  shortcutsLayout: ShortcutsLayout;
  shortcutsColumns: number;
  homepageElementsOrder: HomepageElementId[];
  hiddenHomepageElements: HomepageElementId[];
  fontFamily: FontFamilyId;
  fontSize: 'small' | 'medium' | 'large';
  density: 'compact' | 'comfortable';
  sidebarPosition: 'left' | 'right';
  sidebarOpen: boolean;
  sidebarActivePanel: SidebarPanelId;
  sidebarVisiblePanels: SidebarPanelId[];
  showBookmarksBar: boolean;
  language: LanguageId;
  blockTrackers: boolean;
  httpsOnly: boolean;
  openSearchInNewTab: boolean;
  autoNestChildTabs: boolean;
  autoFreezeTabs: boolean;
  autoFreezeMinutes: number;
  freezePinnedTabs: boolean;
  freezePlayingMediaTabs: boolean;
  autoWakeFrozenTabs: boolean;
  neverFreezeDomains: string[];
  askWhereToSave: boolean;
  clearDownloadsOnExit: boolean;
  sitePermissions: Record<string, SitePermission>;
}

export interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  source: string;
}

export interface ReaderArticle {
  url: string;
  domain: string;
  title: string;
  description: string;
  blocks: Array<{ type: 'h1' | 'h2' | 'p'; text: string }>;
}

export type BlockedResourceCategory = 'ad' | 'tracker' | 'malicious';

export interface BlockedResourceEntry {
  id: string;
  category: BlockedResourceCategory;
  host: string;
  rule: string;
  url: string;
  timestamp: number;
}

export interface BlockedStats {
  ads: number;
  trackers: number;
  malicious: number;
}

export interface ClosedTabEntry {
  id: string;
  title: string;
  url: string;
  closedAt: number;
  groupName?: string;
  groupColor?: TabGroupColor;
}

export interface ResearchSessionSnapshot {
  id: string;
  name: string;
  createdAt: number;
  tabs: Array<{
    title: string;
    url: string;
    groupName?: string;
    groupColor?: TabGroupColor;
  }>;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  pageTitle?: string;
  pageUrl?: string;
  error?: string;
}

export interface AiChatThread {
  id: string;
  title: string;
  updatedAt: number;
  messages: AiChatMessage[];
}

export interface AiVideoResult {
  id: string;
  title: string;
  url: string;
  source: string;
  domain: string;
  snippet: string;
  thumbnailUrl?: string;
  embedUrl?: string;
  directVideoUrl?: string;
  mimeType?: string;
  durationLabel?: string;
}

export interface AiVideoScriptScene {
  sceneNumber: number;
  durationSeconds: number;
  visualPrompt: string;
  cameraAngle: string;
  voiceover: string;
  imageIndex?: number;
  motionPreset?:
    | 'zoom-in'
    | 'zoom-out'
    | 'pan-left'
    | 'pan-right'
    | 'float'
    | 'tilt-up'
    | 'tilt-down'
    | 'orbit'
    | 'pulse';
  visualEffect?:
    | 'none'
    | 'warm-glow'
    | 'cool-mist'
    | 'sparkles'
    | 'rain'
    | 'snow'
    | 'light-leak'
    | 'film-grain';
  transition?: 'crossfade' | 'slide' | 'cut';
  caption?: string;
}

export interface AiVideoSearchSession {
  id: string;
  query: string;
  mode: 'discover' | 'storyboard' | 'photo-motion' | 'multi-image-video';
  summary: string;
  citations: Array<{ title?: string; url: string }>;
  videos: AiVideoResult[];
  scenes: AiVideoScriptScene[];
  referencePhotoDataUrl?: string;
  referencePhotos?: string[];
  aiError?: string;
  createdAt: number;
}

export interface AiPhotoResult {
  id: string;
  title: string;
  url: string;
  imageUrl: string;
  thumbnailUrl?: string;
  source: string;
  domain: string;
  width?: number;
  height?: number;
  license?: string;
}

export interface AiPhotoSearchSession {
  id: string;
  query: string;
  hasUploadedPhoto: boolean;
  uploadedPhotoDataUrl?: string;
  aiBrief: string;
  promptSuggestions: string[];
  photos: AiPhotoResult[];
  aiError?: string;
  createdAt: number;
}
