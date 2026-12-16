import {
  AlertCircle,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  FilePlus2,
  Film,
  Globe,
  ImagePlus,
  Images,
  Loader2,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AiVideoResult, AiVideoScriptScene, AiVideoSearchSession } from '../types/browser';
import { readResizedPhotoDataUrl } from '../utils/imageUpload';
import { formatBytes } from '../utils/storage';
import { RenderedVideoArtifact, renderMultiImageVideo } from '../utils/videoGenerator';

type VideoMode = 'discover' | 'storyboard' | 'photo-motion' | 'multi-image-video';

interface AiVideoViewProps {
  isDark: boolean;
  accentColor: string;
  initialQuery: string;
  initialMode?: VideoMode;
  referencePhoto: string | null;
  referencePhotos: string[];
  onChangeReferencePhoto: (dataUrl: string | null) => void;
  onChangeReferencePhotos: (photos: string[]) => void;
  session: AiVideoSearchSession | null;
  loading: boolean;
  error: string | null;
  onRunVideoSearch: (
    query: string,
    mode: VideoMode,
    imageDataUrl?: string | null,
    imageDataUrls?: string[]
  ) => void;
  onOpenUrl: (url: string, newTab?: boolean) => void;
  onAskAiFollowUp: (prompt: string) => void;
  onSaveToNote: (title: string, content: string) => void;
}

const DISCOVER_SAMPLES = [
  'How black holes bend light and spacetime',
  'Ocean bioluminescence deep sea science',
  'Classic Japanese joinery woodworking',
  'Apollo 11 moon landing archival footage',
];

const STORYBOARD_SAMPLES = [
  '60-second product demo for a minimalist focus browser',
  '30-second documentary intro on deep ocean coral reefs',
  '45-second explainer on how solar sails propel spacecraft',
];

const PHOTO_MOTION_SAMPLES = [
  'Slow cinematic dolly-in with warm golden hour breeze and subtle lens flare',
  'Aerial orbit around the subject transitioning from dusk to glowing night',
  'Smooth parallax push with ambient atmospheric particles and gentle camera tilt',
];

const MULTI_IMAGE_SAMPLES = [
  'Dynamic travel highlights reel with smooth zoom and crossfade transitions',
  'Product showcase montage highlighting design details and textures',
  'Golden hour memory story with gentle cinematic pans and captions',
];

