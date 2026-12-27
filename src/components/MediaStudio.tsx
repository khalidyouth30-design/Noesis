import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  IMAGE_PALETTE_META,
  IMAGE_STYLE_META,
  VIDEO_THEME_META,
  type ImageAspectRatio,
  type ImagePaletteMood,
  type ImageStyle,
  type StoryboardPlan,
  type StoryboardScene,
  type StudioModelId,
  type VideoAspectRatio,
  type VideoTheme,
} from '../types';
import {
  ALL_STUDIO_MODEL_IDS,
  IMAGE_PRO_MODEL_NAME,
  STUDIO_BRAND_NAME,
  STUDIO_MODELS,
} from '../utils/modelRegistry';
import { sanitizeSvgMarkup } from '../utils/chatLogic';
import {
  ALL_STUDIO_SCENE_TYPES,
  STUDIO_SCENE_META,
  evaluateRenderedArtworkQuality,
  refineSpecFromCritique,
  renderStudioArtworkToCanvas,
  type StudioCritiqueResult,
  type StudioSceneType,
} from '../utils/studioRenderer';
import { generateStoryboard, generateSvgArtwork, type GeneratedArtwork } from '../services/chatApi';
import {
  STUDIO_LAYERS_STORAGE_KEY,
  buildAdjustmentFilterCss,
  createInitialLayerState,
  upsertBaseLayer,
  type StudioLayerState,
} from '../utils/studioLayers';
import { StudioLayersPanel } from './StudioLayersPanel';

interface StudioAttemptRecord {
  attempt: number;
  artwork: GeneratedArtwork;
  critique: StudioCritiqueResult;
}

function recordsAreBest(records: StudioAttemptRecord[], idx: number): boolean {
  if (records.length === 0) return false;
  let bestScore = -1;
  let bestIdx = 0;
  for (let i = 0; i < records.length; i++) {
    if (records[i].critique.score >= bestScore) {
      bestScore = records[i].critique.score;
      bestIdx = i;
    }
  }
  return idx === bestIdx;
}

interface MediaStudioProps {
  onNotify: (message: string) => void;
  onStudioComplete?: (title: string, bestScore: number, attempts: number) => void;
}

type StudioTab = 'image' | 'video';

const STYLES: ImageStyle[] = [
  'photorealistic',
  'cinematic',
  'architectural',
  'geometric',
  'cyber',
  'minimal',
  'editorial',
  'blueprint',
  'illustrated',
];
const PALETTES: ImagePaletteMood[] = ['auto', 'sunset', 'oceanic', 'obsidian', 'emerald', 'monochrome'];
const VIDEO_THEMES: VideoTheme[] = ['cinema_dark', 'editorial_light', 'warm_dawn', 'oceanic_pulse'];

const ASPECTS: Array<{ value: ImageAspectRatio; label: string; w: number; h: number }> = [
  { value: '1:1', label: '1:1 Square', w: 1024, h: 1024 },
  { value: '16:9', label: '16:9 Wide', w: 1280, h: 720 },
  { value: '9:16', label: '9:16 Tall', w: 720, h: 1280 },
];

const VIDEO_ASPECTS: Array<{ value: VideoAspectRatio; label: string; w: number; h: number }> = [
  { value: '16:9', label: '16:9 Wide', w: 1280, h: 720 },
  { value: '9:16', label: '9:16 Vertical', w: 720, h: 1280 },
  { value: '1:1', label: '1:1 Square', w: 960, h: 960 },
];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

async function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  const dataUrl = svgToDataUrl(svg);
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not decode SVG artwork.'));
    img.src = dataUrl;
  });
  return img;
}

async function rasterizeSvgToDataUrl(svg: string, aspect: ImageAspectRatio): Promise<string> {
  const dim = ASPECTS.find((a) => a.value === aspect) || ASPECTS[0];
  const img = await loadSvgImage(svg);
  const canvas = document.createElement('canvas');
  canvas.width = dim.w;
  canvas.height = dim.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable.');
  ctx.drawImage(img, 0, 0, dim.w, dim.h);
  return canvas.toDataURL('image/png');
}

async function rasterizeSvgToPng(svg: string, aspect: ImageAspectRatio): Promise<Blob> {
  const dim = ASPECTS.find((a) => a.value === aspect) || ASPECTS[0];
  const img = await loadSvgImage(svg);
  const canvas = document.createElement('canvas');
  canvas.width = dim.w;
  canvas.height = dim.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable.');
  ctx.drawImage(img, 0, 0, dim.w, dim.h);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export PNG.'));
    }, 'image/png');
  });
}

