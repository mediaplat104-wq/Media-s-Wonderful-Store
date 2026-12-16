import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import {
  FONT_FAMILIES,
  PAGE_STYLE_CONFIGS,
  SEARCH_ENGINES,
  WALLPAPER_OPTIONS,
} from '../data/presets';
import {
  BrowserSettings,
  ColorHarmonyMode,
  CustomIconStyleId,
  CustomThemePreset,
  FontFamilyId,
  HomepageElementId,
  PageStyleId,
  SearchBarStyleId,
  SearchEngineId,
} from '../types/browser';
import {
  adjustAccentForContrast,
  buildAccentPalette,
  getContrastRatio,
  hexToHsl,
  hslToHex,
  isColorDark,
  normalizeHexColor,
} from '../utils/color';

interface CustomizeDrawerProps {
  settings: BrowserSettings;
  customWallpaperUrl: string | null;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onApplyPageStyle: (styleId: PageStyleId) => void;
  onApplyCustomTheme: (theme: CustomThemePreset) => void;
  onUploadWallpaper: (file: File) => void;
  onResetHomepage: () => void;
  onClose: () => void;
}

const ELEMENT_LABELS: Record<HomepageElementId, string> = {
  clock: 'Clock & Greeting',
  search: 'Search Bar',
  shortcuts: 'Favorite Website Shortcuts',
  notes: 'Quick Sticky Notes',
  recent: 'Recent Activity',
  brief: 'Workspace & Quick Style Bar',
};

const ACCENT_PRESETS = [
  '#2563EB',
  '#0D9488',
  '#06B6D4',
  '#7C3AED',
  '#EA580C',
  '#DC2626',
  '#9A6B32',
  '#0F172A',
];

const HARMONY_MODES: Array<{ id: ColorHarmonyMode; label: string }> = [
  { id: 'monochrome', label: 'Mono' },
  { id: 'analogous', label: 'Analogous' },
  { id: 'complementary', label: 'Complement' },
  { id: 'triadic', label: 'Triadic' },
];

type DrawerTab = 'themes' | 'layout';

interface ThemeDraft {
  editingId: string | null;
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
}

function draftFromSettings(settings: BrowserSettings, editing?: CustomThemePreset | null): ThemeDraft {
  if (editing) {
    return {
      editingId: editing.id,
      name: editing.name,
      tagline: editing.tagline,
      pageStyle: editing.pageStyle,
      accentColor: editing.accentColor,
      secondaryAccentColor: editing.secondaryAccentColor,
      customSurfaceColor: editing.customSurfaceColor,
      customTextColor: editing.customTextColor,
      customIconStyle: editing.customIconStyle,
      wallpaperId: editing.wallpaperId,
      wallpaperOverlayOpacity: editing.wallpaperOverlayOpacity,
      wallpaperBlur: editing.wallpaperBlur,
      searchBarStyle: editing.searchBarStyle,
      fontFamily: editing.fontFamily,
    };
  }
  return {
    editingId: null,
    name: '',
    tagline: '',
    pageStyle: 'custom',
    accentColor: settings.accentColor,
    secondaryAccentColor: settings.secondaryAccentColor || '#0EA5E9',
    customSurfaceColor: settings.customSurfaceColor,
    customTextColor: settings.customTextColor,
    customIconStyle: settings.customIconStyle,
    wallpaperId: settings.wallpaperId,
    wallpaperOverlayOpacity: settings.wallpaperOverlayOpacity,
    wallpaperBlur: settings.wallpaperBlur,
    searchBarStyle: settings.searchBarStyle,
    fontFamily: settings.fontFamily,
  };
}

