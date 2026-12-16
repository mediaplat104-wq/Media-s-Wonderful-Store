import {
  ArrowUpRight,
  Bot,
  Camera,
  Clock,
  Compass,
  Edit2,
  EyeOff,
  ImagePlus,
  Images,
  LayoutGrid,
  List,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { readResizedPhotoDataUrl } from '../utils/imageUpload';
import { TranslationBundle } from '../data/i18n';
import { PAGE_STYLE_CONFIGS, SEARCH_ENGINES, WALLPAPER_OPTIONS } from '../data/presets';
import {
  BookmarkItem,
  BrowserSettings,
  HistoryEntry,
  HomepageElementId,
  PageStyleId,
  ReadingNote,
  ShortcutItem,
  StickyNoteColor,
  UserProfile,
} from '../types/browser';
import { formatRelativeTime, getDomainFromUrl } from '../utils/storage';

interface HomepageViewProps {
  isIncognito: boolean;
  settings: BrowserSettings;
  customWallpaperUrl: string | null;
  shortcuts: ShortcutItem[];
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  notes: ReadingNote[];
  activeProfile: UserProfile;
  t: TranslationBundle;
  searchReferencePhoto: string | null;
  searchReferencePhotos: string[];
  onChangeSearchReferencePhoto: (dataUrl: string | null) => void;
  onChangeSearchReferencePhotos: (photos: string[]) => void;
  onNavigate: (input: string, newTab?: boolean) => void;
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
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onApplyPageStyle: (styleId: PageStyleId) => void;
  onOpenCustomize: () => void;
  onOpenAddShortcut: () => void;
  onEditShortcut: (item: ShortcutItem) => void;
  onDeleteShortcut: (id: string) => void;
  onAddNote: (title: string, content: string, color?: StickyNoteColor) => void;
  onUpdateNote: (id: string, patch: Partial<ReadingNote>) => void;
  onDeleteNote: (id: string) => void;
}

const STICKY_NOTE_SWATCHES: Array<{
  id: StickyNoteColor;
  dot: string;
  lightCard: string;
  darkCard: string;
}> = [
  {
    id: 'amber',
    dot: '#F59E0B',
    lightCard: 'bg-amber-50/95 border-amber-200/90 text-slate-900',
    darkCard: 'bg-amber-950/45 border-amber-500/30 text-amber-50',
  },
  {
    id: 'sky',
    dot: '#0EA5E9',
    lightCard: 'bg-sky-50/95 border-sky-200/90 text-slate-900',
    darkCard: 'bg-sky-950/45 border-sky-500/30 text-sky-50',
  },
  {
    id: 'emerald',
    dot: '#10B981',
    lightCard: 'bg-emerald-50/95 border-emerald-200/90 text-slate-900',
    darkCard: 'bg-emerald-950/45 border-emerald-500/30 text-emerald-50',
  },
  {
    id: 'rose',
    dot: '#F43F5E',
    lightCard: 'bg-rose-50/95 border-rose-200/90 text-slate-900',
    darkCard: 'bg-rose-950/45 border-rose-500/30 text-rose-50',
  },
  {
    id: 'neutral',
    dot: '#64748B',
    lightCard: 'bg-white/95 border-slate-200 text-slate-900',
    darkCard: 'bg-zinc-900/90 border-zinc-700/80 text-zinc-100',
  },
];

export const HomepageView: React.FC<HomepageViewProps> = ({
  isIncognito,
  settings,
  customWallpaperUrl,
  shortcuts,
  bookmarks,
  history,
  notes,
  activeProfile,
  t,
  searchReferencePhoto,
  searchReferencePhotos,
  onChangeSearchReferencePhoto,
  onChangeSearchReferencePhotos,
  onNavigate,
  onSearchWithAi,
  onSearchWithVideo,
  onSearchWithPhoto,
  onUpdateSettings,
  onApplyPageStyle,
  onOpenCustomize,
  onOpenAddShortcut,
  onEditShortcut,
  onDeleteShortcut,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [searchText, setSearchText] = useState('');
  const [photoAttachError, setPhotoAttachError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [now, setNow] = useState(() => new Date());
  const [addingNote, setAddingNote] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newNoteColor, setNewNoteColor] = useState<StickyNoteColor>('amber');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState('');
  const [editNoteContent, setEditNoteContent] = useState('');
  const [editNoteColor, setEditNoteColor] = useState<StickyNoteColor>('amber');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const styleCfg = PAGE_STYLE_CONFIGS[settings.pageStyle];
  const wallpaper = WALLPAPER_OPTIONS.find((w) => w.id === settings.wallpaperId);
  const usingCustomUpload = settings.wallpaperId === 'custom-upload' && Boolean(customWallpaperUrl);
  const hasImageBackdrop =
    !isIncognito && (usingCustomUpload || (wallpaper && wallpaper.type === 'image'));

  const isDarkTextSurface =
    !isIncognito &&
    (settings.pageStyle === 'modern' ||
      settings.pageStyle === 'light' ||
      settings.pageStyle === 'professional' ||
      (settings.pageStyle === 'custom' && settings.customTextColor === '#0F172A')) &&
    !hasImageBackdrop;

  const overImageOrDark = isIncognito || hasImageBackdrop || !isDarkTextSurface;

  const hours = now.getHours();
  const greeting =
    hours < 12 ? t.goodMorning : hours < 18 ? t.goodAfternoon : t.goodEvening;
  const formattedTime = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const formattedDate = now.toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const isAiSearchMode = settings.searchBarMode === 'ai';
  const isVideoNoPhotoMode = settings.searchBarMode === 'video';
  const isVideoPhotoMode = settings.searchBarMode === 'video-photo';
  const isMultiImageVideoMode = settings.searchBarMode === 'multi-image-video';
  const isPhotoSearchMode = settings.searchBarMode === 'photo';
  const isWebSearchMode = settings.searchBarMode === 'web';
  const acceptsPhotoAttachment = isVideoPhotoMode || isMultiImageVideoMode || isPhotoSearchMode;

  const handleAttachPhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setPhotoAttachError(null);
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
      setTimeout(() => searchInputRef.current?.focus(), 20);
    } catch (err) {
      setPhotoAttachError(err instanceof Error ? err.message : 'Unable to load image.');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchText.trim();
    if (isAiSearchMode) {
      onSearchWithAi(trimmed);
      setSearchText('');
      return;
    }
    if (isVideoNoPhotoMode) {
      onSearchWithVideo(trimmed, {
        mode: trimmed ? 'storyboard' : 'discover',
        imageDataUrl: null,
      });
      setSearchText('');
      return;
    }
    if (isVideoPhotoMode) {
      onSearchWithVideo(trimmed, {
        mode: 'photo-motion',
        imageDataUrl: searchReferencePhoto,
      });
      setSearchText('');
      return;
    }
    if (isMultiImageVideoMode) {
      onSearchWithVideo(trimmed, {
        mode: 'multi-image-video',
        imageDataUrls: searchReferencePhotos,
      });
      setSearchText('');
      return;
    }
    if (isPhotoSearchMode) {
      onSearchWithPhoto(trimmed, searchReferencePhoto);
      setSearchText('');
      return;
    }
    if (!trimmed) return;
    onNavigate(trimmed, settings.openSearchInNewTab);
    setSearchText('');
  };

  const getShortcutIconRadius = () => {
    if (settings.pageStyle === 'custom') {
      if (settings.customIconStyle === 'square') return 'rounded-md';
      if (settings.customIconStyle === 'outline') return 'rounded-xl border-2 bg-transparent';
      if (settings.customIconStyle === 'monogram') return 'rounded-full';
    }
    if (settings.pageStyle === 'gaming') return 'rounded-md';
    if (settings.pageStyle === 'professional') return 'rounded-lg';
    return 'rounded-xl';
  };

  const cardSurfaceClass = isIncognito
    ? 'bg-zinc-900/90 border-violet-500/30 text-zinc-100'
    : settings.pageStyle === 'glass'
    ? 'bg-white/12 backdrop-blur-2xl border-white/25 text-white shadow-lg'
    : settings.pageStyle === 'gaming'
    ? 'bg-[#0B1220]/85 backdrop-blur-xl border-cyan-500/30 text-slate-100'
    : settings.pageStyle === 'colorful'
    ? 'bg-slate-950/55 backdrop-blur-xl border-white/20 text-white'
    : settings.pageStyle === 'custom'
    ? 'backdrop-blur-md border-slate-200/40 shadow-sm'
    : overImageOrDark && hasImageBackdrop
    ? 'bg-slate-950/60 backdrop-blur-xl border-white/20 text-white'
    : `${styleCfg.cardBg} ${styleCfg.surfaceBorder} ${
        styleCfg.isDark ? 'text-zinc-100' : 'text-slate-900'
      }`;

  const customCardInlineStyle: React.CSSProperties | undefined =
    settings.pageStyle === 'custom' && !isIncognito
      ? {
          backgroundColor: settings.customSurfaceColor,
          color: settings.customTextColor,
        }
      : undefined;

  const gridColsClass =
    settings.shortcutsColumns === 3
      ? 'grid-cols-2 sm:grid-cols-3'
      : settings.shortcutsColumns === 5
      ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
      : settings.shortcutsColumns === 6
      ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6'
      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4';

  const renderElement = (el: HomepageElementId) => {
    if (settings.hiddenHomepageElements.includes(el)) return null;

    switch (el) {
      case 'clock':
        return (
          <section key="clock" className="text-center space-y-2 pt-2">
            <div
              className={`text-4xl sm:text-6xl font-semibold tracking-tight tabular-nums ${
                settings.pageStyle === 'gaming' ? 'font-mono' : ''
              }`}
              style={{
                fontFamily:
                  settings.pageStyle === 'professional'
                    ? 'var(--velo-font-serif)'
                    : settings.pageStyle === 'gaming'
                    ? 'var(--velo-font-mono)'
                    : 'var(--velo-font-display)',
              }}
            >
              {formattedTime}
            </div>
            <p className="text-sm sm:text-base opacity-85">
              {greeting}, {activeProfile.name.split(' ')[0]} · {formattedDate}
            </p>
          </section>
        );

      case 'search': {
        const barBase =
          settings.searchBarStyle === 'minimal'
            ? 'border-0 border-b-2 rounded-none bg-transparent px-1'
            : settings.searchBarStyle === 'glass'
            ? 'rounded-2xl bg-white/15 backdrop-blur-2xl border border-white/25 text-white placeholder:text-white/70'
            : settings.searchBarStyle === 'classic'
            ? 'rounded-lg border shadow-2xs'
            : 'rounded-2xl border shadow-lg';

        const barTone =
          settings.searchBarStyle === 'glass'
            ? ''
            : settings.searchBarStyle === 'minimal'
            ? overImageOrDark
              ? 'border-white/40 text-white'
              : 'border-slate-300 text-slate-900'
            : isIncognito
            ? 'bg-zinc-900/95 border-violet-500/40 text-white'
            : styleCfg.isDark ||
              (settings.pageStyle === 'custom' && settings.customTextColor === '#FFFFFF') ||
              hasImageBackdrop
            ? 'bg-slate-950/75 backdrop-blur-xl border-white/20 text-white'
            : 'bg-white border-slate-200 text-slate-900';

        return (
          <section key="search" className="w-full max-w-3xl mx-auto space-y-2.5">
            <form onSubmit={handleSearchSubmit} className="space-y-2.5">
              <div className={`flex items-center gap-2.5 px-3.5 sm:px-4 py-2.5 transition-all ${barBase} ${barTone}`}>
                {isAiSearchMode ? (
                  <Bot
                    className="w-5 h-5 shrink-0"
                    style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                  />
                ) : isMultiImageVideoMode ? (
                  <Images
                    className="w-5 h-5 shrink-0"
                    style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                  />
                ) : isVideoNoPhotoMode || isVideoPhotoMode ? (
                  <Video
                    className="w-5 h-5 shrink-0"
                    style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                  />
                ) : isPhotoSearchMode ? (
                  <Camera
                    className="w-5 h-5 shrink-0"
                    style={{ color: isIncognito ? '#A78BFA' : settings.accentColor }}
                  />
                ) : (
                  <Search className="w-5 h-5 opacity-60 shrink-0" />
                )}

                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={
                    isAiSearchMode
                      ? 'Ask AI anything to start a chat...'
                      : isVideoNoPhotoMode
                      ? 'Describe a video script or topic (No Photo)...'
                      : isVideoPhotoMode
                      ? searchReferencePhoto
                        ? 'Image attached — write your animation prompt (e.g. slow zoom with sparkles)...'
                        : 'Upload an image, then write an animation prompt...'
                      : isMultiImageVideoMode
                      ? searchReferencePhotos.length > 0
                        ? `${searchReferencePhotos.length} image${searchReferencePhotos.length === 1 ? '' : 's'} attached — write your animation prompt...`
                        : 'Upload photos, then write an animation prompt (Free, 0 Credits)...'
                      : isPhotoSearchMode
                      ? 'Search photos or attach a photo for AI visual analysis...'
                      : settings.searchPlaceholder || t.searchOrUrl
                  }
                  aria-label={
                    isAiSearchMode
                      ? 'AI Chat search bar'
                      : isVideoNoPhotoMode
                      ? 'Video without photo AI search bar'
                      : isVideoPhotoMode
                      ? 'Video with photo AI search bar'
                      : isMultiImageVideoMode
                      ? 'Multi-image to free AI video search bar'
                      : isPhotoSearchMode
                      ? 'Photo AI search bar'
                      : 'Homepage search bar'
                  }
                  className="flex-1 min-w-0 bg-transparent text-sm sm:text-base focus:outline-none placeholder:opacity-60"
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
                        <div
                          className={`flex items-center gap-1.5 pl-1 pr-1.5 py-0.5 rounded-lg border shrink-0 ${
                            overImageOrDark
                              ? 'bg-white/10 border-white/20'
                              : 'bg-slate-100 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center -space-x-1.5">
                            {searchReferencePhotos.slice(0, 4).map((src, idx) => (
                              <img
                                key={`${idx}-${src.slice(0, 24)}`}
                                src={src}
                                alt={`Frame ${idx + 1}`}
                                className="w-6 h-6 rounded object-cover ring-1 ring-white/80 dark:ring-zinc-900"
                              />
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => photoInputRef.current?.click()}
                            className="text-[11px] font-medium hover:underline whitespace-nowrap tabular-nums pl-0.5"
                            title="Add more photos (up to 8)"
                          >
                            {searchReferencePhotos.length} {searchReferencePhotos.length === 1 ? 'photo' : 'photos'} +
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeSearchReferencePhotos([])}
                            className="p-0.5 rounded opacity-70 hover:opacity-100"
                            aria-label="Clear attached photos"
                            title="Clear attached photos"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            overImageOrDark
                              ? 'border-white/20 bg-white/10 hover:bg-white/20'
                              : 'border-slate-200 bg-slate-100 hover:bg-slate-200/70'
                          }`}
                          title="Select multiple photos (2 to 8) for free AI video"
                        >
                          <Images className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Add Photos (2+)</span>
                        </button>
                      )
                    ) : searchReferencePhoto ? (
                      <div
                        className={`flex items-center gap-1.5 pl-1 pr-1.5 py-0.5 rounded-lg border shrink-0 ${
                          overImageOrDark
                            ? 'bg-white/10 border-white/20'
                            : 'bg-slate-100 border-slate-200'
                        }`}
                      >
                        <img
                          src={searchReferencePhoto}
                          alt="Attached reference"
                          className="w-6 h-6 rounded object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className="text-[11px] font-medium hover:underline whitespace-nowrap"
                          title="Replace attached photo"
                        >
                          Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeSearchReferencePhoto(null)}
                          className="p-0.5 rounded opacity-70 hover:opacity-100"
                          aria-label="Remove attached photo"
                          title="Remove attached photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          overImageOrDark
                            ? 'border-white/20 bg-white/10 hover:bg-white/20'
                            : 'border-slate-200 bg-slate-100 hover:bg-slate-200/70'
                        }`}
                        title="Attach a reference photo"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Add Photo</span>
                      </button>
                    )}
                  </>
                )}

                {isWebSearchMode && (
                  <select
                    value={settings.searchEngine}
                    onChange={(e) =>
                      onUpdateSettings({
                        searchEngine: e.target.value as BrowserSettings['searchEngine'],
                      })
                    }
                    aria-label="Select search engine"
                    className="hidden sm:block text-xs font-medium bg-transparent border border-current/15 rounded-lg px-2 py-1 focus:outline-none cursor-pointer shrink-0"
                  >
                    {Object.entries(SEARCH_ENGINES).map(([id, engine]) => (
                      <option key={id} value={id} className="text-slate-900 bg-white">
                        {engine.name}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="submit"
                  className="px-3.5 sm:px-4 py-1.5 rounded-xl text-xs sm:text-sm font-medium text-white shrink-0 transition-opacity hover:opacity-90 whitespace-nowrap"
                  style={{ backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }}
                >
                  {isAiSearchMode
                    ? 'Ask AI'
                    : isVideoNoPhotoMode
                    ? 'Video AI'
                    : isVideoPhotoMode
                    ? 'Animate Photo'
                    : isMultiImageVideoMode
                    ? 'Animate Video'
                    : isPhotoSearchMode
                    ? 'Photo AI'
                    : 'Go'}
                </button>
              </div>

              {isMultiImageVideoMode && searchReferencePhotos.length === 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span className="opacity-80">
                    Free · No Credits — upload 2 or more images, then write an animation prompt
                  </span>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-medium transition-colors whitespace-nowrap shrink-0 ${
                      overImageOrDark
                        ? 'bg-white/10 border-white/25 text-white hover:bg-white/20'
                        : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <Images className="w-3.5 h-3.5" />
                    <span>Upload 2+ Images</span>
                  </button>
                </div>
              )}

              {((isVideoPhotoMode && searchReferencePhoto) ||
                (isMultiImageVideoMode && searchReferencePhotos.length > 0)) && (
                <div
                  className={`rounded-xl border p-2.5 space-y-2 ${
                    overImageOrDark
                      ? 'bg-slate-950/60 border-white/15 backdrop-blur-xl text-white'
                      : 'bg-white/95 border-slate-200 text-slate-900 shadow-xs'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {(isMultiImageVideoMode
                      ? searchReferencePhotos
                      : searchReferencePhoto
                      ? [searchReferencePhoto]
                      : []
                    ).map((src, idx) => (
                      <div
                        key={`${idx}-${src.slice(0, 24)}`}
                        className="relative group w-12 h-9 rounded-md overflow-hidden border border-current/20 shrink-0"
                      >
                        <img
                          src={src}
                          alt={`Uploaded ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-0.5 left-0.5 px-1 rounded bg-black/70 text-white text-[9px] font-mono tabular-nums">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (isMultiImageVideoMode) {
                              onChangeSearchReferencePhotos(
                                searchReferencePhotos.filter((_, i) => i !== idx)
                              );
                            } else {
                              onChangeSearchReferencePhoto(null);
                            }
                          }}
                          className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/70 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-label={`Remove image ${idx + 1}`}
                          title={`Remove image ${idx + 1}`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                    {isMultiImageVideoMode && searchReferencePhotos.length < 8 && (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="h-9 px-2.5 rounded-md border border-dashed border-current/25 text-[11px] font-medium hover:bg-current/5 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add More</span>
                      </button>
                    )}
                    <span className="text-[11px] opacity-70 ml-auto tabular-nums">
                      Write your animation prompt above &amp; click Animate
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium opacity-75 mr-1">
                      Animation prompt:
                    </span>
                    {[
                      'Slow zoom in with warm golden glow',
                      'Cinematic orbit with glowing sparkles',
                      'Gentle pan right with falling snow',
                      'Dramatic tilt up in moody rain',
                    ].map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => {
                          setSearchText(idea);
                          searchInputRef.current?.focus();
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          overImageOrDark
                            ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Search Bar Mode Switcher */}
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <div
                  className={`inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl border ${
                    overImageOrDark
                      ? 'bg-slate-950/55 border-white/15 backdrop-blur-xl'
                      : 'bg-slate-100/95 border-slate-200'
                  }`}
                  role="group"
                  aria-label="Search bar mode"
                >
                  {(
                    [
                      { id: 'web', label: 'Web', icon: Search, title: 'Switch to Web Search' },
                      {
                        id: 'ai',
                        label: 'AI Chat',
                        icon: Bot,
                        title: 'Switch search bar to Chat With AI',
                      },
                      {
                        id: 'video',
                        label: 'Video (No Photo)',
                        icon: Video,
                        title: 'Switch search bar to Video with AI (No Photo)',
                      },
                      {
                        id: 'video-photo',
                        label: 'Video + Photo',
                        icon: ImagePlus,
                        title: 'Switch search bar to Video + Photo with AI',
                      },
                      {
                        id: 'multi-image-video',
                        label: 'Multi-Image Video (Free)',
                        icon: Images,
                        title: 'Switch search bar to More Than One Image to Video with AI (Free, No Credits)',
                      },
                      {
                        id: 'photo',
                        label: 'Photo AI',
                        icon: Camera,
                        title: 'Switch search bar to Photo AI',
                      },
                    ] as Array<{
                      id: BrowserSettings['searchBarMode'];
                      label: string;
                      icon: React.ComponentType<{ className?: string }>;
                      title: string;
                    }>
                  ).map((modeBtn) => {
                    const IconComp = modeBtn.icon;
                    const active = settings.searchBarMode === modeBtn.id;
                    return (
                      <button
                        key={modeBtn.id}
                        type="button"
                        onClick={() => {
                          if (
                            modeBtn.id === 'multi-image-video' &&
                            searchReferencePhotos.length === 0 &&
                            searchReferencePhoto
                          ) {
                            onChangeSearchReferencePhotos([searchReferencePhoto]);
                          } else if (
                            modeBtn.id === 'video-photo' &&
                            !searchReferencePhoto &&
                            searchReferencePhotos.length > 0
                          ) {
                            onChangeSearchReferencePhoto(searchReferencePhotos[0]);
                          }
                          onUpdateSettings({ searchBarMode: modeBtn.id });
                          setTimeout(() => searchInputRef.current?.focus(), 20);
                        }}
                        aria-pressed={active}
                        title={modeBtn.title}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? modeBtn.id === 'web'
                              ? overImageOrDark
                                ? 'bg-white/20 text-white'
                                : 'bg-white text-slate-900 shadow-2xs'
                              : 'text-white shadow-2xs'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                        style={
                          active && modeBtn.id !== 'web'
                            ? { backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }
                            : undefined
                        }
                      >
                        <IconComp className="w-3.5 h-3.5 shrink-0" />
                        <span>{modeBtn.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {photoAttachError && (
                <p className="text-center text-xs text-rose-400">{photoAttachError}</p>
              )}
            </form>
          </section>
        );
      }

      case 'shortcuts':
        return (
          <section key="shortcuts" className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold tracking-tight opacity-90">
                {t.quickShortcuts}
              </h2>
              <div className="flex items-center gap-2">
                <div
                  className={`flex items-center p-0.5 rounded-lg border ${
                    overImageOrDark
                      ? 'bg-black/25 border-white/15'
                      : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ shortcutsLayout: 'grid' })}
                    className={`p-1.5 rounded-md transition-colors ${
                      settings.shortcutsLayout === 'grid'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    title={t.gridLayout}
                    aria-label={t.gridLayout}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ shortcutsLayout: 'list' })}
                    className={`p-1.5 rounded-md transition-colors ${
                      settings.shortcutsLayout === 'list'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    title={t.listLayout}
                    aria-label={t.listLayout}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onOpenAddShortcut}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${cardSurfaceClass}`}
                  style={customCardInlineStyle}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.addShortcut}</span>
                </button>
              </div>
            </div>

            {settings.shortcutsLayout === 'grid' ? (
              <div className={`grid gap-3 ${gridColsClass}`}>
                {shortcuts.map((sc) => (
                  <div
                    key={sc.id}
                    style={customCardInlineStyle}
                    className={`group relative rounded-xl border p-4 transition-transform hover:-translate-y-0.5 ${cardSurfaceClass}`}
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(sc.url)}
                      className="w-full flex items-center gap-3 text-left"
                    >
                      <div
                        className={`w-10 h-10 flex items-center justify-center font-semibold text-sm shrink-0 ${getShortcutIconRadius()} ${
                          settings.pageStyle === 'custom' && settings.customIconStyle === 'outline'
                            ? 'text-current border-current/40'
                            : 'text-white'
                        }`}
                        style={
                          settings.pageStyle === 'custom' && settings.customIconStyle === 'outline'
                            ? { borderColor: sc.accentColor, color: sc.accentColor }
                            : { backgroundColor: sc.accentColor }
                        }
                      >
                        {sc.iconText}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold truncate">{sc.title}</div>
                        <div className="text-xs opacity-60 truncate">
                          {getDomainFromUrl(sc.url)} · {sc.category}
                        </div>
                      </div>
                    </button>

                    <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onEditShortcut(sc)}
                        className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/15"
                        title="Edit shortcut"
                        aria-label={`Edit ${sc.title}`}
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteShortcut(sc.id)}
                        className="p-1 rounded-md hover:bg-rose-500/20 text-rose-500"
                        title="Remove shortcut"
                        aria-label={`Remove ${sc.title}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={customCardInlineStyle}
                className={`rounded-xl border divide-y divide-current/10 overflow-hidden ${cardSurfaceClass}`}
              >
                {shortcuts.map((sc) => (
                  <div
                    key={sc.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(sc.url)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left"
                    >
                      <div
                        className={`w-8 h-8 flex items-center justify-center text-xs font-semibold text-white shrink-0 ${getShortcutIconRadius()}`}
                        style={{ backgroundColor: sc.accentColor }}
                      >
                        {sc.iconText}
                      </div>
                      <span className="text-sm font-medium truncate">{sc.title}</span>
                      <span className="text-xs opacity-55 truncate hidden sm:inline">
                        {getDomainFromUrl(sc.url)} · {sc.category}
                      </span>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEditShortcut(sc)}
                        className="p-1.5 rounded-lg opacity-60 hover:opacity-100"
                        aria-label={`Edit ${sc.title}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteShortcut(sc.id)}
                        className="p-1.5 rounded-lg opacity-60 hover:opacity-100 hover:text-rose-500"
                        aria-label={`Delete ${sc.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        );

      case 'notes': {
        const handleCreateSticky = (e: React.FormEvent) => {
          e.preventDefault();
          if (!newNoteTitle.trim() && !newNoteContent.trim()) return;
          onAddNote(newNoteTitle.trim() || 'Quick Note', newNoteContent.trim(), newNoteColor);
          setNewNoteTitle('');
          setNewNoteContent('');
          setAddingNote(false);
        };

        const startEditingNote = (note: ReadingNote) => {
          setEditingNoteId(note.id);
          setEditNoteTitle(note.title);
          setEditNoteContent(note.content);
          setEditNoteColor(note.color || 'amber');
        };

        const saveEditingNote = (e: React.FormEvent, id: string) => {
          e.preventDefault();
          onUpdateNote(id, {
            title: editNoteTitle.trim() || 'Quick Note',
            content: editNoteContent.trim(),
            color: editNoteColor,
            updatedAt: Date.now(),
          });
          setEditingNoteId(null);
        };

        return (
          <section key="notes" className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-sm font-semibold tracking-tight opacity-90">
                  Quick Sticky Notes
                </h2>
                <span className="text-xs opacity-60 tabular-nums">
                  {notes.length} {notes.length === 1 ? 'note' : 'notes'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setAddingNote((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${cardSurfaceClass}`}
                style={customCardInlineStyle}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingNote ? t.cancel : 'New Sticky Note'}</span>
              </button>
            </div>

            {addingNote && (
              <form
                onSubmit={handleCreateSticky}
                style={customCardInlineStyle}
                className={`rounded-xl border p-4 space-y-3 ${cardSurfaceClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={newNoteTitle}
                    onChange={(e) => setNewNoteTitle(e.target.value)}
                    placeholder="Note title..."
                    autoFocus
                    className="flex-1 min-w-[180px] bg-transparent text-sm font-semibold focus:outline-none border-b border-current/15 pb-1"
                  />
                  <div className="flex items-center gap-1.5">
                    {STICKY_NOTE_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => setNewNoteColor(sw.id)}
                        className={`w-5 h-5 rounded-full transition-transform ${
                          newNoteColor === sw.id ? 'ring-2 ring-offset-1 ring-blue-500 scale-110' : ''
                        }`}
                        style={{ backgroundColor: sw.dot }}
                        aria-label={`Sticky color ${sw.id}`}
                      />
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  placeholder="Write a quick reminder, link note, or task..."
                  className="w-full bg-transparent text-xs sm:text-sm focus:outline-none resize-none placeholder:opacity-55"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingNote(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium opacity-75 hover:opacity-100"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white"
                    style={{ backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }}
                  >
                    Pin Note
                  </button>
                </div>
              </form>
            )}

            {notes.length === 0 && !addingNote ? (
              <div
                style={customCardInlineStyle}
                className={`rounded-xl border p-6 text-center space-y-2 ${cardSurfaceClass}`}
              >
                <p className="text-xs sm:text-sm opacity-70">
                  No sticky notes yet. Pin quick reminders or research snippets right onto your homepage.
                </p>
                <button
                  type="button"
                  onClick={() => setAddingNote(true)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-white"
                  style={{ backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }}
                >
                  Create First Sticky Note
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {notes.map((note) => {
                  const swatch =
                    STICKY_NOTE_SWATCHES.find((s) => s.id === (note.color || 'amber')) ||
                    STICKY_NOTE_SWATCHES[0];
                  const noteToneClass =
                    settings.pageStyle === 'glass'
                      ? 'bg-white/15 backdrop-blur-2xl border-white/25 text-white'
                      : overImageOrDark
                      ? `${swatch.darkCard} backdrop-blur-xl`
                      : swatch.lightCard;

                  if (editingNoteId === note.id) {
                    return (
                      <form
                        key={note.id}
                        onSubmit={(e) => saveEditingNote(e, note.id)}
                        className={`rounded-xl border p-4 space-y-2.5 ${noteToneClass}`}
                      >
                        <input
                          type="text"
                          value={editNoteTitle}
                          onChange={(e) => setEditNoteTitle(e.target.value)}
                          className="w-full bg-transparent text-sm font-semibold focus:outline-none border-b border-current/20 pb-1"
                          autoFocus
                        />
                        <textarea
                          rows={3}
                          value={editNoteContent}
                          onChange={(e) => setEditNoteContent(e.target.value)}
                          className="w-full bg-transparent text-xs leading-relaxed focus:outline-none resize-none"
                        />
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            {STICKY_NOTE_SWATCHES.map((sw) => (
                              <button
                                key={sw.id}
                                type="button"
                                onClick={() => setEditNoteColor(sw.id)}
                                className={`w-4 h-4 rounded-full ${
                                  editNoteColor === sw.id ? 'ring-2 ring-blue-500 scale-110' : ''
                                }`}
                                style={{ backgroundColor: sw.dot }}
                                aria-label={`Color ${sw.id}`}
                              />
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="px-2.5 py-1 rounded-md text-xs opacity-75 hover:opacity-100"
                            >
                              {t.cancel}
                            </button>
                            <button
                              type="submit"
                              className="px-3 py-1 rounded-md text-xs font-medium bg-blue-600 text-white"
                            >
                              {t.save}
                            </button>
                          </div>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <article
                      key={note.id}
                      className={`group rounded-xl border p-4 flex flex-col justify-between gap-3 transition-transform hover:-translate-y-0.5 ${noteToneClass}`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold leading-snug">{note.title}</h3>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditingNote(note)}
                              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/15"
                              title="Edit sticky note"
                              aria-label={`Edit ${note.title}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteNote(note.id)}
                              className="p-1 rounded hover:bg-rose-500/20 text-rose-500"
                              title="Delete sticky note"
                              aria-label={`Delete ${note.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed opacity-85 whitespace-pre-wrap">
                          {note.content}
                        </p>
                      </div>
                      <div className="text-[11px] opacity-60 tabular-nums">
                        Updated {formatRelativeTime(note.updatedAt)}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        );
      }

      case 'recent':
        if (history.length === 0 && bookmarks.length === 0) return null;
        return (
          <section key="recent" className="space-y-3">
            <h2 className="text-sm font-semibold tracking-tight opacity-90">
              {t.continueBrowsing}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {history.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.url)}
                  style={customCardInlineStyle}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-transform hover:-translate-y-0.5 ${cardSurfaceClass}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Clock className="w-4 h-4 opacity-55 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{item.title}</div>
                      <div className="text-xs opacity-60 truncate">
                        {getDomainFromUrl(item.url)} · {formatRelativeTime(item.visitedAt)}
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 opacity-45 shrink-0" />
                </button>
              ))}
            </div>
          </section>
        );

      case 'brief':
        return (
          <section key="brief" className="space-y-3">
            <div
              style={customCardInlineStyle}
              className={`rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardSurfaceClass}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }}
                >
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold">{t.dailyBrief}</div>
                  <div className="text-xs opacity-70">
                    {settings.blockTrackers ? 'Tracker shield active' : 'Tracker shield paused'} ·{' '}
                    {bookmarks.length} bookmarks · {styleCfg.name} style
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {(['modern', 'dark', 'gaming', 'glass', 'professional', 'colorful'] as PageStyleId[]).map(
                  (pid) => (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => onApplyPageStyle(pid)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        settings.pageStyle === pid
                          ? 'text-white border-transparent'
                          : 'border-current/15 hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                      style={
                        settings.pageStyle === pid
                          ? { backgroundColor: settings.accentColor }
                          : undefined
                      }
                    >
                      {PAGE_STYLE_CONFIGS[pid].name}
                    </button>
                  )
                )}
              </div>
            </div>
          </section>
        );
    }
  };

  return (
    <div
      className={`relative w-full h-full overflow-y-auto velo-scroll ${
        isIncognito
          ? 'bg-[#0E0C15] text-zinc-100'
          : settings.pageStyle === 'colorful' && !usingCustomUpload
          ? 'velo-colorful-bg text-white'
          : `${styleCfg.canvasBg} ${overImageOrDark ? 'text-white' : 'text-slate-900'}`
      }`}
    >
      {/* Background Wallpaper Layer */}
      {!isIncognito && (
        <>
          {usingCustomUpload && customWallpaperUrl ? (
            <img
              src={customWallpaperUrl}
              alt="Personal custom wallpaper"
              className="fixed inset-0 w-full h-full object-cover pointer-events-none select-none"
              style={{
                filter: settings.wallpaperBlur > 0 ? `blur(${settings.wallpaperBlur}px)` : undefined,
                transform: settings.wallpaperBlur > 0 ? 'scale(1.04)' : undefined,
              }}
            />
          ) : wallpaper?.type === 'image' && wallpaper.src ? (
            <img
              src={wallpaper.src}
              alt={wallpaper.label}
              referrerPolicy="no-referrer"
              className="fixed inset-0 w-full h-full object-cover pointer-events-none select-none"
              style={{
                filter: settings.wallpaperBlur > 0 ? `blur(${settings.wallpaperBlur}px)` : undefined,
                transform: settings.wallpaperBlur > 0 ? 'scale(1.04)' : undefined,
              }}
            />
          ) : wallpaper?.type === 'gradient' && wallpaper.cssValue ? (
            <div className={`fixed inset-0 pointer-events-none ${wallpaper.cssValue}`} />
          ) : null}

          {hasImageBackdrop && (
            <div
              className="fixed inset-0 pointer-events-none bg-slate-950 transition-opacity"
              style={{ opacity: settings.wallpaperOverlayOpacity }}
            />
          )}
        </>
      )}

      {/* Main Content Container */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-8">
        {/* Top utility row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium opacity-80">
            {isIncognito ? (
              <>
                <EyeOff className="w-4 h-4 text-violet-400" />
                <span>Private Browsing Session</span>
              </>
            ) : (
              <>
                <Compass className="w-4 h-4" />
                <span>
                  {styleCfg.name} Style · {SEARCH_ENGINES[settings.searchEngine].name}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="https://mgx-ygb63ftoek.atoms.world/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('https://mgx-ygb63ftoek.atoms.world/');
              }}
              aria-label="WIVLEX TV"
              title="Open WIVLEX TV (https://mgx-ygb63ftoek.atoms.world/)"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/95 border border-slate-200/90 text-slate-800 shadow-xs hover:bg-white hover:shadow-sm transition-all whitespace-nowrap shrink-0"
            >
              <span className="w-28 h-6 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/Untitled_design__5_-Photoroom_c87b1ec2.png"
                  alt="WIVLEX TV"
                  referrerPolicy="no-referrer"
                  className="w-44 h-44 max-w-none object-contain pointer-events-none"
                />
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            </a>

            <a
              href="https://coyouotv.ai.studio"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('https://coyouotv.ai.studio');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              style={{ backgroundColor: isIncognito ? '#7C3AED' : settings.accentColor }}
            >
              <span>coyouotv</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>

            {!isIncognito && (
              <button
                type="button"
                onClick={onOpenCustomize}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${cardSurfaceClass}`}
                style={customCardInlineStyle}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Customize Homepage</span>
              </button>
            )}
          </div>
        </div>

        {isIncognito && (
          <div className="rounded-2xl border border-violet-500/30 bg-violet-950/35 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-11 h-11 rounded-xl bg-violet-600/25 border border-violet-400/30 flex items-center justify-center text-violet-300 shrink-0">
              <EyeOff className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h1 className="text-base font-semibold text-white">You are browsing privately</h1>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Pages opened in Private Tabs are not saved to your browsing history, bookmarks stay
                read-only, and third-party trackers remain blocked.
              </p>
            </div>
          </div>
        )}

        {/* Ordered Homepage Sections */}
        {settings.homepageElementsOrder.map((el) => renderElement(el))}

        {/* Empty hint if user hid all elements */}
        {settings.homepageElementsOrder.every((el) =>
          settings.hiddenHomepageElements.includes(el)
        ) && (
          <div className={`rounded-xl border p-8 text-center space-y-3 ${cardSurfaceClass}`}>
            <SlidersHorizontal className="w-6 h-6 mx-auto opacity-60" />
            <p className="text-sm font-medium">All homepage widgets are currently hidden.</p>
            <button
              type="button"
              onClick={onOpenCustomize}
              className="px-4 py-2 rounded-lg text-xs font-medium text-white"
              style={{ backgroundColor: settings.accentColor }}
            >
              Restore Homepage Elements
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