export const AiVideoView: React.FC<AiVideoViewProps> = ({
  isDark,
  accentColor,
  initialQuery,
  initialMode,
  referencePhoto,
  referencePhotos,
  onChangeReferencePhoto,
  onChangeReferencePhotos,
  session,
  loading,
  error,
  onRunVideoSearch,
  onOpenUrl,
  onAskAiFollowUp,
  onSaveToNote,
}) => {
  const [queryInput, setQueryInput] = useState(initialQuery || session?.query || '');
  const [mode, setMode] = useState<VideoMode>(session?.mode || initialMode || 'discover');
  const [selectedVideo, setSelectedVideo] = useState<AiVideoResult | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [savedNote, setSavedNote] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [renderedVideo, setRenderedVideo] = useState<RenderedVideoArtifact | null>(null);
  const [renderingVideo, setRenderingVideo] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [includeCaptions, setIncludeCaptions] = useState(true);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const multiPhotoInputRef = useRef<HTMLInputElement>(null);
  const promptInputRef = useRef<HTMLInputElement>(null);
  const renderAbortRef = useRef<AbortController | null>(null);
  const renderedForSessionRef = useRef<string | null>(null);
  const latestBlobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (initialQuery) {
      setQueryInput(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode]);

  useEffect(() => {
    if (session?.mode) {
      setMode(session.mode);
    }
  }, [session?.id, session?.mode]);

  useEffect(() => {
    if (session?.videos && session.videos.length > 0) {
      const firstPlayable = session.videos.find((v) => v.directVideoUrl || v.embedUrl) || null;
      setSelectedVideo(firstPlayable);
    } else {
      setSelectedVideo(null);
    }
  }, [session?.id]);

  useEffect(() => {
    return () => {
      renderAbortRef.current?.abort();
      if (latestBlobUrlRef.current) {
        URL.revokeObjectURL(latestBlobUrlRef.current);
        latestBlobUrlRef.current = null;
      }
    };
  }, []);

  const getPhotosForRender = useCallback(
    (targetSession: AiVideoSearchSession | null): string[] => {
      if (targetSession?.mode === 'photo-motion') {
        const single = targetSession.referencePhotoDataUrl || referencePhoto;
        return single ? [single] : [];
      }
      if (targetSession?.referencePhotos && targetSession.referencePhotos.length > 0) {
        return targetSession.referencePhotos;
      }
      return referencePhotos;
    },
    [referencePhoto, referencePhotos]
  );

  const startLocalVideoRender = useCallback(
    async (
      photosToRender: string[],
      scenesToRender: AiVideoScriptScene[],
      captionsEnabled: boolean,
      promptText?: string
    ) => {
      if (photosToRender.length === 0) return;
      renderAbortRef.current?.abort();
      const controller = new AbortController();
      renderAbortRef.current = controller;
      setRenderingVideo(true);
      setRenderProgress(0);
      setRenderError(null);

      try {
        const artifact = await renderMultiImageVideo({
          photos: photosToRender,
          scenes: scenesToRender,
          includeCaptions: captionsEnabled,
          promptText,
          onProgress: setRenderProgress,
          signal: controller.signal,
        });
        if (latestBlobUrlRef.current && latestBlobUrlRef.current !== artifact.blobUrl) {
          URL.revokeObjectURL(latestBlobUrlRef.current);
        }
        latestBlobUrlRef.current = artifact.blobUrl;
        setRenderedVideo(artifact);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        setRenderError(err instanceof Error ? err.message : 'Unable to encode photo animation video.');
      } finally {
        if (renderAbortRef.current === controller) {
          renderAbortRef.current = null;
        }
        setRenderingVideo(false);
      }
    },
    []
  );

  // Automatically render the playable HD WebM animation once AI finishes directing photo-motion or multi-image-video
  useEffect(() => {
    if (loading) return;
    if (!session || (session.mode !== 'multi-image-video' && session.mode !== 'photo-motion')) {
      return;
    }
    if (renderedForSessionRef.current === session.id) return;
    const photosToUse = getPhotosForRender(session);
    if (photosToUse.length === 0) return;
    renderedForSessionRef.current = session.id;
    void startLocalVideoRender(
      photosToUse,
      session.scenes,
      includeCaptions,
      session.query || queryInput
    );
  }, [
    loading,
    session,
    includeCaptions,
    queryInput,
    getPhotosForRender,
    startLocalVideoRender,
  ]);

  const handleAttachPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError(null);
    try {
      const dataUrl = await readResizedPhotoDataUrl(file);
      onChangeReferencePhoto(dataUrl);
      setTimeout(() => promptInputRef.current?.focus(), 20);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to read photo file.');
    }
  };

  const handleAttachMultiplePhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setLocalError(null);
    try {
      const remaining = Math.max(0, 8 - referencePhotos.length);
      if (remaining === 0) {
        setLocalError('You can include up to 8 photos per video.');
        return;
      }
      const batch = files.slice(0, remaining);
      const loaded = await Promise.all(batch.map((f) => readResizedPhotoDataUrl(f, 896)));
      onChangeReferencePhotos([...referencePhotos, ...loaded].slice(0, 8));
      setTimeout(() => promptInputRef.current?.focus(), 20);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to read one of the selected photos.');
    }
  };

  const handleMovePhoto = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= referencePhotos.length) return;
    const next = [...referencePhotos];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeReferencePhotos(next);
  };

  const handleRemoveMultiPhoto = (index: number) => {
    onChangeReferencePhotos(referencePhotos.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || renderingVideo) return;
    setLocalError(null);
    const trimmed = queryInput.trim();
    if (mode === 'multi-image-video') {
      if (referencePhotos.length === 0) {
        setLocalError('Please add at least 1 photo (2+ recommended) to generate an animated AI video.');
        return;
      }
      onRunVideoSearch(
        trimmed || `Cinematic animated story (${referencePhotos.length} photo${referencePhotos.length === 1 ? '' : 's'})`,
        'multi-image-video',
        null,
        referencePhotos
      );
      return;
    }
    if (mode === 'photo-motion') {
      if (!referencePhoto) {
        setLocalError('Please attach a reference photo for Video + Photo mode.');
        return;
      }
      onRunVideoSearch(trimmed || 'Animate this photo with smooth cinematic camera motion', 'photo-motion', referencePhoto);
      return;
    }
    if (!trimmed) return;
    onRunVideoSearch(trimmed, mode, null);
  };

  const handleModeSwitch = (nextMode: VideoMode) => {
    setMode(nextMode);
    setLocalError(null);
    const trimmed = queryInput.trim();
    if (
      (nextMode === 'discover' || nextMode === 'storyboard') &&
      trimmed &&
      !loading &&
      session?.query === trimmed &&
      session.mode !== nextMode
    ) {
      onRunVideoSearch(trimmed, nextMode, null);
    }
  };

  const formatStoryboardText = (s: AiVideoSearchSession): string => {
    const modeTitle =
      s.mode === 'multi-image-video'
        ? 'Multi-Image Video (Free)'
        : s.mode === 'photo-motion'
        ? 'Video + Photo'
        : 'No Photo Script';
    const header = `Video Concept (${modeTitle}): ${s.query}\n\nTreatment:\n${s.summary}\n`;
    const body = s.scenes
      .map(
        (sc) =>
          `\nScene ${sc.sceneNumber} (${sc.durationSeconds}s${
            typeof sc.imageIndex === 'number' ? `, Photo #${sc.imageIndex + 1}` : ''
          }) — ${sc.cameraAngle}${sc.motionPreset ? ` [${sc.motionPreset} / ${sc.transition || 'crossfade'}]` : ''}\n${
            sc.caption ? `Caption: ${sc.caption}\n` : ''
          }Visual: ${sc.visualPrompt}\nVoiceover: ${sc.voiceover}`
      )
      .join('\n');
    return `${header}${body}`.trim();
  };

  const surfaceBg = isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-900';
  const cardBg = isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200';
  const mutedText = isDark ? 'text-zinc-400' : 'text-slate-600';

  return (
    <div className={`w-full h-full overflow-y-auto velo-scroll ${surfaceBg}`}>
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        {/* Header & Search Composer */}
        <header className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: accentColor }}
              >
                <Video className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-semibold tracking-tight">
                  Video with AI
                </h1>
                <p className={`text-xs ${mutedText}`}>
                  Search web videos, script text-only storyboards, or turn 2+ photos into a free downloadable HD video with AI (0 credits)
                </p>
              </div>
            </div>

            <div
              className={`flex flex-wrap items-center p-0.5 rounded-xl border ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-100 border-slate-200'
              }`}
              role="tablist"
              aria-label="Video with AI mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'discover'}
                onClick={() => handleModeSwitch('discover')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'discover'
                    ? 'text-white'
                    : `${mutedText} hover:opacity-100`
                }`}
                style={mode === 'discover' ? { backgroundColor: accentColor } : undefined}
              >
                <Search className="w-3.5 h-3.5" />
                <span>Discover &amp; Watch</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'storyboard'}
                onClick={() => handleModeSwitch('storyboard')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'storyboard'
                    ? 'text-white'
                    : `${mutedText} hover:opacity-100`
                }`}
                style={mode === 'storyboard' ? { backgroundColor: accentColor } : undefined}
              >
                <Clapperboard className="w-3.5 h-3.5" />
                <span>AI Script (No Photo)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'photo-motion'}
                onClick={() => handleModeSwitch('photo-motion')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'photo-motion'
                    ? 'text-white'
                    : `${mutedText} hover:opacity-100`
                }`}
                style={mode === 'photo-motion' ? { backgroundColor: accentColor } : undefined}
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Video + Photo</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'multi-image-video'}
                onClick={() => handleModeSwitch('multi-image-video')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'multi-image-video'
                    ? 'text-white'
                    : `${mutedText} hover:opacity-100`
                }`}
                style={mode === 'multi-image-video' ? { backgroundColor: accentColor } : undefined}
              >
                <Images className="w-3.5 h-3.5" />
                <span>Multi-Image Video (Free)</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'multi-image-video' && (
              <div
                className={`rounded-xl border p-3.5 space-y-3 ${
                  isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <input
                  ref={multiPhotoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleAttachMultiplePhotos}
                  className="hidden"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Images className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                    <div>
                      <div className="text-xs font-semibold tabular-nums">
                        {referencePhotos.length > 0
                          ? `${referencePhotos.length} of 8 Photos Selected — Free HD Video (0 Credits)`
                          : 'Select 2 or More Photos to Generate a Free AI Video'}
                      </div>
                      <p className={`text-[11px] ${mutedText}`}>
                        Free-tier Gemini directs scene order, Ken Burns motion &amp; captions; your browser renders a real downloadable HD WebM video with zero credits
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => multiPhotoInputRef.current?.click()}
                      disabled={referencePhotos.length >= 8}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{referencePhotos.length > 0 ? 'Add More Photos' : 'Select Photos (2–8)'}</span>
                    </button>
                    {referencePhotos.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onChangeReferencePhotos([])}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-500 hover:bg-rose-500/10 whitespace-nowrap shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Clear All</span>
                      </button>
                    )}
                  </div>
                </div>

                {referencePhotos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                    {referencePhotos.map((src, idx) => (
                      <div
                        key={`${idx}-${src.slice(0, 28)}`}
                        className={`relative rounded-xl border overflow-hidden group ${
                          isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="aspect-video w-full bg-black/20">
                          <img
                            src={src}
                            alt={`Selected frame ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="px-2 py-1 flex items-center justify-between gap-1 text-[11px]">
                          <span className="font-mono font-semibold tabular-nums opacity-75">
                            #{idx + 1}
                          </span>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleMovePhoto(idx, -1)}
                              disabled={idx === 0}
                              className="p-0.5 rounded hover:bg-current/10 disabled:opacity-30"
                              title="Move earlier"
                              aria-label={`Move photo ${idx + 1} earlier`}
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMovePhoto(idx, 1)}
                              disabled={idx === referencePhotos.length - 1}
                              className="p-0.5 rounded hover:bg-current/10 disabled:opacity-30"
                              title="Move later"
                              aria-label={`Move photo ${idx + 1} later`}
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMultiPhoto(idx)}
                              className="p-0.5 rounded text-rose-500 hover:bg-rose-500/15"
                              title="Remove photo"
                              aria-label={`Remove photo ${idx + 1}`}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mode === 'photo-motion' && (
              <div
                className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3 ${
                  isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAttachPhoto}
                  className="hidden"
                />
                {referencePhoto ? (
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={referencePhoto}
                      alt="Reference frame"
                      className="w-14 h-14 rounded-lg object-cover border border-current/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">Image Uploaded — Ready to Animate</div>
                      <p className={`text-[11px] ${mutedText}`}>
                        Write your animation prompt below (camera motion, weather, lighting glow, sparkles)
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <ImagePlus className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                    <div>
                      <div className="text-xs font-semibold">Upload an Image to Animate</div>
                      <p className={`text-[11px] ${mutedText}`}>
                        Upload a photo, then write a prompt to generate a playable HD animated video (Free, 0 Credits)
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>{referencePhoto ? 'Change Photo' : 'Upload Photo'}</span>
                  </button>
                  {referencePhoto && (
                    <button
                      type="button"
                      onClick={() => onChangeReferencePhoto(null)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-500 hover:bg-rose-500/10 whitespace-nowrap shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {((mode === 'photo-motion' && referencePhoto) ||
              (mode === 'multi-image-video' && referencePhotos.length > 0)) && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`text-[11px] font-medium mr-1 ${mutedText}`}>
                  Animation prompt ideas:
                </span>
                {[
                  'Slow zoom in with warm golden glow',
                  'Cinematic orbit with glowing sparkles',
                  'Gentle pan right with falling snow',
                  'Dramatic tilt up in moody rain',
                  'Smooth float with vintage film grain',
                ].map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => {
                      setQueryInput(idea);
                      promptInputRef.current?.focus();
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-200 hover:bg-zinc-800'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {idea}
                  </button>
                ))}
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
                {mode === 'multi-image-video' ? (
                  <Images className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                ) : (
                  <Video className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                )}
                <input
                  ref={promptInputRef}
                  type="text"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder={
                    mode === 'discover'
                      ? 'Search videos and topics (e.g. James Webb deep field explained)...'
                      : mode === 'photo-motion'
                      ? referencePhoto
                        ? 'Image uploaded — write your animation prompt (e.g. slow orbit with warm glow & sparkles)...'
                        : 'Upload a photo above, then write your animation prompt...'
                      : mode === 'multi-image-video'
                      ? referencePhotos.length > 0
                        ? 'Write your animation prompt (e.g. zoom in, falling snow, warm golden glow)...'
                        : 'Upload photos above, then write your animation prompt...'
                      : 'Describe a video to script and storyboard (No Photo)...'
                  }
                  aria-label="Video with AI query"
                  className="flex-1 min-w-0 bg-transparent text-sm focus:outline-none placeholder:opacity-55"
                />
              </div>

              <button
                type="submit"
                disabled={
                  loading ||
                  renderingVideo ||
                  (mode === 'multi-image-video'
                    ? referencePhotos.length === 0
                    : mode === 'photo-motion'
                    ? !referencePhoto
                    : !queryInput.trim())
                }
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white disabled:opacity-45 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                style={{ backgroundColor: accentColor }}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Directing AI...</span>
                  </>
                ) : renderingVideo ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="tabular-nums">Rendering {renderProgress}%</span>
                  </>
                ) : mode === 'discover' ? (
                  <>
                    <Search className="w-4 h-4" />
                    <span>Search Videos</span>
                  </>
                ) : mode === 'photo-motion' ? (
                  <>
                    <Film className="w-4 h-4" />
                    <span>Animate Photo</span>
                  </>
                ) : mode === 'multi-image-video' ? (
                  <>
                    <Film className="w-4 h-4" />
                    <span>Generate Free Video</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Script</span>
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
            <div className="flex items-center gap-2 shrink-0">
              {((mode === 'multi-image-video' && referencePhotos.length >= 1) ||
                (mode === 'photo-motion' && referencePhoto)) && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    const photosForFallback =
                      mode === 'photo-motion' && referencePhoto
                        ? [referencePhoto]
                        : referencePhotos;
                    const trimmedPrompt = queryInput.trim();
                    const fallbackScenes: AiVideoScriptScene[] =
                      photosForFallback.length === 1
                        ? [0, 1, 2].map((idx) => ({
                            sceneNumber: idx + 1,
                            imageIndex: 0,
                            durationSeconds: 3,
                            transition: 'crossfade',
                            cameraAngle: 'Prompt Animation',
                            caption: trimmedPrompt
                              ? `${trimmedPrompt.slice(0, 42)} — ${idx + 1}`
                              : `Shot ${idx + 1}`,
                            visualPrompt: trimmedPrompt || 'Smooth animated camera movement',
                            voiceover: '',
                          }))
                        : photosForFallback.map((_, idx) => ({
                            sceneNumber: idx + 1,
                            imageIndex: idx,
                            durationSeconds: 3,
                            transition: 'crossfade',
                            cameraAngle: 'Smooth Ken Burns',
                            caption: trimmedPrompt
                              ? `${trimmedPrompt.slice(0, 42)} — ${idx + 1}`
                              : `Scene ${idx + 1}`,
                            visualPrompt:
                              trimmedPrompt || `Smooth animated transition on photo ${idx + 1}`,
                            voiceover: '',
                          }));
                    void startLocalVideoRender(
                      photosForFallback,
                      fallbackScenes,
                      includeCaptions,
                      trimmedPrompt
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white text-xs font-medium whitespace-nowrap shrink-0"
                  style={{ backgroundColor: accentColor }}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Animate Locally (Free)</span>
                </button>
              )}
              {error &&
                (queryInput.trim() ||
                  (mode === 'photo-motion' && referencePhoto) ||
                  (mode === 'multi-image-video' && referencePhotos.length >= 1)) && (
                  <button
                    type="button"
                    onClick={() =>
                      onRunVideoSearch(
                        queryInput.trim() ||
                          (mode === 'multi-image-video'
                            ? `Cinematic animated story (${referencePhotos.length} photo${referencePhotos.length === 1 ? '' : 's'})`
                            : 'Animate this photo with smooth cinematic camera motion'),
                        mode,
                        mode === 'photo-motion' ? referencePhoto : null,
                        mode === 'multi-image-video' ? referencePhotos : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                )}
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className={`rounded-2xl border p-8 flex flex-col items-center justify-center gap-3 text-center ${cardBg}`}>
            <Loader2 className="w-7 h-7 animate-spin" style={{ color: accentColor }} />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                {mode === 'discover'
                  ? 'Searching live video sources & preparing AI research brief...'
                  : mode === 'photo-motion'
                  ? 'Analyzing reference photo & planning shot-by-shot camera motion...'
                  : mode === 'multi-image-video'
                  ? 'Analyzing all uploaded photos & directing animated scenes...'
                  : 'Writing shot-by-shot AI video script & storyboard...'}
              </p>
              <p className={`text-xs ${mutedText}`}>
                {mode === 'multi-image-video'
                  ? 'Free-tier Gemini AI Director · 0 credits required'
                  : 'Running multimodal AI director & live media search'}
              </p>
            </div>
          </div>
        )}

        {/* Empty Starter State */}
        {!loading && !session && !error && !renderedVideo && !renderingVideo && (
          <section className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold">
                {mode === 'discover'
                  ? 'Try searching a video topic'
                  : mode === 'photo-motion'
                  ? 'Photo-to-Video Motion Ideas'
                  : mode === 'multi-image-video'
                  ? 'Multi-Image to Video Styles (Free, No Credits)'
                  : 'Try scripting a video (No Photo)'}
              </h2>
              <p className={`text-xs ${mutedText}`}>
                {mode === 'discover'
                  ? 'Find watchable videos across YouTube, Vimeo, and Internet Archive alongside an AI-grounded topic summary.'
                  : mode === 'photo-motion'
                  ? 'Attach a reference photo above, then click any motion style below or type your own direction.'
                  : mode === 'multi-image-video'
                  ? 'Select 2 to 8 photos above, then pick a creative style below or enter your own theme to render a real downloadable WebM video in-browser.'
                  : 'Generate a timed scene breakdown with camera framing, visual direction, and voiceover narration without any photo.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(mode === 'discover'
                ? DISCOVER_SAMPLES
                : mode === 'photo-motion'
                ? PHOTO_MOTION_SAMPLES
                : mode === 'multi-image-video'
                ? MULTI_IMAGE_SAMPLES
                : STORYBOARD_SAMPLES
              ).map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQueryInput(sample);
                    if (mode === 'multi-image-video') {
                      if (referencePhotos.length >= 1) {
                        onRunVideoSearch(sample, 'multi-image-video', null, referencePhotos);
                      } else {
                        multiPhotoInputRef.current?.click();
                      }
                    } else if (mode === 'photo-motion') {
                      if (referencePhoto) {
                        onRunVideoSearch(sample, 'photo-motion', referencePhoto);
                      } else {
                        photoInputRef.current?.click();
                      }
                    } else {
                      onRunVideoSearch(sample, mode, null);
                    }
                  }}
                  className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left text-xs sm:text-sm transition-colors ${
                    isDark
                      ? 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800/80'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate font-medium">{sample}</span>
                  <Play className="w-3.5 h-3.5 shrink-0 opacity-60" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Active Discover Session */}
        {!loading && session && session.mode === 'discover' && (
          <div className="space-y-6">
            {/* Inline Video Theater Player */}
            {selectedVideo && (selectedVideo.directVideoUrl || selectedVideo.embedUrl) && (
              <section className={`rounded-2xl border overflow-hidden ${cardBg}`}>
                <div className="aspect-video w-full bg-black relative">
                  {selectedVideo.directVideoUrl ? (
                    <video
                      key={selectedVideo.directVideoUrl}
                      src={selectedVideo.directVideoUrl}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <iframe
                      key={selectedVideo.embedUrl}
                      src={`${selectedVideo.embedUrl}?autoplay=1`}
                      title={selectedVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  )}
                </div>

                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs opacity-70 mb-0.5">
                      <span className="font-semibold">{selectedVideo.source}</span>
                      {selectedVideo.durationLabel && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums">{selectedVideo.durationLabel}</span>
                        </>
                      )}
                    </div>
                    <h2 className="text-sm sm:text-base font-semibold truncate">
                      {selectedVideo.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onAskAiFollowUp(
                          `Summarize key ideas and context for this video topic: "${selectedVideo.title}" (${selectedVideo.url})`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                    >
                      <Bot className="w-3.5 h-3.5 text-blue-500" />
                      <span>Ask AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenUrl(selectedVideo.url, true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Tab</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedVideo(null)}
                      className="p-1.5 rounded-lg opacity-65 hover:opacity-100 hover:bg-current/5"
                      title="Close theater player"
                      aria-label="Close theater player"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* AI Video Research Brief */}
            <section className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                  <h2 className="text-sm font-semibold">
                    AI Video Guide for &ldquo;{session.query}&rdquo;
                  </h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {session.summary && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveToNote(`Video Guide: ${session.query}`, session.summary);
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
                        `Help me explore videos and key concepts about: ${session.query}`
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
              ) : session.summary ? (
                <div className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap opacity-90">
                  {session.summary}
                </div>
              ) : null}

              {session.citations.length > 0 && (
                <div className="pt-2 border-t border-current/10 flex flex-wrap items-center gap-2">
                  <span className={`text-[11px] font-medium ${mutedText}`}>Sources:</span>
                  {session.citations.map((cite) => (
                    <button
                      key={cite.url}
                      type="button"
                      onClick={() => onOpenUrl(cite.url, true)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors max-w-[220px] ${
                        isDark
                          ? 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <Globe className="w-3 h-3 shrink-0 opacity-60" />
                      <span className="truncate">{cite.title || cite.url}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Video Results Grid */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">
                  Found Videos{' '}
                  <span className={`font-normal tabular-nums ${mutedText}`}>
                    ({session.videos.length})
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('storyboard')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline whitespace-nowrap shrink-0"
                  style={{ color: accentColor }}
                >
                  <Clapperboard className="w-3.5 h-3.5" />
                  <span>Create AI Script for this topic</span>
                </button>
              </div>

              {session.videos.length === 0 ? (
                <div className={`rounded-2xl border p-8 text-center space-y-2 ${cardBg}`}>
                  <Film className="w-6 h-6 mx-auto opacity-50" />
                  <p className="text-sm font-medium">No video links returned for this query.</p>
                  <p className={`text-xs ${mutedText}`}>
                    Try broadening your keywords or switch to AI Script &amp; Storyboard.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {session.videos.map((vid) => {
                    const isPlayingHere = selectedVideo?.id === vid.id;
                    const canPlayInline = Boolean(vid.directVideoUrl || vid.embedUrl);
                    return (
                      <article
                        key={vid.id}
                        className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors ${
                          isPlayingHere ? 'ring-2 ring-blue-500' : ''
                        } ${cardBg}`}
                      >
                        <div>
                          <div
                            className={`aspect-video w-full relative overflow-hidden flex items-center justify-center ${
                              isDark ? 'bg-zinc-950' : 'bg-slate-900'
                            }`}
                          >
                            {vid.thumbnailUrl ? (
                              <img
                                src={vid.thumbnailUrl}
                                alt={vid.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Film className="w-8 h-8 text-white/35" />
                            )}

                            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-medium">
                              {vid.source}
                            </div>

                            {vid.durationLabel && (
                              <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-white text-[11px] font-mono tabular-nums">
                                {vid.durationLabel}
                              </div>
                            )}
                          </div>

                          <div className="p-3.5 space-y-1.5">
                            <h3 className="text-sm font-semibold leading-snug line-clamp-2">
                              {vid.title}
                            </h3>
                            <p className={`text-xs line-clamp-2 leading-relaxed ${mutedText}`}>
                              {vid.snippet}
                            </p>
                          </div>
                        </div>

                        <div className="px-3.5 pb-3.5 pt-1 flex items-center gap-2">
                          {canPlayInline && (
                            <button
                              type="button"
                              onClick={() => setSelectedVideo(vid)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0"
                              style={{ backgroundColor: accentColor }}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>{isPlayingHere ? 'Playing' : 'Watch Here'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenUrl(vid.url, true)}
                            className={`${
                              canPlayInline ? '' : 'flex-1'
                            } inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open Tab</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Active Animated Video Player & AI Director Breakdown (Photo-Motion & Multi-Image Video) */}
        {!loading &&
          (renderingVideo ||
            renderedVideo ||
            renderError ||
            (session &&
              (session.mode === 'multi-image-video' || session.mode === 'photo-motion'))) && (
          <div className="space-y-5">
            {/* Playable Generated Video Card */}
            <section className={`rounded-2xl border overflow-hidden ${cardBg}`}>
              {renderingVideo ? (
                <div className="aspect-video w-full bg-zinc-950 text-white flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Loader2 className="w-8 h-8 animate-spin" style={{ color: accentColor }} />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold tabular-nums">
                      Animating 720p HD Video in Browser ({renderProgress}%)...
                    </p>
                    <p className="text-xs text-zinc-400">
                      Applying prompt-driven camera choreography, atmospheric effects &amp; captions (Free, 0 Credits)
                    </p>
                  </div>
                  <div className="w-full max-w-xs h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full transition-all duration-150"
                      style={{ width: `${renderProgress}%`, backgroundColor: accentColor }}
                    />
                  </div>
                </div>
              ) : renderError ? (
                <div className="p-6 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm text-rose-500">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{renderError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const photosToUse = getPhotosForRender(session);
                      void startLocalVideoRender(
                        photosToUse,
                        session?.scenes || [],
                        includeCaptions,
                        session?.query || queryInput
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white"
                    style={{ backgroundColor: accentColor }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry Render</span>
                  </button>
                </div>
              ) : renderedVideo ? (
                <>
                  <div className="aspect-video w-full bg-black">
                    <video
                      key={renderedVideo.blobUrl}
                      src={renderedVideo.blobUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">
                          {session?.query || 'Generated Animated Photo Video'}
                        </div>
                        <div className={`text-xs font-mono tabular-nums ${mutedText}`}>
                          {renderedVideo.durationSeconds}s · {formatBytes(renderedVideo.sizeBytes)} · Free (0 Credits)
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const nextCap = !includeCaptions;
                            setIncludeCaptions(nextCap);
                            const photosToUse = getPhotosForRender(session);
                            void startLocalVideoRender(
                              photosToUse,
                              session?.scenes || [],
                              nextCap,
                              session?.query || queryInput
                            );
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            includeCaptions
                              ? 'border-blue-500/40 bg-blue-500/10 text-blue-500'
                              : 'border-current/15 hover:bg-current/5'
                          }`}
                        >
                          <span>Captions: {includeCaptions ? 'On' : 'Off'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const photosToUse = getPhotosForRender(session);
                            void startLocalVideoRender(
                              photosToUse,
                              session?.scenes || [],
                              includeCaptions,
                              session?.query || queryInput
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Re-Render</span>
                        </button>

                        <a
                          href={renderedVideo.blobUrl}
                          download={`velo-ai-video-${Date.now()}.webm`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0"
                          style={{ backgroundColor: accentColor }}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Video</span>
                        </a>
                      </div>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const targetMode = session?.mode || mode;
                        const photosToUse = getPhotosForRender(session);
                        const nextPrompt =
                          queryInput.trim() ||
                          session?.query ||
                          'Smooth cinematic zoom with glowing particles';
                        if (targetMode === 'photo-motion') {
                          onRunVideoSearch(nextPrompt, 'photo-motion', photosToUse[0] || referencePhoto);
                        } else {
                          onRunVideoSearch(nextPrompt, 'multi-image-video', null, photosToUse);
                        }
                      }}
                      className={`flex flex-col sm:flex-row gap-2 pt-3 border-t ${
                        isDark ? 'border-zinc-800' : 'border-slate-200'
                      }`}
                    >
                      <input
                        type="text"
                        value={queryInput}
                        onChange={(e) => setQueryInput(e.target.value)}
                        placeholder="Edit animation prompt (e.g. orbit with falling snow, warm glow, sparkles)..."
                        aria-label="Refine animation prompt"
                        className={`flex-1 min-w-0 px-3 py-1.5 rounded-lg border text-xs focus:outline-none ${
                          isDark
                            ? 'bg-zinc-950 border-zinc-800 text-zinc-100 focus:border-blue-500'
                            : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-blue-500'
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={loading || renderingVideo}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0 disabled:opacity-45"
                        style={{ backgroundColor: accentColor }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Update Animation</span>
                      </button>
                    </form>
                  </div>
                </>
              ) : null}
            </section>

            {/* AI Director Summary & Scene Cards */}
            {session &&
              (session.mode === 'multi-image-video' || session.mode === 'photo-motion') && (
              <>
                <section className={`rounded-2xl border p-5 space-y-3 ${cardBg}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {session.mode === 'photo-motion' ? (
                        <ImagePlus className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                      ) : (
                        <Images className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                      )}
                      <h2 className="text-sm font-semibold">
                        {session.mode === 'photo-motion'
                          ? 'AI Photo Animation Direction: '
                          : 'AI Multi-Image Direction: '}
                        &ldquo;{session.query}&rdquo;
                      </h2>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(formatStoryboardText(session));
                          setCopiedScript(true);
                          setTimeout(() => setCopiedScript(false), 1600);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                      >
                        {copiedScript ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedScript ? 'Copied Plan' : 'Copy Plan'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveToNote(
                            `Animated Photo Video: ${session.query}`,
                            formatStoryboardText(session)
                          );
                          setSavedNote(true);
                          setTimeout(() => setSavedNote(false), 1600);
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0"
                        style={{ backgroundColor: accentColor }}
                      >
                        {savedNote ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <FilePlus2 className="w-3.5 h-3.5" />
                        )}
                        <span>{savedNote ? 'Saved' : 'Save to Notes'}</span>
                      </button>
                    </div>
                  </div>
                  {session.summary && (
                    <p className="text-xs sm:text-sm leading-relaxed opacity-90">{session.summary}</p>
                  )}
                </section>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {session.scenes.map((scene) => {
                    const scenePhotos = getPhotosForRender(session);
                    const matchedPhoto =
                      scenePhotos[
                        typeof scene.imageIndex === 'number'
                          ? Math.max(0, Math.min(scenePhotos.length - 1, scene.imageIndex))
                          : 0
                      ];
                    return (
                      <article
                        key={scene.sceneNumber}
                        className={`rounded-2xl border p-4 space-y-3 ${cardBg}`}
                      >
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-current/10">
                          <div className="flex items-center gap-2">
                            <span
                              className="px-2 py-0.5 rounded-md text-xs font-semibold text-white tabular-nums"
                              style={{ backgroundColor: accentColor }}
                            >
                              Scene {scene.sceneNumber}
                            </span>
                            {typeof scene.imageIndex === 'number' && scenePhotos.length > 1 && (
                              <span className={`text-xs font-mono tabular-nums ${mutedText}`}>
                                Photo #{scene.imageIndex + 1}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs">
                            <span className={`font-medium ${mutedText}`}>
                              {scene.motionPreset || scene.cameraAngle}
                              {scene.visualEffect && scene.visualEffect !== 'none'
                                ? ` · ${scene.visualEffect}`
                                : ''}
                              {scene.transition ? ` · ${scene.transition}` : ''}
                            </span>
                            <span className="font-mono tabular-nums font-semibold">
                              {scene.durationSeconds}s
                            </span>
                          </div>
                        </div>

                        <div className="flex gap-3 items-start">
                          {matchedPhoto && (
                            <img
                              src={matchedPhoto}
                              alt={`Scene ${scene.sceneNumber} source`}
                              className="w-20 h-14 rounded-lg object-cover border border-current/15 shrink-0"
                            />
                          )}
                          <div className="space-y-1.5 min-w-0 flex-1">
                            {scene.caption && (
                              <div className="text-xs font-semibold">
                                Caption: &ldquo;{scene.caption}&rdquo;
                              </div>
                            )}
                            <p className="text-xs leading-relaxed opacity-90">{scene.visualPrompt}</p>
                            {scene.voiceover && (
                              <p className={`text-xs italic leading-relaxed ${mutedText}`}>
                                &ldquo;{scene.voiceover}&rdquo;
                              </p>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* Active Storyboard (No Photo) Session */}
        {!loading &&
          session &&
          session.mode === 'storyboard' && (
          <div className="space-y-5">
            <section className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clapperboard className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                  <h2 className="text-sm font-semibold">
                    Director&apos;s Treatment (No Photo): &ldquo;{session.query}&rdquo;
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(formatStoryboardText(session));
                      setCopiedScript(true);
                      setTimeout(() => setCopiedScript(false), 1600);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-current/15 text-xs font-medium hover:bg-current/5 whitespace-nowrap shrink-0"
                  >
                    {copiedScript ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedScript ? 'Copied Script' : 'Copy Script'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveToNote(`Video Script: ${session.query}`, formatStoryboardText(session));
                      setSavedNote(true);
                      setTimeout(() => setSavedNote(false), 1600);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-white whitespace-nowrap shrink-0"
                    style={{ backgroundColor: accentColor }}
                  >
                    {savedNote ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <FilePlus2 className="w-3.5 h-3.5" />
                    )}
                    <span>{savedNote ? 'Saved' : 'Save to Notes'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {session.referencePhotoDataUrl && (
                  <img
                    src={session.referencePhotoDataUrl}
                    alt="Reference source frame"
                    className="w-full sm:w-44 max-h-44 rounded-xl object-cover border border-current/15 shrink-0"
                  />
                )}
                {session.summary && (
                  <p className="text-xs sm:text-sm leading-relaxed opacity-90 flex-1">
                    {session.summary}
                  </p>
                )}
              </div>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {session.scenes.map((scene) => (
                <article
                  key={scene.sceneNumber}
                  className={`rounded-2xl border p-4 space-y-3 ${cardBg}`}
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-current/10">
                    <span
                      className="px-2 py-0.5 rounded-md text-xs font-semibold text-white tabular-nums"
                      style={{ backgroundColor: accentColor }}
                    >
                      Scene {scene.sceneNumber}
                    </span>
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`font-medium ${mutedText}`}>{scene.cameraAngle}</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {scene.durationSeconds}s
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className={`text-[11px] font-semibold uppercase tracking-wide ${mutedText}`}>
                      Visual Direction
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed">{scene.visualPrompt}</p>
                  </div>

                  <div className="space-y-1">
                    <div className={`text-[11px] font-semibold uppercase tracking-wide ${mutedText}`}>
                      Voiceover
                    </div>
                    <p className={`text-xs sm:text-sm italic leading-relaxed ${mutedText}`}>
                      &ldquo;{scene.voiceover}&rdquo;
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
