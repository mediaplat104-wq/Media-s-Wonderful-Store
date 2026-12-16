import { AiVideoScriptScene } from '../types/browser';

export interface RenderedVideoArtifact {
  blobUrl: string;
  mimeType: string;
  durationSeconds: number;
  sizeBytes: number;
}

interface RenderMultiImageVideoOptions {
  photos: string[];
  scenes: AiVideoScriptScene[];
  promptText?: string;
  includeCaptions?: boolean;
  width?: number;
  height?: number;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

type MotionPreset = NonNullable<AiVideoScriptScene['motionPreset']>;
type VisualEffect = NonNullable<AiVideoScriptScene['visualEffect']>;

export function inferMotionFromPrompt(prompt: string, index = 0): MotionPreset {
  const q = prompt.toLowerCase();
  if (/orbit|circle|spin|around|rotate/.test(q)) return 'orbit';
  if (/tilt\s*up|look\s*up|rise|ascend/.test(q)) return 'tilt-up';
  if (/tilt\s*down|look\s*down|descend/.test(q)) return 'tilt-down';
  if (/zoom\s*out|pull\s*back|reveal|wide/.test(q)) return 'zoom-out';
  if (/pan\s*left|glide\s*left|slide\s*left/.test(q)) return 'pan-left';
  if (/pan\s*right|glide\s*right|slide\s*right/.test(q)) return 'pan-right';
  if (/pulse|beat|breath|throb|energy|action/.test(q)) return 'pulse';
  if (/float|drift|calm|dream|breeze|gentle/.test(q)) return 'float';
  if (/zoom\s*in|dolly|push|close/.test(q)) return 'zoom-in';
  const cycle: MotionPreset[] = ['zoom-in', 'pan-right', 'tilt-up', 'float', 'zoom-out', 'pan-left'];
  return cycle[index % cycle.length];
}

export function inferEffectFromPrompt(prompt: string): VisualEffect {
  const q = prompt.toLowerCase();
  if (/rain|storm|drizzle|wet|cyberpunk/.test(q)) return 'rain';
  if (/snow|winter|frost|blizzard|ice/.test(q)) return 'snow';
  if (/sparkle|magic|fairy|star|glitter|firefly|bokeh|particle/.test(q)) return 'sparkles';
  if (/lens\s*flare|light\s*leak|sunbeam|sunrise|sunset/.test(q)) return 'light-leak';
  if (/warm|golden|sun|amber|fire|candle/.test(q)) return 'warm-glow';
  if (/mist|fog|cool|night|moon|ocean|blue|dusk/.test(q)) return 'cool-mist';
  if (/vintage|film|retro|cinema|grain|nostalgic/.test(q)) return 'film-grain';
  return 'none';
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode one of the uploaded photos.'));
    img.src = src;
  });
}

function pickSupportedVideoMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  motion: AiVideoScriptScene['motionPreset'],
  progress: number,
  alpha = 1,
  offsetX = 0
) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const imgRatio = img.width / Math.max(1, img.height);
  const canvasRatio = canvasW / Math.max(1, canvasH);
  let baseW = canvasW;
  let baseH = canvasH;
  if (imgRatio > canvasRatio) {
    baseH = canvasH;
    baseW = canvasH * imgRatio;
  } else {
    baseW = canvasW;
    baseH = canvasW / Math.max(0.01, imgRatio);
  }

  const clampedProgress = Math.max(0, Math.min(1, progress));
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * clampedProgress);
  let scale = 1.08;
  let panX = 0;
  let panY = 0;
  let rotateRad = 0;

  switch (motion) {
    case 'zoom-out':
      scale = 1.2 - 0.15 * eased;
      break;
    case 'pan-left':
      scale = 1.18;
      panX = (0.5 - eased) * (canvasW * 0.09);
      break;
    case 'pan-right':
      scale = 1.18;
      panX = (eased - 0.5) * (canvasW * 0.09);
      break;
    case 'tilt-up':
      scale = 1.18;
      panY = (0.5 - eased) * (canvasH * 0.09);
      break;
    case 'tilt-down':
      scale = 1.18;
      panY = (eased - 0.5) * (canvasH * 0.09);
      break;
    case 'orbit':
      scale = 1.18;
      panX = Math.cos(eased * Math.PI * 2) * (canvasW * 0.032);
      panY = Math.sin(eased * Math.PI * 2) * (canvasH * 0.024);
      rotateRad = Math.sin(eased * Math.PI * 2) * 0.018;
      break;
    case 'pulse':
      scale = 1.08 + 0.08 * Math.sin(clampedProgress * Math.PI * 2) ** 2;
      break;
    case 'float':
      scale = 1.12 + 0.04 * Math.sin(eased * Math.PI);
      panY = Math.sin(eased * Math.PI) * (canvasH * 0.03);
      panX = Math.cos(eased * Math.PI) * (canvasW * 0.015);
      break;
    case 'zoom-in':
    default:
      scale = 1.04 + 0.16 * eased;
      break;
  }

  const drawW = baseW * scale;
  const drawH = baseH * scale;

  ctx.translate(canvasW / 2 + panX + offsetX, canvasH / 2 + panY);
  if (rotateRad !== 0) {
    ctx.rotate(rotateRad);
  }
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