export const CustomizeDrawer: React.FC<CustomizeDrawerProps> = ({
  settings,
  customWallpaperUrl,
  onUpdateSettings,
  onApplyPageStyle,
  onApplyCustomTheme,
  onUploadWallpaper,
  onResetHomepage,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('themes');
  const [harmonyMode, setHarmonyMode] = useState<ColorHarmonyMode>('analogous');
  const [hexDraft, setHexDraft] = useState(settings.accentColor);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [themeDraft, setThemeDraft] = useState<ThemeDraft>(() => draftFromSettings(settings));
  const [importOpen, setImportOpen] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const normalizedAccent = normalizeHexColor(settings.accentColor) || '#2563EB';
  const hsl = useMemo(() => hexToHsl(normalizedAccent), [normalizedAccent]);
  const palette = useMemo(
    () => buildAccentPalette(normalizedAccent, harmonyMode),
    [normalizedAccent, harmonyMode]
  );

  const whiteContrast = useMemo(
    () => getContrastRatio(normalizedAccent, '#FFFFFF'),
    [normalizedAccent]
  );
  const darkInkContrast = useMemo(
    () => getContrastRatio(normalizedAccent, '#0F172A'),
    [normalizedAccent]
  );

  const applyAccentHex = (rawHex: string, updateSecondary = false) => {
    const valid = normalizeHexColor(rawHex);
    if (!valid) return;
    setHexDraft(valid);
    if (updateSecondary) {
      const nextPalette = buildAccentPalette(valid, harmonyMode);
      onUpdateSettings({
        accentColor: valid,
        secondaryAccentColor: nextPalette.companion,
        activeCustomThemeId: null,
      });
    } else {
      onUpdateSettings({
        accentColor: valid,
        activeCustomThemeId: null,
      });
    }
  };

  const handleSaveAccentSwatch = () => {
    const existing = settings.customAccents || [];
    if (existing.includes(normalizedAccent) || ACCENT_PRESETS.includes(normalizedAccent)) {
      return;
    }
    onUpdateSettings({ customAccents: [normalizedAccent, ...existing].slice(0, 12) });
  };

  const handleRemoveAccentSwatch = (hex: string) => {
    onUpdateSettings({
      customAccents: (settings.customAccents || []).filter((c) => c !== hex),
    });
  };

  const openCreatorNew = () => {
    setThemeDraft(draftFromSettings(settings, null));
    setImportOpen(false);
    setImportError('');
    setCreatorOpen(true);
  };

  const openCreatorEdit = (preset: CustomThemePreset) => {
    setThemeDraft(draftFromSettings(settings, preset));
    setImportOpen(false);
    setImportError('');
    setCreatorOpen(true);
  };

  const handleSaveThemePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = themeDraft.name.trim() || `Custom Theme ${(settings.customThemes?.length || 0) + 1}`;
    const cleanTagline =
      themeDraft.tagline.trim() ||
      `${PAGE_STYLE_CONFIGS[themeDraft.pageStyle].name} layout with ${themeDraft.accentColor} accent`;

    const savedPreset: CustomThemePreset = {
      id: themeDraft.editingId || `theme-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      tagline: cleanTagline,
      pageStyle: themeDraft.pageStyle,
      accentColor: normalizeHexColor(themeDraft.accentColor) || '#2563EB',
      secondaryAccentColor: normalizeHexColor(themeDraft.secondaryAccentColor) || '#0EA5E9',
      customSurfaceColor: normalizeHexColor(themeDraft.customSurfaceColor) || '#FFFFFF',
      customTextColor: themeDraft.customTextColor,
      customIconStyle: themeDraft.customIconStyle,
      wallpaperId: themeDraft.wallpaperId,
      wallpaperOverlayOpacity: themeDraft.wallpaperOverlayOpacity,
      wallpaperBlur: themeDraft.wallpaperBlur,
      searchBarStyle: themeDraft.searchBarStyle,
      fontFamily: themeDraft.fontFamily,
      createdAt: Date.now(),
    };

    const existing = settings.customThemes || [];
    const nextThemes = themeDraft.editingId
      ? existing.map((t) => (t.id === themeDraft.editingId ? savedPreset : t))
      : [savedPreset, ...existing];

    onUpdateSettings({
      customThemes: nextThemes,
      activeCustomThemeId: savedPreset.id,
      pageStyle: savedPreset.pageStyle,
      accentColor: savedPreset.accentColor,
      secondaryAccentColor: savedPreset.secondaryAccentColor,
      customSurfaceColor: savedPreset.customSurfaceColor,
      customTextColor: savedPreset.customTextColor,
      customIconStyle: savedPreset.customIconStyle,
      wallpaperId: savedPreset.wallpaperId,
      wallpaperOverlayOpacity: savedPreset.wallpaperOverlayOpacity,
      wallpaperBlur: savedPreset.wallpaperBlur,
      searchBarStyle: savedPreset.searchBarStyle,
      fontFamily: savedPreset.fontFamily,
    });
    setHexDraft(savedPreset.accentColor);
    setCreatorOpen(false);
  };

  const handleDuplicateTheme = (preset: CustomThemePreset) => {
    const copy: CustomThemePreset = {
      ...preset,
      id: `theme-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${preset.name} Copy`,
      createdAt: Date.now(),
    };
    onUpdateSettings({
      customThemes: [copy, ...(settings.customThemes || [])],
    });
  };

  const handleDeleteTheme = (id: string) => {
    onUpdateSettings({
      customThemes: (settings.customThemes || []).filter((t) => t.id !== id),
      activeCustomThemeId: settings.activeCustomThemeId === id ? null : settings.activeCustomThemeId,
    });
  };

  const handleCopyThemeJson = (preset: CustomThemePreset) => {
    const payload = JSON.stringify(preset, null, 2);
    navigator.clipboard?.writeText(payload);
    setCopiedId(preset.id);
    setTimeout(() => setCopiedId((prev) => (prev === preset.id ? null : prev)), 1800);
  };

  const handleImportThemeJson = () => {
    setImportError('');
    try {
      const parsed = JSON.parse(importJson) as Partial<CustomThemePreset>;
      const accent = normalizeHexColor(parsed.accentColor || '');
      if (!parsed.name || !accent) {
        setImportError('JSON must include a theme "name" and valid hex "accentColor".');
        return;
      }
      const imported: CustomThemePreset = {
        id: `theme-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: String(parsed.name).slice(0, 48),
        tagline: String(parsed.tagline || 'Imported custom theme').slice(0, 90),
        pageStyle: parsed.pageStyle && PAGE_STYLE_CONFIGS[parsed.pageStyle] ? parsed.pageStyle : 'custom',
        accentColor: accent,
        secondaryAccentColor: normalizeHexColor(parsed.secondaryAccentColor || '') || '#0EA5E9',
        customSurfaceColor: normalizeHexColor(parsed.customSurfaceColor || '') || '#FFFFFF',
        customTextColor: parsed.customTextColor === '#FFFFFF' ? '#FFFFFF' : '#0F172A',
        customIconStyle:
          parsed.customIconStyle === 'square' ||
          parsed.customIconStyle === 'outline' ||
          parsed.customIconStyle === 'monogram'
            ? parsed.customIconStyle
            : 'rounded',
        wallpaperId: parsed.wallpaperId || 'alpine',
        wallpaperOverlayOpacity:
          typeof parsed.wallpaperOverlayOpacity === 'number' ? parsed.wallpaperOverlayOpacity : 0.28,
        wallpaperBlur: typeof parsed.wallpaperBlur === 'number' ? parsed.wallpaperBlur : 0,
        searchBarStyle:
          parsed.searchBarStyle === 'classic' ||
          parsed.searchBarStyle === 'glass' ||
          parsed.searchBarStyle === 'minimal'
            ? parsed.searchBarStyle
            : 'elevated',
        fontFamily:
          parsed.fontFamily && FONT_FAMILIES[parsed.fontFamily] ? parsed.fontFamily : 'plus-jakarta',
        createdAt: Date.now(),
      };
      onUpdateSettings({
        customThemes: [imported, ...(settings.customThemes || [])],
      });
      onApplyCustomTheme(imported);
      setImportJson('');
      setImportOpen(false);
    } catch {
      setImportError('Invalid JSON format. Paste an exported Velo theme object.');
    }
  };

  const moveElement = (id: HomepageElementId, direction: -1 | 1) => {
    const list = [...settings.homepageElementsOrder];
    const idx = list.indexOf(id);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return;
    [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
    onUpdateSettings({ homepageElementsOrder: list });
  };

  const toggleVisibility = (id: HomepageElementId) => {
    const exists = settings.hiddenHomepageElements.includes(id);
    const next = exists
      ? settings.hiddenHomepageElements.filter((item) => item !== id)
      : [...settings.hiddenHomepageElements, id];
    onUpdateSettings({ hiddenHomepageElements: next });
  };

  const previewWallpaper = WALLPAPER_OPTIONS.find((w) => w.id === themeDraft.wallpaperId);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px] flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg h-full bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 border-l border-slate-200 dark:border-zinc-800 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        aria-label="Customize Homepage"
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Customize Homepage</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Accent palettes, custom theme presets, wallpapers, and layout
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 shrink-0"
              aria-label="Close customizer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-800/80">
            <button
              type="button"
              onClick={() => setDrawerTab('themes')}
              className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                drawerTab === 'themes'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Themes &amp; Palette Builder
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('layout')}
              className={`py-1.5 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                drawerTab === 'layout'
                  ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Wallpaper &amp; Layout
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto velo-scroll p-5 space-y-6">
          {drawerTab === 'themes' ? (
            <>
              {/* Custom Accent Color Palette Builder */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                      Accent Color Palette Builder
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Craft custom hues, generate harmonies, and check button contrast
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveAccentSwatch}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium whitespace-nowrap shrink-0"
                    title="Save current accent to your custom swatches"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save Swatch</span>
                  </button>
                </div>

                {/* Primary & Secondary Color Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">Primary Accent</span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                        {hsl.h}° · {hsl.s}% · {hsl.l}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={normalizedAccent}
                        onChange={(e) => applyAccentHex(e.target.value, true)}
                        aria-label="Primary accent color picker"
                        className="w-9 h-8 rounded-lg border border-slate-200 dark:border-zinc-700 cursor-pointer bg-transparent shrink-0"
                      />
                      <input
                        type="text"
                        value={hexDraft}
                        onChange={(e) => {
                          const val = e.target.value;
                          setHexDraft(val);
                          const valid = normalizeHexColor(val);
                          if (valid) applyAccentHex(valid);
                        }}
                        onBlur={() => setHexDraft(normalizedAccent)}
                        maxLength={7}
                        spellCheck={false}
                        aria-label="Primary accent hex code"
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono tabular-nums uppercase"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">Secondary Highlight</span>
                      <button
                        type="button"
                        onClick={() => applyAccentHex(palette.companion)}
                        className="text-[11px] font-medium hover:underline whitespace-nowrap shrink-0"
                        style={{ color: normalizedAccent }}
                      >
                        Use Companion
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={normalizeHexColor(settings.secondaryAccentColor) || palette.companion}
                        onChange={(e) =>
                          onUpdateSettings({
                            secondaryAccentColor: e.target.value.toUpperCase(),
                            activeCustomThemeId: null,
                          })
                        }
                        aria-label="Secondary highlight color picker"
                        className="w-9 h-8 rounded-lg border border-slate-200 dark:border-zinc-700 cursor-pointer bg-transparent shrink-0"
                      />
                      <input
                        type="text"
                        value={settings.secondaryAccentColor || palette.companion}
                        onChange={(e) => {
                          const valid = normalizeHexColor(e.target.value);
                          if (valid) {
                            onUpdateSettings({
                              secondaryAccentColor: valid,
                              activeCustomThemeId: null,
                            });
                          }
                        }}
                        maxLength={7}
                        spellCheck={false}
                        aria-label="Secondary highlight hex code"
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs font-mono tabular-nums uppercase"
                      />
                    </div>
                  </div>
                </div>

                {/* Live HSL Sliders */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-2.5">
                  <label className="block space-y-1 text-xs">
                    <span className="flex justify-between text-slate-500 dark:text-zinc-400">
                      <span>Hue</span>
                      <span className="font-mono tabular-nums">{hsl.h}°</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={359}
                      value={hsl.h}
                      onChange={(e) =>
                        applyAccentHex(hslToHex(Number(e.target.value), hsl.s, hsl.l), true)
                      }
                      className="w-full h-2 rounded-lg appearance-none cursor-pointer"
                      style={{
                        background:
                          'linear-gradient(to right, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)',
                      }}
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block space-y-1 text-xs">
                      <span className="flex justify-between text-slate-500 dark:text-zinc-400">
                        <span>Saturation</span>
                        <span className="font-mono tabular-nums">{hsl.s}%</span>
                      </span>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={hsl.s}
                        onChange={(e) =>
                          applyAccentHex(hslToHex(hsl.h, Number(e.target.value), hsl.l), true)
                        }
                        className="w-full"
                        style={{ accentColor: normalizedAccent }}
                      />
                    </label>
                    <label className="block space-y-1 text-xs">
                      <span className="flex justify-between text-slate-500 dark:text-zinc-400">
                        <span>Lightness</span>
                        <span className="font-mono tabular-nums">{hsl.l}%</span>
                      </span>
                      <input
                        type="range"
                        min={18}
                        max={78}
                        value={hsl.l}
                        onChange={(e) =>
                          applyAccentHex(hslToHex(hsl.h, hsl.s, Number(e.target.value)), true)
                        }
                        className="w-full"
                        style={{ accentColor: normalizedAccent }}
                      />
                    </label>
                  </div>
                </div>

                {/* Harmony Scale Generator */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-medium">Generated Palette</span>
                    <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-zinc-800">
                      {HARMONY_MODES.map((hm) => (
                        <button
                          key={hm.id}
                          type="button"
                          onClick={() => setHarmonyMode(hm.id)}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                            harmonyMode === hm.id
                              ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {hm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {palette.swatches.map((sw) => {
                      const isPrimary = sw.hex === normalizedAccent;
                      return (
                        <button
                          key={sw.role}
                          type="button"
                          onClick={() => applyAccentHex(sw.hex)}
                          className={`group rounded-lg border p-1.5 text-left transition-all ${
                            isPrimary
                              ? 'border-slate-900 dark:border-white'
                              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-400'
                          }`}
                          title={`Apply ${sw.role} (${sw.hex}) as primary accent`}
                        >
                          <div
                            className="w-full h-7 rounded-md mb-1 border border-black/10"
                            style={{ backgroundColor: sw.hex }}
                          />
                          <div className="text-[10px] font-medium truncate">{sw.role}</div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 tabular-nums truncate">
                            {sw.hex}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* WCAG Contrast Check */}
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800 text-[11px]">
                    <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                      <span>Button text contrast:</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {whiteContrast.toFixed(1)}:1
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          whiteContrast >= 4.5
                            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                            : 'text-amber-600 dark:text-amber-400 font-medium'
                        }
                      >
                        {whiteContrast >= 4.5
                          ? 'AA Pass (White)'
                          : darkInkContrast >= 4.5
                          ? 'Best with Dark Ink'
                          : 'Low Contrast'}
                      </span>
                    </div>
                    {whiteContrast < 4.5 && (
                      <button
                        type="button"
                        onClick={() =>
                          applyAccentHex(adjustAccentForContrast(normalizedAccent, '#FFFFFF', 4.5))
                        }
                        className="px-2 py-1 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                      >
                        Fix AA
                      </button>
                    )}
                  </div>
                </div>

                {/* Preset + Saved Accent Swatches */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    Quick &amp; Saved Swatches
                  </span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {ACCENT_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => applyAccentHex(hex, true)}
                        className={`w-7 h-7 rounded-lg border border-black/10 transition-transform ${
                          normalizedAccent === hex
                            ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-105'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Accent ${hex}`}
                        title={hex}
                      />
                    ))}
                    {(settings.customAccents || []).map((hex) => (
                      <div key={hex} className="relative group">
                        <button
                          type="button"
                          onClick={() => applyAccentHex(hex, true)}
                          className={`w-7 h-7 rounded-lg border border-black/15 transition-transform ${
                            normalizedAccent === hex
                              ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-105'
                              : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={`Saved accent ${hex}`}
                          title={`Saved swatch ${hex}`}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveAccentSwatch(hex)}
                          className="hidden group-hover:flex items-center justify-center absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-slate-900 text-white text-[10px]"
                          aria-label={`Remove saved swatch ${hex}`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Theme Preset Creator & Saved Presets */}
              <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                      Theme Preset Creator
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Save complete palettes, surfaces, fonts, and wallpapers as reusable themes
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setImportOpen((v) => !v);
                        setCreatorOpen(false);
                        setImportError('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium whitespace-nowrap shrink-0"
                    >
                      Import
                    </button>
                    <button
                      type="button"
                      onClick={openCreatorNew}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                      style={{ backgroundColor: normalizedAccent }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Preset</span>
                    </button>
                  </div>
                </div>

                {importOpen && (
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium">Import Theme JSON</span>
                      <button
                        type="button"
                        onClick={() => setImportOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={importJson}
                      onChange={(e) => setImportJson(e.target.value)}
                      placeholder='Paste exported theme JSON ({ "name": "...", "accentColor": "#2563EB", ... })'
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 p-2 text-xs font-mono"
                    />
                    {importError && <p className="text-xs text-red-600 dark:text-red-400">{importError}</p>}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleImportThemeJson}
                        className="px-3 py-1.5 rounded-lg text-white text-xs font-medium"
                        style={{ backgroundColor: normalizedAccent }}
                      >
                        Import &amp; Apply
                      </button>
                    </div>
                  </div>
                )}

                {creatorOpen && (
                  <form
                    onSubmit={handleSaveThemePreset}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 space-y-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5" />
                        <span>
                          {themeDraft.editingId ? 'Edit Theme Preset' : 'Create Theme Preset'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCreatorOpen(false)}
                        className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>

                    {/* Live Mini Browser Theme Preview */}
                    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-zinc-800">
                      <div
                        className={`px-3 py-2 flex items-center justify-between text-[11px] border-b ${
                          themeDraft.customTextColor === '#FFFFFF' ||
                          PAGE_STYLE_CONFIGS[themeDraft.pageStyle].isDark
                            ? 'bg-zinc-900 border-zinc-800 text-zinc-200'
                            : 'bg-slate-100 border-slate-200 text-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: themeDraft.accentColor }}
                          />
                          <span className="font-medium truncate max-w-[140px]">
                            {themeDraft.name.trim() || 'Untitled Theme'}
                          </span>
                        </div>
                        <span className="text-[10px] opacity-65">
                          {FONT_FAMILIES[themeDraft.fontFamily].label}
                        </span>
                      </div>

                      <div
                        className="relative p-3.5 min-h-[108px] flex flex-col justify-between gap-2.5 overflow-hidden"
                        style={{
                          fontFamily: FONT_FAMILIES[themeDraft.fontFamily].css,
                          backgroundColor:
                            themeDraft.pageStyle === 'colorful'
                              ? '#1e293b'
                              : PAGE_STYLE_CONFIGS[themeDraft.pageStyle].isDark
                              ? '#09090b'
                              : '#f8fafc',
                        }}
                      >
                        {previewWallpaper?.type === 'image' && previewWallpaper.src ? (
                          <img
                            src={previewWallpaper.src}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                            style={{
                              filter:
                                themeDraft.wallpaperBlur > 0
                                  ? `blur(${themeDraft.wallpaperBlur}px)`
                                  : undefined,
                            }}
                          />
                        ) : previewWallpaper?.type === 'gradient' && previewWallpaper.cssValue ? (
                          <div className={`absolute inset-0 ${previewWallpaper.cssValue}`} />
                        ) : null}
                        <div
                          className="absolute inset-0 bg-slate-950 pointer-events-none"
                          style={{
                            opacity:
                              previewWallpaper?.type === 'image'
                                ? themeDraft.wallpaperOverlayOpacity
                                : 0,
                          }}
                        />

                        <div
                          className="relative z-10 rounded-lg border border-black/10 p-2.5 flex items-center justify-between gap-2"
                          style={{
                            backgroundColor: themeDraft.customSurfaceColor,
                            color: themeDraft.customTextColor,
                          }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-7 h-7 flex items-center justify-center text-xs font-semibold shrink-0 ${
                                themeDraft.customIconStyle === 'square'
                                  ? 'rounded-md'
                                  : themeDraft.customIconStyle === 'monogram'
                                  ? 'rounded-full'
                                  : themeDraft.customIconStyle === 'outline'
                                  ? 'rounded-lg border-2 bg-transparent'
                                  : 'rounded-lg'
                              }`}
                              style={
                                themeDraft.customIconStyle === 'outline'
                                  ? {
                                      borderColor: themeDraft.accentColor,
                                      color: themeDraft.accentColor,
                                    }
                                  : {
                                      backgroundColor: themeDraft.accentColor,
                                      color: '#FFFFFF',
                                    }
                              }
                            >
                              V
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                {themeDraft.name.trim() || 'Theme Preview'}
                              </div>
                              <div className="text-[10px] opacity-70 truncate">
                                {themeDraft.tagline.trim() || 'Custom surface, ink, and accent'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className="w-2.5 h-2.5 rounded-sm"
                              style={{ backgroundColor: themeDraft.secondaryAccentColor }}
                              title="Secondary highlight"
                            />
                            <span
                              className="px-2 py-1 rounded-md text-[10px] font-medium text-white"
                              style={{ backgroundColor: themeDraft.accentColor }}
                            >
                              Action
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label className="space-y-1 text-xs">
                        <span className="text-slate-500 dark:text-zinc-400">Theme Name</span>
                        <input
                          type="text"
                          value={themeDraft.name}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({ ...prev, name: e.target.value }))
                          }
                          placeholder="e.g. Nordic Slate"
                          required
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="text-slate-500 dark:text-zinc-400">Base Style</span>
                        <select
                          value={themeDraft.pageStyle}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({
                              ...prev,
                              pageStyle: e.target.value as PageStyleId,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                        >
                          {(Object.keys(PAGE_STYLE_CONFIGS) as PageStyleId[]).map((pid) => (
                            <option key={pid} value={pid}>
                              {PAGE_STYLE_CONFIGS[pid].name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-500 dark:text-zinc-400">Description</span>
                      <input
                        type="text"
                        value={themeDraft.tagline}
                        onChange={(e) =>
                          setThemeDraft((prev) => ({ ...prev, tagline: e.target.value }))
                        }
                        placeholder="Short note about mood or palette..."
                        className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                      />
                    </label>

                    {/* Color Pickers Row */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs">
                        <span>Primary Accent</span>
                        <input
                          type="color"
                          value={themeDraft.accentColor}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({
                              ...prev,
                              accentColor: e.target.value.toUpperCase(),
                            }))
                          }
                          className="w-7 h-6 rounded cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs">
                        <span>Secondary</span>
                        <input
                          type="color"
                          value={themeDraft.secondaryAccentColor}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({
                              ...prev,
                              secondaryAccentColor: e.target.value.toUpperCase(),
                            }))
                          }
                          className="w-7 h-6 rounded cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs">
                        <span>Card Surface</span>
                        <input
                          type="color"
                          value={themeDraft.customSurfaceColor}
                          onChange={(e) => {
                            const surface = e.target.value.toUpperCase();
                            setThemeDraft((prev) => ({
                              ...prev,
                              customSurfaceColor: surface,
                              customTextColor: isColorDark(surface) ? '#FFFFFF' : '#0F172A',
                            }));
                          }}
                          className="w-7 h-6 rounded cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs">
                        <span>Text Ink</span>
                        <select
                          value={themeDraft.customTextColor}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({
                              ...prev,
                              customTextColor: e.target.value,
                            }))
                          }
                          className="rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-1.5 py-0.5 text-xs"
                        >
                          <option value="#0F172A">Dark Ink</option>
                          <option value="#FFFFFF">Light Ink</option>
                        </select>
                      </label>
                    </div>

                    {/* Wallpaper, Font, Icon Shape, Search Bar */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="space-y-1 text-xs">
                        <span className="text-slate-500 dark:text-zinc-400">Wallpaper</span>
                        <select
                          value={themeDraft.wallpaperId}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({ ...prev, wallpaperId: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 text-xs"
                        >
                          {WALLPAPER_OPTIONS.map((wp) => (
                            <option key={wp.id} value={wp.id}>
                              {wp.label}
                            </option>
                          ))}
                          {customWallpaperUrl && (
                            <option value="custom-upload">Uploaded Photo</option>
                          )}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="text-slate-500 dark:text-zinc-400">Font Family</span>
                        <select
                          value={themeDraft.fontFamily}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({
                              ...prev,
                              fontFamily: e.target.value as FontFamilyId,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 text-xs"
                        >
                          {(Object.keys(FONT_FAMILIES) as FontFamilyId[]).map((fid) => (
                            <option key={fid} value={fid}>
                              {FONT_FAMILIES[fid].label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="text-slate-500 dark:text-zinc-400">Icon Shape</span>
                        <select
                          value={themeDraft.customIconStyle}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({
                              ...prev,
                              customIconStyle: e.target.value as CustomIconStyleId,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 text-xs"
                        >
                          <option value="rounded">Rounded</option>
                          <option value="square">Sharp Square</option>
                          <option value="outline">Minimal Outline</option>
                          <option value="monogram">Circular Monogram</option>
                        </select>
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="text-slate-500 dark:text-zinc-400">Search Bar</span>
                        <select
                          value={themeDraft.searchBarStyle}
                          onChange={(e) =>
                            setThemeDraft((prev) => ({
                              ...prev,
                              searchBarStyle: e.target.value as SearchBarStyleId,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1.5 text-xs"
                        >
                          <option value="elevated">Elevated</option>
                          <option value="classic">Classic</option>
                          <option value="glass">Glass</option>
                          <option value="minimal">Minimal Underline</option>
                        </select>
                      </label>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setThemeDraft((prev) => ({
                            ...prev,
                            accentColor: normalizedAccent,
                            secondaryAccentColor:
                              normalizeHexColor(settings.secondaryAccentColor) || palette.companion,
                          }))
                        }
                        className="text-[11px] font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                      >
                        Pull active palette colors
                      </button>
                      <button
                        type="submit"
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                        style={{ backgroundColor: themeDraft.accentColor }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {themeDraft.editingId ? 'Save & Apply Changes' : 'Save & Apply Preset'}
                        </span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Saved Custom Theme Presets List */}
                {(settings.customThemes || []).length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 dark:border-zinc-800 text-center space-y-2">
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      No custom theme presets yet. Save your current colors and wallpaper as a preset.
                    </p>
                    <button
                      type="button"
                      onClick={openCreatorNew}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-white"
                      style={{ backgroundColor: normalizedAccent }}
                    >
                      Create First Theme Preset
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(settings.customThemes || []).map((preset) => {
                      const isActive = settings.activeCustomThemeId === preset.id;
                      return (
                        <div
                          key={preset.id}
                          className={`p-3 rounded-xl border transition-colors ${
                            isActive
                              ? 'border-slate-900 dark:border-white bg-slate-50/80 dark:bg-zinc-800/50'
                              : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onApplyCustomTheme(preset);
                                setHexDraft(preset.accentColor);
                              }}
                              className="text-left min-w-0 flex-1 space-y-1"
                            >
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold truncate">
                                  {preset.name}
                                </span>
                                {isActive && (
                                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 shrink-0">
                                    <Check className="w-3 h-3" />
                                    Active
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-1">
                                {preset.tagline}
                              </p>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
                                <span>{PAGE_STYLE_CONFIGS[preset.pageStyle].name}</span>
                                <span aria-hidden="true">·</span>
                                <span>{FONT_FAMILIES[preset.fontFamily].label}</span>
                              </div>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <div className="flex items-center -space-x-1 mr-1">
                                {[
                                  preset.customSurfaceColor,
                                  preset.accentColor,
                                  preset.secondaryAccentColor,
                                  preset.customTextColor,
                                ].map((hex, i) => (
                                  <span
                                    key={i}
                                    className="w-3.5 h-3.5 rounded-full border border-black/20"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => openCreatorEdit(preset)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                                title="Edit preset"
                                aria-label={`Edit ${preset.name}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyThemeJson(preset)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                                title="Copy preset JSON"
                                aria-label={`Copy ${preset.name} JSON`}
                              >
                                {copiedId === preset.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Download className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicateTheme(preset)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                                title="Duplicate preset"
                                aria-label={`Duplicate ${preset.name}`}
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTheme(preset.id)}
                                className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-500 hover:text-red-600"
                                title="Delete preset"
                                aria-label={`Delete ${preset.name}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Built-in 8 Page Styles */}
              <section className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <h3 className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Built-in Page Styles
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {(Object.keys(PAGE_STYLE_CONFIGS) as PageStyleId[]).map((pid) => {
                    const cfg = PAGE_STYLE_CONFIGS[pid];
                    const active = settings.pageStyle === pid && !settings.activeCustomThemeId;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => {
                          onApplyPageStyle(pid);
                          setHexDraft(cfg.defaultAccent);
                        }}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          active
                            ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-zinc-800/60'
                            : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-semibold">{cfg.name}</span>
                          <div className="flex items-center -space-x-1">
                            {cfg.swatchColors.map((hex, i) => (
                              <span
                                key={i}
                                className="w-3.5 h-3.5 rounded-full border border-black/15"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2">
                          {cfg.tagline}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {settings.pageStyle === 'custom' && (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60">
                    <label className="flex items-center justify-between text-xs">
                      <span>Card Surface</span>
                      <input
                        type="color"
                        value={settings.customSurfaceColor}
                        onChange={(e) => {
                          const surface = e.target.value.toUpperCase();
                          onUpdateSettings({
                            customSurfaceColor: surface,
                            customTextColor: isColorDark(surface) ? '#FFFFFF' : '#0F172A',
                            activeCustomThemeId: null,
                          });
                        }}
                        className="w-7 h-6 rounded cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center justify-between text-xs">
                      <span>Card Text</span>
                      <select
                        value={settings.customTextColor}
                        onChange={(e) =>
                          onUpdateSettings({
                            customTextColor: e.target.value,
                            activeCustomThemeId: null,
                          })
                        }
                        className="rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-1.5 py-0.5 text-xs"
                      >
                        <option value="#0F172A">Dark Ink</option>
                        <option value="#FFFFFF">Light Ink</option>
                      </select>
                    </label>
                    <label className="col-span-2 flex items-center justify-between text-xs">
                      <span>Icon Shape</span>
                      <select
                        value={settings.customIconStyle}
                        onChange={(e) =>
                          onUpdateSettings({
                            customIconStyle: e.target.value as CustomIconStyleId,
                            activeCustomThemeId: null,
                          })
                        }
                        className="rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-1 text-xs"
                      >
                        <option value="rounded">Rounded</option>
                        <option value="square">Sharp Square</option>
                        <option value="outline">Minimal Outline</option>
                        <option value="monogram">Circular Monogram</option>
                      </select>
                    </label>
                  </div>
                )}
              </section>
            </>
          ) : (
            <>
              {/* Wallpaper & Personal Upload */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                    Background Wallpaper
                  </h3>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
                    style={{ backgroundColor: normalizedAccent }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onUploadWallpaper(file);
                    }}
                  />
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {WALLPAPER_OPTIONS.map((wp) => {
                    const selected = settings.wallpaperId === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ wallpaperId: wp.id, activeCustomThemeId: null })
                        }
                        className={`group relative h-14 rounded-lg overflow-hidden border transition-all ${
                          selected
                            ? 'ring-2 ring-slate-900 dark:ring-white border-slate-900 dark:border-white'
                            : 'border-slate-200 dark:border-zinc-700'
                        }`}
                        title={wp.label}
                      >
                        {wp.type === 'image' && wp.src ? (
                          <img
                            src={wp.src}
                            alt={wp.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className={`w-full h-full ${wp.cssValue || ''}`} />
                        )}
                        <span className="sr-only">{wp.label}</span>
                      </button>
                    );
                  })}

                  {customWallpaperUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          wallpaperId: 'custom-upload',
                          activeCustomThemeId: null,
                        })
                      }
                      className={`relative h-14 rounded-lg overflow-hidden border ${
                        settings.wallpaperId === 'custom-upload'
                          ? 'ring-2 ring-slate-900 dark:ring-white border-slate-900 dark:border-white'
                          : 'border-slate-200 dark:border-zinc-700'
                      }`}
                      title="Your Uploaded Background"
                    >
                      <img
                        src={customWallpaperUrl}
                        alt="Uploaded wallpaper"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <label className="space-y-1 text-xs">
                    <span className="flex justify-between text-slate-500 dark:text-zinc-400">
                      <span>Dimming Scrim</span>
                      <span className="tabular-nums">
                        {Math.round(settings.wallpaperOverlayOpacity * 100)}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={0.75}
                      step={0.05}
                      value={settings.wallpaperOverlayOpacity}
                      onChange={(e) =>
                        onUpdateSettings({
                          wallpaperOverlayOpacity: Number(e.target.value),
                          activeCustomThemeId: null,
                        })
                      }
                      className="w-full"
                      style={{ accentColor: normalizedAccent }}
                    />
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="flex justify-between text-slate-500 dark:text-zinc-400">
                      <span>Backdrop Blur</span>
                      <span className="tabular-nums">{settings.wallpaperBlur}px</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={16}
                      step={2}
                      value={settings.wallpaperBlur}
                      onChange={(e) =>
                        onUpdateSettings({
                          wallpaperBlur: Number(e.target.value),
                          activeCustomThemeId: null,
                        })
                      }
                      className="w-full"
                      style={{ accentColor: normalizedAccent }}
                    />
                  </label>
                </div>
              </section>

              {/* Search Bar Customization */}
              <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <h3 className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Search Bar Customization
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-500 dark:text-zinc-400">Search Engine</span>
                    <select
                      value={settings.searchEngine}
                      onChange={(e) =>
                        onUpdateSettings({ searchEngine: e.target.value as SearchEngineId })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-2.5 py-2 text-xs"
                    >
                      {Object.entries(SEARCH_ENGINES).map(([id, eng]) => (
                        <option key={id} value={id}>
                          {eng.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1 text-xs">
                    <span className="text-slate-500 dark:text-zinc-400">Bar Style</span>
                    <select
                      value={settings.searchBarStyle}
                      onChange={(e) =>
                        onUpdateSettings({ searchBarStyle: e.target.value as SearchBarStyleId })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-2.5 py-2 text-xs"
                    >
                      <option value="elevated">Elevated</option>
                      <option value="classic">Classic</option>
                      <option value="glass">Glass</option>
                      <option value="minimal">Minimal Underline</option>
                    </select>
                  </label>
                </div>
                <input
                  type="text"
                  value={settings.searchPlaceholder}
                  onChange={(e) => onUpdateSettings({ searchPlaceholder: e.target.value })}
                  placeholder="Custom search prompt..."
                  className="w-full rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 px-3 py-2 text-xs"
                />
              </section>

              {/* Shortcuts Layout */}
              <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <h3 className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Shortcuts Layout
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ shortcutsLayout: 'grid' })}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                      settings.shortcutsLayout === 'grid'
                        ? 'text-white border-transparent'
                        : 'border-slate-200 dark:border-zinc-700'
                    }`}
                    style={
                      settings.shortcutsLayout === 'grid'
                        ? { backgroundColor: normalizedAccent }
                        : undefined
                    }
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Grid View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ shortcutsLayout: 'list' })}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                      settings.shortcutsLayout === 'list'
                        ? 'text-white border-transparent'
                        : 'border-slate-200 dark:border-zinc-700'
                    }`}
                    style={
                      settings.shortcutsLayout === 'list'
                        ? { backgroundColor: normalizedAccent }
                        : undefined
                    }
                  >
                    <List className="w-3.5 h-3.5" />
                    <span>List View</span>
                  </button>
                </div>

                {settings.shortcutsLayout === 'grid' && (
                  <label className="block space-y-1 text-xs">
                    <span className="flex justify-between text-slate-500 dark:text-zinc-400">
                      <span>Grid Columns</span>
                      <span className="tabular-nums">{settings.shortcutsColumns} columns</span>
                    </span>
                    <input
                      type="range"
                      min={3}
                      max={6}
                      step={1}
                      value={settings.shortcutsColumns}
                      onChange={(e) => onUpdateSettings({ shortcutsColumns: Number(e.target.value) })}
                      className="w-full"
                      style={{ accentColor: normalizedAccent }}
                    />
                  </label>
                )}
              </section>

              {/* Rearrange Homepage Elements */}
              <section className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <h3 className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Rearrange Homepage Elements
                </h3>
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 divide-y divide-slate-200 dark:divide-zinc-800">
                  {settings.homepageElementsOrder.map((el, index) => {
                    const isHidden = settings.hiddenHomepageElements.includes(el);
                    return (
                      <div key={el} className="flex items-center justify-between gap-2 px-3 py-2.5">
                        <span className={`text-xs font-medium ${isHidden ? 'opacity-45 line-through' : ''}`}>
                          {ELEMENT_LABELS[el]}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveElement(el, -1)}
                            disabled={index === 0}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-25"
                            aria-label={`Move ${ELEMENT_LABELS[el]} up`}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveElement(el, 1)}
                            disabled={index === settings.homepageElementsOrder.length - 1}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-25"
                            aria-label={`Move ${ELEMENT_LABELS[el]} down`}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleVisibility(el)}
                            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800"
                            aria-label={isHidden ? 'Show element' : 'Hide element'}
                          >
                            {isHidden ? (
                              <EyeOff className="w-3.5 h-3.5 opacity-50" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" style={{ color: normalizedAccent }} />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-between">
          <button
            type="button"
            onClick={onResetHomepage}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Homepage</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-white text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            style={{ backgroundColor: normalizedAccent }}
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
};
