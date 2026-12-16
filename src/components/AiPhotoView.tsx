import {
  AlertCircle,
  Bot,
  Camera,
  Check,
  ExternalLink,
  FilePlus2,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { AiPhotoSearchSession } from '../types/browser';
import { readResizedPhotoDataUrl } from '../utils/imageUpload';

interface AiPhotoViewProps {
  isDark: boolean;
  accentColor: string;
  initialQuery: string;
  referencePhoto: string | null;
  onChangeReferencePhoto: (dataUrl: string | null) => void;
  session: AiPhotoSearchSession | null;
  loading: boolean;
  error: string | null;
  onRunPhotoSearch: (query: string, imageDataUrl?: string | null) => void;
  onUseInVideoPhoto: (query: string, imageDataUrl?: string | null) => void;
  onOpenUrl: (url: string, newTab?: boolean) => void;
  onAskAiFollowUp: (prompt: string) => void;
  onSaveToNote: (title: string, content: string) => void;
}

const PHOTO_SAMPLES = [
  'Brutalist concrete architecture dramatic shadows',
  'Alpine glacial lake at golden hour sunrise',
  'Vintage film camera flat lay minimal lighting',
  'Macro dew drops on fern leaves botanical study',
];

export const AiPhotoView: React.FC<AiPhotoViewProps> = ({
  isDark,
  accentColor,
  initialQuery,
  referencePhoto,
  onChangeReferencePhoto,
  session,
  loading,
  error,
  onRunPhotoSearch,
  onUseInVideoPhoto,
  onOpenUrl,
  onAskAiFollowUp,
  onSaveToNote,
}) => {
  const [queryInput, setQueryInput] = useState(initialQuery || session?.query || '');
  const [localError, setLocalError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialQuery) {
      setQueryInput(initialQuery);
    }
  }, [initialQuery]);

  const handleAttachPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError(null);
    try {
      const dataUrl = await readResizedPhotoDataUrl(file);
      onChangeReferencePhoto(dataUrl);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to read photo file.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLocalError(null);
    const trimmed = queryInput.trim();
    if (!trimmed && !referencePhoto) {
      setLocalError('Enter a photo search query or attach a photo to analyze.');
      return;
    }
    onRunPhotoSearch(trimmed, referencePhoto);
  };

  const surfaceBg = isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-900';
  const cardBg = isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200';
  const mutedText = isDark ? 'text-zinc-400' : 'text-slate-600';

  return (
    <div className={`w-full h-full overflow-y-auto velo-scroll ${surfaceBg}`}>
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Header & Composer */}
        <header className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: accentColor }}
              >
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight">Photo AI</h1>
                <p className={`text-xs ${mutedText}`}>
                  Analyze uploaded photos with multimodal AI and search open-license photography
                </p>
              </div>
            </div>

            {referencePhoto && (
              <button
                type="button"
                onClick={() => onUseInVideoPhoto(queryInput.trim(), referencePhoto)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
              >
                <Video className="w-3.5 h-3.5" style={{ color: accentColor }} />
                <span>Send Photo to Video + Photo</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handleAttachPhoto}
              className="hidden"
            />

            {referencePhoto && (
              <div
                className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                  isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={referencePhoto}
                    alt="Attached for analysis"
                    className="w-14 h-14 rounded-lg object-cover border border-current/15 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">Photo Ready for Visual Analysis</div>
                    <p className={`text-[11px] ${mutedText}`}>
                      Add an optional focus question below or run analysis directly
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Change Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeReferencePhoto(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-500 hover:bg-rose-500/10 whitespace-nowrap shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div
                className={`flex-1 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border ${
                  isDark
                    ? 'bg-zinc-950 border-zinc-800 focus-within:border-blue-500'
                    : 'bg-slate-50 border-slate-200 focus-within:border-blue-500'
                }`}
              >
                <Camera className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                <input
                  type="text"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="Search photography topics or describe what to analyze in your photo..."
                  aria-label="Photo AI query"
                  className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none placeholder:opacity-55"
                />
                {!referencePhoto && (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Attach Photo</span>
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || (!queryInput.trim() && !referencePhoto)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-45 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                style={{ backgroundColor: accentColor }}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{referencePhoto ? 'Analyze & Search' : 'Search Photos'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </header>

        {/* Error State */}
        {(localError || error) && !loading && (
          <div
            className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              isDark
                ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-start gap-2.5 text-sm">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{localError || error}</span>
            </div>
            {error && (queryInput.trim() || referencePhoto) && (
              <button
                type="button"
                onClick={() => onRunPhotoSearch(queryInput.trim(), referencePhoto)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div
            className={`rounded-2xl border p-8 flex flex-col items-center justify-center gap-3 text-center ${cardBg}`}
          >
            <Loader2 className="w-7 h-7 animate-spin" style={{ color: accentColor }} />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                {referencePhoto
                  ? 'Analyzing photo lighting, composition & finding related imagery...'
                  : 'Searching Openverse & Wikimedia photography with AI composition notes...'}
              </p>
              <p className={`text-xs ${mutedText}`}>
                Running multimodal visual analysis &amp; live image search
              </p>
            </div>
          </div>
        )}

        {/* Empty Starter State */}
        {!loading && !session && !error && (
          <section className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold">Explore Photography or Analyze an Image</h2>
              <p className={`text-xs ${mutedText}`}>
                Pick a sample visual search below or attach a photo above for AI lighting, framing,
                and prompt suggestions.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PHOTO_SAMPLES.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQueryInput(sample);
                    onRunPhotoSearch(sample, referencePhoto);
                  }}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left text-xs sm:text-sm transition-colors ${
                    isDark
                      ? 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800/80'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate font-medium">{sample}</span>
                  <Search className="w-3.5 h-3.5 shrink-0 opacity-60" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Active Photo AI Session */}
        {!loading && session && (
          <div className="space-y-6">
            <section className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                  <h2 className="text-sm font-semibold">
                    AI Photo Brief for &ldquo;{session.query}&rdquo;
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {session.uploadedPhotoDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onUseInVideoPhoto(session.query, session.uploadedPhotoDataUrl)
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                    >
                      <Video className="w-3.5 h-3.5" style={{ color: accentColor }} />
                      <span>Use for Video + Photo</span>
                    </button>
                  )}
                  {session.aiBrief && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveToNote(`Photo Brief: ${session.query}`, session.aiBrief);
                        setSavedNote(true);
                        setTimeout(() => setSavedNote(false), 1800);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                    >
                      {savedNote ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <FilePlus2 className="w-3.5 h-3.5" />
                      )}
                      <span>{savedNote ? 'Saved' : 'Save Note'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onAskAiFollowUp(
                        `Explore photography techniques, lighting, and visual references for: ${session.query}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Discuss in AI Chat</span>
                  </button>
                </div>
              </div>

              {session.aiError ? (
                <div
                  className={`rounded-xl border p-3 text-xs flex items-start gap-2 ${
                    isDark
                      ? 'bg-amber-950/35 border-amber-500/35 text-amber-200'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>{session.aiError}</span>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  {session.uploadedPhotoDataUrl && (
                    <img
                      src={session.uploadedPhotoDataUrl}
                      alt="Analyzed reference"
                      className="w-full sm:w-48 max-h-48 rounded-xl object-contain border border-current/15 bg-black/5 shrink-0"
                    />
                  )}
                  {session.aiBrief && (
                    <p className="text-xs sm:text-sm leading-relaxed opacity-90 flex-1 whitespace-pre-wrap">
                      {session.aiBrief}
                    </p>
                  )}
                </div>
              )}

              {session.promptSuggestions.length > 0 && (
                <div className="pt-2 border-t border-current/10 space-y-2">
                  <div className={`text-[11px] font-medium ${mutedText}`}>
                    Refined Photo Prompts &amp; Angles:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {session.promptSuggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => {
                          setQueryInput(suggestion);
                          onRunPhotoSearch(suggestion, referencePhoto);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium text-left transition-colors ${
                          isDark
                            ? 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800'
                            : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Search className="w-3 h-3 shrink-0 opacity-60" />
                        <span>{suggestion}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Open Photo Results Grid */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">
                  Found Photos{' '}
                  <span className={`font-normal tabular-nums ${mutedText}`}>
                    ({session.photos.length})
                  </span>
                </h2>
              </div>

              {session.photos.length === 0 ? (
                <div className={`rounded-2xl border p-8 text-center space-y-2 ${cardBg}`}>
                  <ImageIcon className="w-6 h-6 mx-auto opacity-50" />
                  <p className="text-sm font-medium">No open-license photos returned for this query.</p>
                  <p className={`text-xs ${mutedText}`}>
                    Try one of the AI prompt refinements above or broaden your search keywords.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {session.photos.map((photo) => (
                    <article
                      key={photo.id}
                      className={`rounded-2xl border overflow-hidden flex flex-col justify-between ${cardBg}`}
                    >
                      <div>
                        <div
                          className={`aspect-4/3 w-full relative overflow-hidden flex items-center justify-center ${
                            isDark ? 'bg-zinc-950' : 'bg-slate-100'
                          }`}
                        >
                          <img
                            src={photo.thumbnailUrl || photo.imageUrl}
                            alt={photo.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-medium max-w-[70%] truncate">
                            {photo.source}
                          </div>
                          {photo.license && (
                            <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[10px] font-mono">
                              {photo.license}
                            </div>
                          )}
                          {photo.width && photo.height && (
                            <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono tabular-nums">
                              {photo.width}&times;{photo.height}
                            </div>
                          )}
                        </div>

                        <div className="p-3.5 space-y-1">
                          <h3 className="text-sm font-semibold leading-snug line-clamp-2">
                            {photo.title}
                          </h3>
                          <div className={`text-xs truncate ${mutedText}`}>{photo.domain}</div>
                        </div>
                      </div>

                      <div className="px-3.5 pb-3.5 pt-1 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenUrl(photo.url, true)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0"
                          style={{ backgroundColor: accentColor }}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open Source</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAskAiFollowUp(
                              `Describe photography ideas and context around "${photo.title}" (${photo.url})`
                            )
                          }
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                        >
                          <Bot className="w-3.5 h-3.5 text-blue-500" />
                          <span>Ask AI</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