function drawVisualEffectOverlay(
  ctx: CanvasRenderingContext2D,
  effect: VisualEffect | undefined,
  canvasW: number,
  canvasH: number,
  elapsedMs: number,
  progress: number
) {
  if (!effect || effect === 'none') return;
  const tSec = elapsedMs / 1000;
  ctx.save();

  switch (effect) {
    case 'warm-glow': {
      const pulse = 0.24 + 0.1 * Math.sin(tSec * 2.1);
      const cx = canvasW * (0.72 + 0.08 * Math.sin(progress * Math.PI));
      const cy = canvasH * 0.22;
      const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, canvasW * 0.65);
      grad.addColorStop(0, `rgba(255, 210, 125, ${pulse})`);
      grad.addColorStop(0.5, `rgba(251, 146, 60, ${pulse * 0.45})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);
      break;
    }

    case 'light-leak': {
      const sweepX = canvasW * (-0.2 + 1.4 * progress);
      const grad = ctx.createLinearGradient(sweepX - 240, 0, sweepX + 240, canvasH);
      grad.addColorStop(0, 'rgba(255, 180, 110, 0)');
      grad.addColorStop(0.5, 'rgba(255, 195, 130, 0.28)');
      grad.addColorStop(1, 'rgba(244, 114, 182, 0)');
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);
      break;
    }

    case 'cool-mist': {
      const grad = ctx.createLinearGradient(0, canvasH * 0.35, 0, canvasH);
      const drift = 0.18 + 0.06 * Math.sin(tSec * 1.4);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.06)');
      grad.addColorStop(1, `rgba(148, 197, 255, ${drift})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);
      break;
    }

    case 'sparkles': {
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 36; i++) {
        const seed = i * 97.13;
        const x = ((Math.sin(seed) * 0.5 + 0.5) * canvasW + tSec * (18 + (i % 5) * 6)) % canvasW;
        const y =
          canvasH - (((Math.cos(seed * 1.7) * 0.5 + 0.5) * canvasH + tSec * (26 + (i % 7) * 8)) % canvasH);
        const radius = 1.6 + (i % 4) * 0.9;
        const alpha = 0.35 + 0.55 * Math.abs(Math.sin(tSec * (1.8 + (i % 3) * 0.7) + seed));
        const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 3.5);
        glow.addColorStop(0, `rgba(255, 248, 214, ${alpha})`);
        glow.addColorStop(1, 'rgba(255, 220, 140, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, radius * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'rain': {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.strokeStyle = 'rgba(203, 225, 255, 0.42)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 95; i++) {
        const seed = i * 53.7;
        const speed = 520 + (i % 6) * 85;
        const x = (((seed * 37) % canvasW) - tSec * 120 + canvasW * 10) % canvasW;
        const y = (((seed * 79) % canvasH) + tSec * speed) % (canvasH + 40) - 20;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 6, y + 22);
        ctx.stroke();
      }
      break;
    }

    case 'snow': {
      ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
      for (let i = 0; i < 65; i++) {
        const seed = i * 41.3;
        const speed = 55 + (i % 5) * 18;
        const x =
          ((Math.sin(seed) * 0.5 + 0.5) * canvasW + Math.sin(tSec * 1.4 + seed) * 28 + canvasW) %
          canvasW;
        const y = (((seed * 91) % canvasH) + tSec * speed) % canvasH;
        const r = 1.6 + (i % 4) * 0.9;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'film-grain': {
      const vig = ctx.createRadialGradient(
        canvasW / 2,
        canvasH / 2,
        canvasW * 0.28,
        canvasW / 2,
        canvasH / 2,
        canvasW * 0.72
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(12, 10, 9, 0.36)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, canvasW, canvasH);

      const flicker = 0.03 + 0.02 * Math.sin(tSec * 19);
      ctx.fillStyle = `rgba(255, 244, 224, ${flicker})`;
      ctx.fillRect(0, 0, canvasW, canvasH);
      break;
    }
  }

  ctx.restore();
}