function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  plan: StoryboardPlan,
  sceneIdx: number,
  localT: number,
  globalT: number,
  themeId: VideoTheme,
  backdropImg: HTMLImageElement | null
) {
  const theme = VIDEO_THEMES.includes(themeId) ? VIDEO_THEME_META[themeId] : VIDEO_THEME_META.cinema_dark;
  const scene = plan.scenes[sceneIdx];
  if (!scene) return;
  const accent = /^#[0-9a-fA-F]{6}$/.test(scene.accentColor) ? scene.accentColor : '#0f5c5c';

  const fadeIn = easeOutCubic(Math.min(1, localT / 0.18));
  const fadeOut = localT > 0.85 ? easeOutCubic((1 - localT) / 0.15) : 1;
  const alpha = Math.min(fadeIn, fadeOut);

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, theme.bgStart);
  grad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Optional AI SVG backdrop with subtle drift
  if (backdropImg) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    const scale = 1.06 + localT * 0.05;
    const drawW = width * scale;
    const drawH = height * scale;
    const offsetX = (width - drawW) / 2 + Math.sin(globalT * Math.PI * 2) * 18;
    const offsetY = (height - drawH) / 2;
    ctx.drawImage(backdropImg, offsetX, offsetY, drawW, drawH);
    ctx.restore();
    // Readability veil
    ctx.fillStyle = themeId === 'editorial_light' ? 'rgba(248,250,252,0.58)' : 'rgba(10,14,20,0.48)';
    ctx.fillRect(0, 0, width, height);
  }

  // Deterministic parallax particles
  ctx.save();
  for (let p = 0; p < 18; p++) {
    const seed = p * 97.3;
    const px = ((seed * 13 + globalT * (90 + (p % 5) * 28)) % (width + 80)) - 40;
    const py = ((Math.sin(seed + globalT * Math.PI * 2) * 0.4 + 0.5) * height * 0.86) + height * 0.07;
    const pr = 2 + (p % 4) * 1.6;
    ctx.globalAlpha = (0.1 + (p % 3) * 0.06) * alpha;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Kinetic accent rings
  const ringX = width >= height ? width * 0.8 : width * 0.5;
  const ringY = width >= height ? height * 0.48 : height * 0.28;
  const minDim = Math.min(width, height);
  ctx.save();
  ctx.globalAlpha = 0.22 * alpha;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  const pulseR = minDim * 0.22 + Math.sin(localT * Math.PI * 2) * 22;
  ctx.beginPath();
  ctx.arc(ringX, ringY, pulseR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ringX, ringY, pulseR * 1.38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const padX = Math.round(width * 0.072);
  const topY = Math.round(height * 0.1);
  const isVertical = height > width;

  // Header label
  ctx.fillStyle = accent;
  ctx.fillRect(padX, topY, 44, 4);
  ctx.fillStyle = theme.muted;
  ctx.font = `600 ${isVertical ? 18 : 16}px system-ui, sans-serif`;
  ctx.fillText(
    `${plan.title.toUpperCase()}  ·  0${sceneIdx + 1} / 0${plan.scenes.length}`,
    padX + 58,
    topY + 7
  );

  // Scene heading + caption
  ctx.save();
  ctx.globalAlpha = alpha;
  const slideY = (1 - fadeIn) * 28;
  const headingSize = isVertical ? 54 : width === height ? 56 : 62;
  const captionSize = isVertical ? 28 : 26;
  const maxTextW = isVertical ? width - padX * 2 : width - padX * 2 - 120;

  ctx.fillStyle = theme.ink;
  ctx.font = `700 ${headingSize}px system-ui, sans-serif`;
  const headingLines = wrapText(ctx, scene.heading, maxTextW);
  const headingStartY = isVertical ? height * 0.44 : height * 0.4;
  headingLines.slice(0, 3).forEach((line, li) => {
    ctx.fillText(line, padX, headingStartY + slideY + li * (headingSize + 12));
  });

  ctx.fillStyle = theme.muted;
  ctx.font = `400 ${captionSize}px system-ui, sans-serif`;
  const capLines = wrapText(ctx, scene.caption, maxTextW);
  const capStartY = headingStartY + Math.min(3, headingLines.length) * (headingSize + 12) + 28;
  capLines.slice(0, 4).forEach((line, li) => {
    ctx.fillText(line, padX, capStartY + slideY * 0.6 + li * (captionSize + 12));
  });
  ctx.restore();

  // Bottom progress bar
  ctx.fillStyle = theme.track;
  ctx.fillRect(padX, height - 62, width - padX * 2, 4);
  ctx.fillStyle = accent;
  ctx.fillRect(padX, height - 62, (width - padX * 2) * globalT, 4);
}

export function MediaStudio({ onNotify, onStudioComplete }: MediaStudioProps) {
  const [tab, setTab] = useState<StudioTab>('image');
  const [studioModel, setStudioModel] = useState<StudioModelId>('image_1_1_pro');

  // Image Studio state
  const [imgPrompt, setImgPrompt] = useState('');
  const [sceneType, setSceneType] = useState<StudioSceneType | 'auto'>('auto');
  const [style, setStyle] = useState<ImageStyle>('photorealistic');
  const [paletteMood, setPaletteMood] = useState<ImagePaletteMood>('auto');
  const [enhancePrompt, setEnhancePrompt] = useState(true);
  const [focusMode, setFocusMode] = useState(true);
  const [autoCritique, setAutoCritique] = useState(true);
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('1:1');
  const [isGeneratingImg, setIsGeneratingImg] = useState(false);
  const [critiqueStatus, setCritiqueStatus] = useState('');
  const [attemptsHistory, setAttemptsHistory] = useState<StudioAttemptRecord[]>([]);
  const [selectedAttemptIdx, setSelectedAttemptIdx] = useState<number>(0);
  const [imgError, setImgError] = useState('');
  const [activeArtwork, setActiveArtwork] = useState<GeneratedArtwork | null>(null);
  const [gallery, setGallery] = useState<GeneratedArtwork[]>([]);
  const [refineMode, setRefineMode] = useState(false);

  // Video Studio state
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoTheme, setVideoTheme] = useState<VideoTheme>('cinema_dark');
  const [videoAspect, setVideoAspect] = useState<VideoAspectRatio>('16:9');
  const [useArtworkBackdrop, setUseArtworkBackdrop] = useState(false);
  const [plan, setPlan] = useState<StoryboardPlan | null>(null);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [ambientAudio, setAmbientAudio] = useState(true);
  const [scrubProgress, setScrubProgress] = useState(0.25);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoError, setVideoError] = useState('');

  const videoUrlRef = useRef<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const layerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [layerState, setLayerState] = useState<StudioLayerState>(() => {
    try {
      const saved = window.localStorage.getItem(STUDIO_LAYERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<StudioLayerState>;
        if (Array.isArray(parsed.layers)) {
          return {
            layers: parsed.layers.filter((l) => l && l.kind !== 'base_image'),
            selectedId: null,
            past: [],
            future: [],
          };
        }
      }
    } catch {
      // ignore invalid cache
    }
    return createInitialLayerState();
  });
  const [compositeDataUrl, setCompositeDataUrl] = useState<string>('');

  // Persist non-image layer metadata locally
  useEffect(() => {
    try {
      const serializable = layerState.layers
        .filter((l) => l.kind !== 'base_image' && l.kind !== 'uploaded_image')
        .map((l) => ({ ...l }));
      window.localStorage.setItem(
        STUDIO_LAYERS_STORAGE_KEY,
        JSON.stringify({ layers: serializable })
      );
    } catch {
      // ignore storage quota
    }
  }, [layerState.layers]);

  // Sync generated artwork into the base layer
  useEffect(() => {
    const src = activeArtwork?.imageDataUrl || (activeArtwork?.svg ? svgToDataUrl(activeArtwork.svg) : '');
    if (src) {
      setLayerState((prev) => upsertBaseLayer(prev, src));
    }
  }, [activeArtwork]);

  // Live non-destructive HTML5 Canvas compositor for Studio 3.0 layers
  useEffect(() => {
    if (layerState.layers.length === 0) {
      setCompositeDataUrl('');
      return;
    }
    let cancelled = false;
    const render = async () => {
      const canvas = layerCanvasRef.current || document.createElement('canvas');
      const baseLayer = layerState.layers.find((l) => l.kind === 'base_image' && l.imageSrc);
      const ratio = activeArtwork?.aspectRatio || '1:1';
      const w = ratio === '16:9' ? 1024 : ratio === '9:16' ? 576 : 768;
      const h = ratio === '16:9' ? 576 : ratio === '9:16' ? 1024 : 768;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);

      const filterCss = buildAdjustmentFilterCss(layerState.layers);

      const loadImage = (src: string) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      for (const layer of layerState.layers) {
        if (!layer.visible || layer.kind === 'adjustment') continue;
        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.globalCompositeOperation = layer.blendMode;
        ctx.filter = layer.kind === 'base_image' ? filterCss : 'none';

        if ((layer.kind === 'base_image' || layer.kind === 'uploaded_image') && layer.imageSrc) {
          const img = await loadImage(layer.imageSrc);
          if (cancelled) return;
          if (img) {
            if (layer.kind === 'base_image') {
              ctx.drawImage(img, 0, 0, w, h);
            } else {
              const lw = (layer.width ?? 0.5) * w;
              const lh = (layer.height ?? 0.5) * h;
              const lx = (layer.x ?? 0.5) * w - lw / 2;
              const ly = (layer.y ?? 0.5) * h - lh / 2;
              ctx.drawImage(img, lx, ly, lw, lh);
            }
          }
        } else if (layer.kind === 'vignette') {
          const strength = layer.intensity ?? 0.7;
          const grad = ctx.createRadialGradient(
            w / 2,
            h / 2,
            Math.min(w, h) * 0.25,
            w / 2,
            h / 2,
            Math.max(w, h) * 0.68
          );
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.95, strength).toFixed(2)})`);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        } else if (layer.kind === 'shape') {
          const color = layer.color || '#2bb5a8';
          const sw = (layer.width ?? 0.88) * w;
          const sh = (layer.height ?? 0.84) * h;
          const cx = (layer.x ?? 0.5) * w;
          const cy = (layer.y ?? 0.5) * h;
          if (layer.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(cx, cy, Math.min(sw, sh) * 0.35, 0, Math.PI * 2);
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(4, w * 0.01);
            ctx.stroke();
          } else if (layer.shape === 'rect') {
            ctx.fillStyle = color;
            ctx.fillRect(cx - sw / 2, cy - sh / 2, sw, sh);
          } else {
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(4, w * 0.008);
            ctx.strokeRect(cx - sw / 2, cy - sh / 2, sw, sh);
          }
        } else if (layer.kind === 'text' && layer.text) {
          const fs = Math.round(((layer.fontSize ?? 54) / 1024) * w);
          ctx.font = `700 ${Math.max(18, fs)}px "Bricolage Grotesque", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tx = (layer.x ?? 0.5) * w;
          const ty = (layer.y ?? 0.82) * h;
          ctx.lineWidth = Math.max(3, fs * 0.12);
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.strokeText(layer.text, tx, ty);
          ctx.fillStyle = layer.color || '#ffffff';
          ctx.fillText(layer.text, tx, ty);
        }
        ctx.restore();
      }

      if (!baseLayer && layerState.layers.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#0f171a';
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      if (!cancelled) {
        try {
          setCompositeDataUrl(canvas.toDataURL('image/png'));
        } catch {
          // ignore tainted canvas
        }
      }
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [layerState.layers, activeArtwork?.aspectRatio]);
  const backdropImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    };
  }, []);

  // Preload artwork backdrop for canvas rendering
  useEffect(() => {
    if (!useArtworkBackdrop || !activeArtwork) {
      backdropImgRef.current = null;
      return;
    }
    let cancelled = false;
    const loadPromise = activeArtwork.imageDataUrl
      ? new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error('Could not load artwork backdrop.'));
          img.src = activeArtwork.imageDataUrl!;
        })
      : activeArtwork.svg
        ? loadSvgImage(activeArtwork.svg)
        : Promise.reject(new Error('No backdrop source.'));
    void loadPromise
      .then((img) => {
        if (!cancelled) backdropImgRef.current = img;
      })
      .catch(() => {
        if (!cancelled) backdropImgRef.current = null;
      });
    return () => {
      cancelled = true;
    };
  }, [useArtworkBackdrop, activeArtwork]);

  const videoDim = useMemo(
    () => VIDEO_ASPECTS.find((a) => a.value === videoAspect) || VIDEO_ASPECTS[0],
    [videoAspect]
  );

  // Draw interactive scrubber preview frame whenever plan/theme/scrub changes
  const paintScrubberPreview = useCallback(() => {
    if (!plan || plan.scenes.length === 0 || !previewCanvasRef.current || videoUrl) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalSec = plan.scenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);
    const targetSec = Math.max(0, Math.min(totalSec - 0.01, scrubProgress * totalSec));
    let running = 0;
    let sceneIdx = 0;
    let localT = 0.5;
    for (let i = 0; i < plan.scenes.length; i++) {
      const dur = Math.max(2, plan.scenes[i].durationSec);
      if (targetSec <= running + dur || i === plan.scenes.length - 1) {
        sceneIdx = i;
        localT = Math.max(0, Math.min(1, (targetSec - running) / dur));
        break;
      }
      running += dur;
    }

    drawVideoFrame(
      ctx,
      canvas.width,
      canvas.height,
      plan,
      sceneIdx,
      localT,
      scrubProgress,
      videoTheme,
      backdropImgRef.current
    );
  }, [plan, scrubProgress, videoTheme, videoUrl]);

  useEffect(() => {
    paintScrubberPreview();
  }, [paintScrubberPreview, videoDim, useArtworkBackdrop]);

  const handleGenerateImage = async (presetPrompt?: string) => {
    const trimmed = (presetPrompt ?? imgPrompt).trim();
    if (!trimmed || isGeneratingImg) return;
    setImgError('');
    setIsGeneratingImg(true);
    setAttemptsHistory([]);
    setCritiqueStatus('Designing initial scene specification…');
    try {
      const result = await generateSvgArtwork({
        prompt: trimmed,
        style,
        aspectRatio,
        paletteMood,
        sceneType,
        enhancePrompt,
        focusMode,
        studioModel,
        previousSpec: refineMode && activeArtwork?.artSpec ? activeArtwork.artSpec : undefined,
        previousSvg: refineMode && activeArtwork?.svg ? activeArtwork.svg : undefined,
        attempt: 1,
      });
      if (result.artSpec) {
        const isProModel = studioModel === 'image_1_1_pro';
        const maxAttempts = autoCritique ? 5 : 1;
        const records: StudioAttemptRecord[] = [];
        let currentSpec = result.artSpec;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          setCritiqueStatus(
            attempt === 1
              ? `${isProModel ? IMAGE_PRO_MODEL_NAME : STUDIO_BRAND_NAME} rendering 1/${maxAttempts}…`
              : `Attempt ${attempt}/${maxAttempts}: smoothing & refining…`
          );
          const canvas = renderStudioArtworkToCanvas(currentSpec, {
            focusMode: focusMode || isProModel,
            proMode: isProModel,
          });
          const critique = evaluateRenderedArtworkQuality(canvas, currentSpec);
          const imageDataUrl = canvas.toDataURL('image/png');
          const artCopy: GeneratedArtwork = {
            ...result,
            artSpec: currentSpec,
            imageDataUrl,
          };
          records.push({ attempt, artwork: artCopy, critique });
          setAttemptsHistory([...records]);

          // Yield a short beat so user visibly sees live self-critique progression
          await new Promise((resolve) => window.setTimeout(resolve, attempt === 1 ? 80 : 120));

          if (attempt < maxAttempts) {
            currentSpec = refineSpecFromCritique(currentSpec, critique, attempt);
          }
        }

        let bestIdx = 0;
        for (let i = 1; i < records.length; i++) {
          if (records[i].critique.score >= records[bestIdx].critique.score) {
            bestIdx = i;
          }
        }
        const best = records[bestIdx];
        setSelectedAttemptIdx(bestIdx);
        setActiveArtwork(best.artwork);
        setGallery((prev) => [best.artwork, ...prev].slice(0, 10));
        setRefineMode(false);
        if (presetPrompt) setImgPrompt(presetPrompt);
        const activeLabel = isProModel ? IMAGE_PRO_MODEL_NAME : STUDIO_BRAND_NAME;
        onNotify(
          maxAttempts > 1
            ? `${activeLabel} tested ${records.length} attempts & selected #${best.attempt} (score ${best.critique.score}/99).`
            : `${activeLabel} rendered "${best.artwork.title}".`
        );
        onStudioComplete?.(best.artwork.title, best.critique.score, records.length);
        return;
      }
      const safeSvg = sanitizeSvgMarkup(result.svg || '');
      if (!safeSvg) {
        setImgError('Generated artwork could not be rendered. Try a different description.');
        return;
      }
      let rasterUrl: string | undefined;
      try {
        rasterUrl = await rasterizeSvgToDataUrl(safeSvg, result.aspectRatio);
      } catch {
        // Fallback to raw SVG data URL if rasterization fails
      }
      const cleanArt: GeneratedArtwork = {
        ...result,
        svg: safeSvg,
        imageDataUrl: rasterUrl,
      };
      setActiveArtwork(cleanArt);
      setGallery((prev) => [cleanArt, ...prev].slice(0, 10));
      setRefineMode(false);
      if (presetPrompt) setImgPrompt(presetPrompt);
      onNotify(`${result.modelName || STUDIO_BRAND_NAME} created custom vector art "${cleanArt.title}".`);
      onStudioComplete?.(cleanArt.title, 94, 1);
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Could not create artwork.');
    } finally {
      setIsGeneratingImg(false);
      setCritiqueStatus('');
    }
  };

  const handleDownloadSvg = () => {
    if (!activeArtwork?.svg) return;
    const slug = activeArtwork.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'noesis-art';
    downloadBlob(new Blob([activeArtwork.svg], { type: 'image/svg+xml;charset=utf-8' }), `${slug}.svg`);
    onNotify(`Downloaded ${slug}.svg`);
  };

  const handleDownloadPng = async () => {
    try {
      const slug = (activeArtwork?.title || 'studio-3-composite')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40) || 'noesis-art';
      const exportUrl = compositeDataUrl || activeArtwork?.imageDataUrl;
      if (exportUrl) {
        const res = await fetch(exportUrl);
        const pngBlob = await res.blob();
        downloadBlob(pngBlob, `${slug}.png`);
        onNotify(`Downloaded ${slug}.png`);
        return;
      }
      if (!activeArtwork?.svg) throw new Error('Missing image data');
      const pngBlob = await rasterizeSvgToPng(activeArtwork.svg, activeArtwork.aspectRatio);
      downloadBlob(pngBlob, `${slug}.png`);
      onNotify(`Downloaded ${slug}.png`);
    } catch {
      onNotify('PNG export failed in this browser.');
    }
  };

  const handlePlanVideo = async () => {
    const trimmed = videoPrompt.trim();
    if (!trimmed || isPlanning) return;
    setVideoError('');
    setIsPlanning(true);
    setVideoUrl(null);
    try {
      const result = await generateStoryboard(trimmed, studioModel);
      setPlan(result);
      setScrubProgress(0.25);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Could not build storyboard.');
    } finally {
      setIsPlanning(false);
    }
  };

  const updateScene = (idx: number, patch: Partial<StoryboardScene>) => {
    if (!plan) return;
    setPlan({
      ...plan,
      scenes: plan.scenes.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    });
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    if (!plan) return;
    const target = idx + dir;
    if (target < 0 || target >= plan.scenes.length) return;
    const next = [...plan.scenes];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setPlan({ ...plan, scenes: next });
  };

  const addScene = () => {
    if (!plan) return;
    setPlan({
      ...plan,
      scenes: [
        ...plan.scenes,
        {
          heading: 'New Scene',
          caption: 'Describe the next key beat in your story.',
          accentColor: '#0f5c5c',
          durationSec: 3,
        },
      ],
    });
  };

  const deleteScene = (idx: number) => {
    if (!plan || plan.scenes.length <= 1) return;
    setPlan({ ...plan, scenes: plan.scenes.filter((_, i) => i !== idx) });
  };

  const handleRenderVideo = async () => {
    if (!plan || plan.scenes.length === 0 || isRendering) return;
    if (typeof MediaRecorder === 'undefined') {
      setVideoError('Video recording is not supported in this browser.');
      return;
    }

    setVideoError('');
    setIsRendering(true);
    setRenderProgress(0);

    const { w: width, h: height } = videoDim;
    const fps = 30;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setIsRendering(false);
      setVideoError('Canvas rendering is unavailable.');
      return;
    }

    const canvasStream = canvas.captureStream(fps);
    let audioCtx: AudioContext | null = null;
    const tracks = [...canvasStream.getVideoTracks()];

    if (ambientAudio && typeof AudioContext !== 'undefined') {
      try {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        const master = audioCtx.createGain();
        master.gain.value = 0.055;
        master.connect(dest);
        for (const freq of [130.81, 196.0, 293.66]) {
          const osc = audioCtx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = freq;
          osc.connect(master);
          osc.start();
        }
        tracks.push(...dest.stream.getAudioTracks());
      } catch {
        audioCtx = null;
      }
    }

    const combinedStream = new MediaStream(tracks);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : 'video/webm';

    const recorder = new MediaRecorder(combinedStream, { mimeType });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    });

    const totalSec = plan.scenes.reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);
    recorder.start();

    let elapsedSec = 0;
    for (let sIdx = 0; sIdx < plan.scenes.length; sIdx++) {
      const dur = Math.max(2, plan.scenes[sIdx].durationSec);
      const frames = Math.round(dur * fps);

      for (let f = 0; f < frames; f++) {
        const localT = f / Math.max(1, frames - 1);
        const globalT = (elapsedSec + f / fps) / Math.max(1, totalSec);
        drawVideoFrame(
          ctx,
          width,
          height,
          plan,
          sIdx,
          localT,
          globalT,
          videoTheme,
          backdropImgRef.current
        );
        await new Promise((r) => setTimeout(r, 1000 / fps));
      }
      elapsedSec += dur;
      setRenderProgress(Math.round(((sIdx + 1) / plan.scenes.length) * 100));
    }

    recorder.stop();
    if (audioCtx) void audioCtx.close();
    const webmBlob = await donePromise;
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    const nextUrl = URL.createObjectURL(webmBlob);
    videoUrlRef.current = nextUrl;
    setVideoUrl(nextUrl);
    setIsRendering(false);
    onNotify(`${STUDIO_BRAND_NAME} video rendered and ready to download.`);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      {/* Studio header */}
      <div className="px-4 sm:px-6 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="space-y-0.5 min-w-0">
          <h1 className="font-display text-base font-semibold text-[var(--text-primary)]">
            {STUDIO_BRAND_NAME}
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            {STUDIO_MODELS[studioModel].name} · {STUDIO_MODELS[studioModel].description}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="radiogroup"
            aria-label="Studio image model"
            className="inline-flex p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] shrink-0"
          >
            {ALL_STUDIO_MODEL_IDS.map((id) => {
              const active = studioModel === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  title={STUDIO_MODELS[id].description}
                  onClick={() => setStudioModel(id)}
                  className={`h-8 inline-flex items-center px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {STUDIO_MODELS[id].shortLabel}
                </button>
              );
            })}
          </div>
          <div
            role="tablist"
            aria-label="Studio mode"
            className="inline-flex p-0.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-hairline)] shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'image'}
              onClick={() => setTab('image')}
              className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-md text-xs font-medium transition-colors ${
                tab === 'image'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Image Studio</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'video'}
              onClick={() => setTab('video')}
              className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-md text-xs font-medium transition-colors ${
                tab === 'video'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Video Studio</span>
            </button>
          </div>
        </div>
      </div>

      {tab === 'image' ? (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          {/* Image controls */}
          <div className="w-full lg:w-[370px] xl:w-[400px] border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 sm:p-5 space-y-4 lg:overflow-y-auto shrink-0">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="studio-img-prompt" className="text-xs font-semibold text-[var(--text-primary)]">
                  {refineMode && activeArtwork ? 'Refinement prompt' : 'Describe your artwork'}
                </label>
                {activeArtwork && (
                  <button
                    type="button"
                    onClick={() => setRefineMode((v) => !v)}
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      refineMode ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{refineMode ? 'Refining current' : 'Refine current'}</span>
                  </button>
                )}
              </div>
              <textarea
                id="studio-img-prompt"
                rows={3}
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                placeholder={
                  refineMode && activeArtwork
                    ? 'Example: Switch palette to turquoise underwater glow with brighter highlights.'
                    : 'Example: A glowing bioluminescent jellyfish, cozy cat by a rainy window, or ringed planet in deep space.'
                }
                className="w-full resize-none rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--text-primary)]">Scene engine</p>
                <span className="text-[11px] text-[var(--text-muted)]">9 scenes + AI Vector</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['auto', ...ALL_STUDIO_SCENE_TYPES] as Array<StudioSceneType | 'auto'>).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setSceneType(sc)}
                    title={STUDIO_SCENE_META[sc].hint}
                    className={`text-left px-2 py-1.5 rounded-lg border text-[11px] transition-colors truncate ${
                      sceneType === sc
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {STUDIO_SCENE_META[sc].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Style (9 presets)</p>
              <div className="grid grid-cols-3 gap-1.5">
                {STYLES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStyle(s)}
                    title={IMAGE_STYLE_META[s].description}
                    className={`text-left px-2.5 py-2 rounded-lg border text-xs transition-colors ${
                      style === s
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)] font-semibold'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {IMAGE_STYLE_META[s].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Palette mood</p>
              <div className="grid grid-cols-3 gap-1.5">
                {PALETTES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    title={IMAGE_PALETTE_META[p].hint}
                    onClick={() => setPaletteMood(p)}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                      paletteMood === p
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {IMAGE_PALETTE_META[p].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Aspect ratio</p>
              <div className="grid grid-cols-3 gap-1.5">
                {ASPECTS.map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    onClick={() => setAspectRatio(a.value)}
                    className={`px-2 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      aspectRatio === a.value
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {a.value}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] cursor-pointer py-1">
              <span>Art direction boost (richer layered detail)</span>
              <input
                type="checkbox"
                checked={enhancePrompt}
                onChange={(e) => setEnhancePrompt(e.target.checked)}
                className="accent-[var(--accent)] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-primary)] font-medium cursor-pointer py-1.5 px-2.5 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent-tint)]/40">
              <span>Focus Mode (volumetric light &amp; smooth detail)</span>
              <input
                type="checkbox"
                checked={focusMode}
                onChange={(e) => setFocusMode(e.target.checked)}
                className="accent-[var(--accent)] w-4 h-4"
              />
            </label>

            <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-primary)] font-medium cursor-pointer py-1.5 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              <span>5-Try Self-Critique (inspects mistakes &amp; refines)</span>
              <input
                type="checkbox"
                checked={autoCritique}
                onChange={(e) => setAutoCritique(e.target.checked)}
                className="accent-[var(--accent)] w-4 h-4"
              />
            </label>

            {imgError && (
              <p role="alert" className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                {imgError}
              </p>
            )}

            <button
              type="button"
              disabled={!imgPrompt.trim() || isGeneratingImg}
              onClick={() => void handleGenerateImage()}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-sm font-medium disabled:opacity-50 transition-colors"
            >
              {isGeneratingImg ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{critiqueStatus || 'Critiquing & crafting…'}</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>
                    {refineMode && activeArtwork
                      ? 'Apply refinement'
                      : autoCritique
                        ? `${studioModel === 'image_1_1_pro' ? IMAGE_PRO_MODEL_NAME : STUDIO_BRAND_NAME} · Generate (5-Try)`
                        : 'Generate artwork'}
                  </span>
                </>
              )}
            </button>
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              Free-tier Studio 3.0 creates smooth vector illustrations &amp; 9 atmospheric scenes (space, underwater, city, botanical, aurora, abstract, interior, poster, landscape). For photorealistic AI photos, ask to enable a paid Gemini image key.
            </p>

            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[var(--text-muted)]">Try a quick prompt</p>
              <div className="grid gap-1.5">
                {[
                  'Bioluminescent jellyfish drifting through a deep turquoise coral reef',
                  'Ringed gas giant and teal nebula clouds in deep space',
                  'Silky abstract glass waves in emerald, cobalt, and pearl light',
                  'Cozy studio illustration of an orange tabby cat by a rainy window',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => void handleGenerateImage(preset)}
                    className="text-left px-3 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent)] transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Image preview */}
          <div className="flex-1 min-w-0 p-4 sm:p-6 flex flex-col gap-4 lg:overflow-y-auto">
            {activeArtwork ? (
              <div className="w-full max-w-[700px] mx-auto space-y-4">
                <div className="w-fit max-w-full mx-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden shadow-[var(--shadow-surface)]">
                  <img
                    src={
                      compositeDataUrl ||
                      activeArtwork.imageDataUrl ||
                      (activeArtwork.svg ? svgToDataUrl(activeArtwork.svg) : '')
                    }
                    alt={activeArtwork.title}
                    className="block max-w-full max-h-[54vh] h-auto object-contain"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                      {activeArtwork.title}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      {[activeArtwork.modelName, activeArtwork.description].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setUseArtworkBackdrop(true);
                        setTab('video');
                        onNotify('Loaded artwork as Video Studio backdrop.');
                      }}
                      className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Use in video</span>
                    </button>
                    {activeArtwork.svg && (
                      <button
                        type="button"
                        onClick={handleDownloadSvg}
                        className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>SVG</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDownloadPng()}
                      className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PNG</span>
                    </button>
                  </div>
                </div>
                {attemptsHistory.length > 0 && (
                  <div className="p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {activeArtwork.modelName || IMAGE_PRO_MODEL_NAME} Self-Critique ({attemptsHistory.length} attempt{attemptsHistory.length === 1 ? '' : 's'})
                      </p>
                      <span className="font-mono text-[11px] font-semibold text-[var(--accent-text)] tabular-nums">
                        Selected #{attemptsHistory[selectedAttemptIdx]?.attempt || 1} · Score {attemptsHistory[selectedAttemptIdx]?.critique.score || 0}/99
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {attemptsHistory.map((rec, idx) => {
                        const isBest = recordsAreBest(attemptsHistory, idx);
                        const isSelected = idx === selectedAttemptIdx;
                        return (
                          <button
                            key={rec.attempt}
                            type="button"
                            onClick={() => {
                              setSelectedAttemptIdx(idx);
                              setActiveArtwork(rec.artwork);
                            }}
                            className={`rounded-lg overflow-hidden border text-left transition-colors ${
                              isSelected
                                ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/40'
                                : 'border-[var(--border-hairline)] opacity-85 hover:opacity-100'
                            }`}
                          >
                            <img
                              src={rec.artwork.imageDataUrl || ''}
                              alt={`Attempt ${rec.attempt}`}
                              className="w-full h-14 object-cover"
                            />
                            <div className="px-1.5 py-1 bg-[var(--bg-canvas)] flex items-center justify-between text-[10px] font-mono tabular-nums">
                              <span className="text-[var(--text-secondary)]">#{rec.attempt}</span>
                              <span className={isBest ? 'text-[var(--accent-text)] font-bold' : 'text-[var(--text-muted)]'}>
                                {rec.critique.score}
                                {isBest ? '★' : ''}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {attemptsHistory[selectedAttemptIdx] && (
                      <div className="grid sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                        <div className="p-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                          <p className="font-semibold text-[var(--text-primary)] mb-1">Mistakes caught</p>
                          <ul className="space-y-0.5 text-[var(--text-secondary)] list-disc pl-3.5">
                            {attemptsHistory[selectedAttemptIdx].critique.mistakes.map((m, i) => (
                              <li key={i}>{m}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="p-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                          <p className="font-semibold text-[var(--text-primary)] mb-1">Fixes applied</p>
                          <ul className="space-y-0.5 text-[var(--text-secondary)] list-disc pl-3.5">
                            {attemptsHistory[selectedAttemptIdx].critique.fixes.map((f, i) => (
                              <li key={i}>{f}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : compositeDataUrl ? (
              <div className="w-full max-w-[700px] mx-auto space-y-4">
                <div className="w-fit max-w-full mx-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden shadow-[var(--shadow-surface)]">
                  <img
                    src={compositeDataUrl}
                    alt="Studio 3.0 layer composition"
                    className="block max-w-full max-h-[52vh] h-auto object-contain"
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
                <div className="w-14 h-14 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-[var(--shadow-surface)] flex items-center justify-center mb-3">
                  <ImageIcon className="w-6 h-6 text-[var(--accent-text)]" />
                </div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  {studioModel === 'image_1_1_pro' ? `${IMAGE_PRO_MODEL_NAME} · ${STUDIO_BRAND_NAME}` : `${STUDIO_BRAND_NAME} Image Creator`}
                </h2>
                <p className="text-sm text-[var(--text-muted)] max-w-sm mt-1">
                  Custom AI vector illustrations, 9 smooth atmospheric scene engines (space, ocean, city, aurora, abstract, botanical, interior), and non-destructive layer compositing.
                </p>
              </div>
            )}

            <div className="w-full max-w-[700px] mx-auto">
              <canvas ref={layerCanvasRef} className="hidden" aria-hidden="true" />
              <StudioLayersPanel
                layerState={layerState}
                onChangeState={setLayerState}
                onExportPng={() => void handleDownloadPng()}
              />
            </div>

            {gallery.length > 1 && (
              <div className="pt-2 border-t border-[var(--border-hairline)]">
                <p className="text-xs font-medium text-[var(--text-muted)] mb-2">Session creations</p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {gallery.map((art, i) => (
                    <button
                      key={`${art.title}-${i}`}
                      type="button"
                      onClick={() => setActiveArtwork(art)}
                      className={`w-16 h-16 rounded-lg overflow-hidden border shrink-0 bg-[var(--bg-surface)] ${
                        activeArtwork === art ? 'border-[var(--accent)]' : 'border-[var(--border-hairline)]'
                      }`}
                    >
                      <img
                        src={art.imageDataUrl || (art.svg ? svgToDataUrl(art.svg) : '')}
                        alt={art.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          {/* Video Controls */}
          <div className="w-full lg:w-[400px] border-b lg:border-b-0 lg:border-r border-[var(--border-hairline)] p-4 sm:p-5 space-y-4 lg:overflow-y-auto shrink-0">
            <div className="space-y-1.5">
              <label htmlFor="studio-video-prompt" className="text-xs font-semibold text-[var(--text-primary)]">
                Describe your motion video
              </label>
              <textarea
                id="studio-video-prompt"
                rows={3}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder="Example: A sleek launch teaser for Noesis v4.0 Nova (3.5 XP, Noesis 3.6, NCODE 2.0 Nova) highlighting 50-agent coding, Studio 3.0 layers, and Live Voice."
                className="w-full resize-none rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Theme</p>
              <div className="grid grid-cols-2 gap-1.5">
                {VIDEO_THEMES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setVideoTheme(t)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      videoTheme === t
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {VIDEO_THEME_META[t].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--text-primary)]">Aspect ratio</p>
              <div className="grid grid-cols-3 gap-1.5">
                {VIDEO_ASPECTS.map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    onClick={() => {
                      setVideoAspect(a.value);
                      setVideoUrl(null);
                    }}
                    className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                      videoAspect === a.value
                        ? 'border-[var(--accent)] bg-[var(--accent-tint)]/60 text-[var(--text-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {a.value}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setAmbientAudio((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {ambientAudio ? <Volume2 className="w-3.5 h-3.5 text-[var(--accent-text)]" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{ambientAudio ? 'Ambient synth ON' : 'Muted'}</span>
              </button>

              <button
                type="button"
                disabled={!videoPrompt.trim() || isPlanning}
                onClick={() => void handlePlanVideo()}
                className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-medium disabled:opacity-50"
              >
                {isPlanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>{plan ? 'Re-plan scenes' : 'Draft scenes'}</span>
              </button>
            </div>

            {activeArtwork && (
              <label className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <span>Blend latest artwork as backdrop</span>
                <input
                  type="checkbox"
                  checked={useArtworkBackdrop}
                  onChange={(e) => setUseArtworkBackdrop(e.target.checked)}
                  className="accent-[var(--accent)] w-4 h-4"
                />
              </label>
            )}

            {videoError && (
              <p role="alert" className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                {videoError}
              </p>
            )}

            {plan && (
              <div className="space-y-2.5 pt-2 border-t border-[var(--border-hairline)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{plan.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {plan.scenes.length} scenes · {plan.scenes.reduce((s, c) => s + Math.max(2, c.durationSec), 0)}s total
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addScene}
                    className="h-7 px-2 inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--text-primary)]"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add</span>
                  </button>
                </div>
                <div className="space-y-2">
                  {plan.scenes.map((scene, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] space-y-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={scene.heading}
                          onChange={(e) => updateScene(i, { heading: e.target.value })}
                          aria-label={`Scene ${i + 1} heading`}
                          className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[var(--text-primary)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => moveScene(i, -1)}
                          disabled={i === 0}
                          aria-label="Move scene up"
                          className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveScene(i, 1)}
                          disabled={i === plan.scenes.length - 1}
                          aria-label="Move scene down"
                          className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        {plan.scenes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteScene(i)}
                            aria-label="Delete scene"
                            className="p-0.5 text-[var(--text-muted)] hover:text-red-600"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={scene.caption}
                        onChange={(e) => updateScene(i, { caption: e.target.value })}
                        aria-label={`Scene ${i + 1} caption`}
                        className="w-full resize-none bg-transparent text-[11px] text-[var(--text-secondary)] focus:outline-none"
                      />
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span>Duration</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={2}
                            max={8}
                            step={1}
                            value={Math.max(2, Math.min(8, scene.durationSec))}
                            onChange={(e) => updateScene(i, { durationSec: Number(e.target.value) })}
                            className="w-20 accent-[var(--accent)]"
                          />
                          <span className="font-mono tabular-nums w-5 text-right">{scene.durationSec}s</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={isRendering}
                  onClick={() => void handleRenderVideo()}
                  className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--text-primary)] text-[var(--bg-surface)] text-xs font-medium disabled:opacity-50"
                >
                  {isRendering ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Rendering WebM ({renderProgress}%)…</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Render {videoDim.w}×{videoDim.h} .webm video</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Video Live Scrubber / Output */}
          <div className="flex-1 min-w-0 p-4 sm:p-6 flex flex-col items-center justify-center gap-4">
            {videoUrl ? (
              <div className="w-full max-w-[780px] space-y-3">
                <video
                  src={videoUrl}
                  controls
                  autoPlay
                  className="w-full max-h-[65vh] rounded-xl border border-[var(--border-hairline)] bg-black shadow-sm"
                />
                <div className="flex justify-between items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVideoUrl(null)}
                    className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    Back to editor preview
                  </button>
                  <a
                    href={videoUrl}
                    download="noesis-studio-2-video.webm"
                    className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-medium hover:bg-[var(--accent-hover)]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .webm</span>
                  </a>
                </div>
              </div>
            ) : plan ? (
              <div className="w-full max-w-[780px] space-y-3">
                <canvas
                  ref={previewCanvasRef}
                  width={videoDim.w}
                  height={videoDim.h}
                  className="w-full max-h-[60vh] object-contain mx-auto rounded-xl border border-[var(--border-hairline)] shadow-sm bg-[#0b0e13]"
                />
                <div className="flex items-center gap-3 px-1">
                  <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">Preview</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={scrubProgress}
                    onChange={(e) => setScrubProgress(Number(e.target.value))}
                    aria-label="Scrub video preview"
                    className="flex-1 accent-[var(--accent)]"
                  />
                  <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                    {Math.round(scrubProgress * 100)}%
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-center max-w-sm py-12">
                <div className="w-14 h-14 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center mx-auto mb-3">
                  <Film className="w-6 h-6 text-[var(--accent-text)]" />
                </div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Studio 3.0 Video Creator
                </h2>
                <p className="text-sm text-[var(--text-muted)] mt-1">
                  Draft a multi-scene storyboard with AI, pick themes and aspect ratios, scrub the live preview, and export animated WebM videos right in your browser.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