function drawCaptionOverlay(
  ctx: CanvasRenderingContext2D,
  caption: string,
  canvasW: number,
  canvasH: number
) {
  const clean = caption.trim();
  if (!clean) return;

  ctx.save();
  const grad = ctx.createLinearGradient(0, canvasH * 0.72, 0, canvasH);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, canvasH * 0.72, canvasW, canvasH * 0.28);

  ctx.font = '600 28px "Plus Jakarta Sans", Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillText(clean, canvasW / 2 + 2, canvasH - 34, canvasW - 96);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(clean, canvasW / 2, canvasH - 36, canvasW - 96);
  ctx.restore();
}

export async function renderMultiImageVideo({
  photos,
  scenes,
  promptText = '',
  includeCaptions = true,
  width = 1280,
  height = 720,
  onProgress,
  signal,
}: RenderMultiImageVideoOptions): Promise<RenderedVideoArtifact> {
  if (photos.length === 0) {
    throw new Error('At least one photo is required to render a video.');
  }
  if (typeof HTMLCanvasElement === 'undefined' || typeof MediaRecorder === 'undefined') {
    throw new Error('This browser does not support in-browser video recording.');
  }

  const loadedImages = await Promise.all(photos.map((src) => loadImageElement(src)));
  if (signal?.aborted) {
    throw new DOMException('Video rendering canceled.', 'AbortError');
  }

  const fallbackEffect = inferEffectFromPrompt(promptText);

  const normalizedScenes: AiVideoScriptScene[] =
    scenes.length > 0
      ? scenes.map((sc, idx) => ({
          ...sc,
          imageIndex:
            typeof sc.imageIndex === 'number' && sc.imageIndex >= 0 && sc.imageIndex < loadedImages.length
              ? sc.imageIndex
              : idx % loadedImages.length,
          durationSeconds: Math.max(2, Math.min(5, Number(sc.durationSeconds) || 3)),
          motionPreset:
            sc.motionPreset || inferMotionFromPrompt(`${promptText} ${sc.visualPrompt} ${sc.cameraAngle}`, idx),
          visualEffect:
            sc.visualEffect && sc.visualEffect !== 'none'
              ? sc.visualEffect
              : inferEffectFromPrompt(`${promptText} ${sc.visualPrompt}`) !== 'none'
              ? inferEffectFromPrompt(`${promptText} ${sc.visualPrompt}`)
              : fallbackEffect,
          transition: sc.transition || 'crossfade',
        }))
      : loadedImages.length === 1
      ? [0, 1, 2].map((idx) => ({
          sceneNumber: idx + 1,
          durationSeconds: 3,
          cameraAngle: idx === 0 ? 'Establishing Move' : idx === 1 ? 'Dynamic Drift' : 'Closing Reveal',
          visualPrompt: promptText || `Animated scene ${idx + 1}`,
          voiceover: '',
          imageIndex: 0,
          motionPreset: inferMotionFromPrompt(promptText, idx),
          visualEffect: fallbackEffect,
          transition: 'crossfade',
          caption: idx === 0 && promptText ? promptText.slice(0, 64) : undefined,
        }))
      : loadedImages.map((_, idx) => ({
          sceneNumber: idx + 1,
          durationSeconds: 3,
          cameraAngle: idx % 2 === 0 ? 'Slow Dolly In' : 'Gentle Pan',
          visualPrompt: promptText || `Scene ${idx + 1}`,
          voiceover: '',
          imageIndex: idx,
          motionPreset: inferMotionFromPrompt(promptText, idx),
          visualEffect: fallbackEffect,
          transition: 'crossfade',
          caption: promptText ? `${promptText.slice(0, 48)}` : `Scene ${idx + 1}`,
        }));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas for video rendering.');
  }

  const stream = canvas.captureStream(30);
  const mimeType = pickSupportedVideoMimeType();
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  const totalDurationSec = normalizedScenes.reduce((sum, sc) => sum + sc.durationSeconds, 0);
  const totalDurationMs = totalDurationSec * 1000;
  const transitionMs = 550;

  const timeline: Array<{
    scene: AiVideoScriptScene;
    img: HTMLImageElement;
    startMs: number;
    endMs: number;
  }> = [];
  let cursorMs = 0;
  for (const scene of normalizedScenes) {
    const durMs = scene.durationSeconds * 1000;
    const img = loadedImages[scene.imageIndex ?? 0] || loadedImages[0];
    timeline.push({ scene, img, startMs: cursorMs, endMs: cursorMs + durMs });
    cursorMs += durMs;
  }

  const paintAt = (elapsedMs: number) => {
    ctx.fillStyle = '#09090B';
    ctx.fillRect(0, 0, width, height);

    let activeIdx = timeline.findIndex((seg) => elapsedMs >= seg.startMs && elapsedMs < seg.endMs);
    if (activeIdx < 0) activeIdx = timeline.length - 1;
    const current = timeline[activeIdx];
    const segDur = Math.max(1, current.endMs - current.startMs);
    const localMs = elapsedMs - current.startMs;
    const progress = Math.max(0, Math.min(1, localMs / segDur));

    if (activeIdx > 0 && localMs < transitionMs && current.scene.transition !== 'cut') {
      const prev = timeline[activeIdx - 1];
      const tBlend = localMs / transitionMs;
      if (current.scene.transition === 'slide') {
        drawCoverImage(ctx, prev.img, width, height, prev.scene.motionPreset, 1, 1, -width * tBlend);
        drawCoverImage(
          ctx,
          current.img,
          width,
          height,
          current.scene.motionPreset,
          progress,
          1,
          width * (1 - tBlend)
        );
      } else {
        drawCoverImage(ctx, prev.img, width, height, prev.scene.motionPreset, 1, 1 - tBlend);
        drawCoverImage(ctx, current.img, width, height, current.scene.motionPreset, progress, tBlend);
      }
    } else {
      drawCoverImage(ctx, current.img, width, height, current.scene.motionPreset, progress, 1);
    }

    drawVisualEffectOverlay(ctx, current.scene.visualEffect, width, height, elapsedMs, progress);

    if (includeCaptions && current.scene.caption) {
      drawCaptionOverlay(ctx, current.scene.caption, width, height);
    }
  };

  paintAt(0);

  return new Promise<RenderedVideoArtifact>((resolve, reject) => {
    let rafId = 0;
    let settled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      stream.getTracks().forEach((tr) => tr.stop());
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      reject(new DOMException('Video rendering canceled.', 'AbortError'));
    };

    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Video encoder encountered an error while recording frames.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const finalMime = recorder.mimeType || mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: finalMime });
      const blobUrl = URL.createObjectURL(blob);
      onProgress?.(100);
      resolve({
        blobUrl,
        mimeType: finalMime,
        durationSeconds: totalDurationSec,
        sizeBytes: blob.size,
      });
    };

    recorder.start(200);
    const startTime = performance.now();

    const step = (now: number) => {
      if (settled) return;
      const elapsed = now - startTime;
      if (elapsed >= totalDurationMs) {
        paintAt(totalDurationMs);
        onProgress?.(98);
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch (err) {
          settled = true;
          cleanup();
          reject(err instanceof Error ? err : new Error('Failed to finalize video recording.'));
        }
        return;
      }
      paintAt(elapsed);
      onProgress?.(Math.min(97, Math.round((elapsed / totalDurationMs) * 100)));
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  });
}
