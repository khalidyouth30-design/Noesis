export type LayerKind =
  | 'base_image'
  | 'uploaded_image'
  | 'text'
  | 'shape'
  | 'vignette'
  | 'adjustment';

export type LayerBlendMode = 'source-over' | 'multiply' | 'screen' | 'overlay';

export interface StudioLayerAdjustments {
  brightness: number; // 50–150 (%)
  contrast: number; // 50–150 (%)
  saturation: number; // 0–200 (%)
  warmth: number; // -40–40 (sepia/hue tint proxy)
}

export interface StudioLayer {
  id: string;
  kind: LayerKind;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0–1
  blendMode: LayerBlendMode;
  // Image source (data URL or object URL for base/uploaded layers)
  imageSrc?: string;
  // Text properties
  text?: string;
  color?: string;
  fontSize?: number; // px relative to 1024 canvas
  x?: number; // 0–1 normalized center
  y?: number; // 0–1 normalized center
  // Shape properties
  shape?: 'rect' | 'circle' | 'frame';
  width?: number; // 0–1 normalized
  height?: number; // 0–1 normalized
  // Vignette intensity 0–1
  intensity?: number;
  // Non-destructive adjustments
  adjustments?: StudioLayerAdjustments;
}

export interface StudioLayerState {
  layers: StudioLayer[];
  selectedId: string | null;
  past: StudioLayer[][];
  future: StudioLayer[][];
}

export const STUDIO_LAYERS_STORAGE_KEY = 'noesis.studio.layers.v1';
export const MAX_STUDIO_LAYERS = 16;
const MAX_HISTORY = 20;

export const BLEND_MODE_OPTIONS: Array<{ value: LayerBlendMode; label: string }> = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
];

export function createBaseImageLayer(imageSrc: string, name = 'Generated Base'): StudioLayer {
  return {
    id: 'layer_base',
    kind: 'base_image',
    name,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'source-over',
    imageSrc,
  };
}

export function createInitialLayerState(baseImageSrc?: string): StudioLayerState {
  const layers = baseImageSrc ? [createBaseImageLayer(baseImageSrc)] : [];
  return {
    layers,
    selectedId: layers[0]?.id ?? null,
    past: [],
    future: [],
  };
}

function cloneLayers(layers: StudioLayer[]): StudioLayer[] {
  return layers.map((l) => ({
    ...l,
    adjustments: l.adjustments ? { ...l.adjustments } : undefined,
  }));
}

function withHistory(state: StudioLayerState, nextLayers: StudioLayer[], selectedId?: string | null): StudioLayerState {
  const past = [...state.past, cloneLayers(state.layers)].slice(-MAX_HISTORY);
  return {
    layers: nextLayers,
    selectedId: selectedId === undefined ? state.selectedId : selectedId,
    past,
    future: [],
  };
}

export function createLayerFromKind(kind: Exclude<LayerKind, 'base_image'>, seq = Date.now()): StudioLayer {
  const id = `layer_${kind}_${seq.toString(36)}`;
  switch (kind) {
    case 'text':
      return {
        id,
        kind,
        name: 'Text Overlay',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'source-over',
        text: 'Noesis Studio 3.0',
        color: '#ffffff',
        fontSize: 54,
        x: 0.5,
        y: 0.82,
      };
    case 'shape':
      return {
        id,
        kind,
        name: 'Frame Accent',
        visible: true,
        locked: false,
        opacity: 0.85,
        blendMode: 'source-over',
        shape: 'frame',
        color: '#2bb5a8',
        x: 0.5,
        y: 0.5,
        width: 0.88,
        height: 0.84,
      };
    case 'vignette':
      return {
        id,
        kind,
        name: 'Cinematic Vignette',
        visible: true,
        locked: false,
        opacity: 0.65,
        blendMode: 'multiply',
        intensity: 0.72,
      };
    case 'adjustment':
      return {
        id,
        kind,
        name: 'Color Grade',
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'source-over',
        adjustments: {
          brightness: 104,
          contrast: 108,
          saturation: 112,
          warmth: 6,
        },
      };
    case 'uploaded_image':
      return {
        id,
        kind,
        name: 'Overlay Image',
        visible: true,
        locked: false,
        opacity: 0.9,
        blendMode: 'source-over',
        x: 0.5,
        y: 0.5,
        width: 0.5,
        height: 0.5,
      };
  }
}

export function addLayer(state: StudioLayerState, layer: StudioLayer): StudioLayerState {
  if (state.layers.length >= MAX_STUDIO_LAYERS) return state;
  return withHistory(state, [...state.layers, layer], layer.id);
}

export function upsertBaseLayer(state: StudioLayerState, imageSrc: string): StudioLayerState {
  const idx = state.layers.findIndex((l) => l.kind === 'base_image');
  if (idx >= 0) {
    const next = cloneLayers(state.layers);
    next[idx] = { ...next[idx], imageSrc };
    return { ...state, layers: next, selectedId: state.selectedId ?? next[idx].id };
  }
  const base = createBaseImageLayer(imageSrc);
  return {
    ...state,
    layers: [base, ...state.layers],
    selectedId: state.selectedId ?? base.id,
  };
}

export function updateLayer(
  state: StudioLayerState,
  id: string,
  patch: Partial<StudioLayer>,
  recordHistory = true
): StudioLayerState {
  const idx = state.layers.findIndex((l) => l.id === id);
  if (idx < 0) return state;
  const target = state.layers[idx];
  if (target.locked && patch.locked === undefined && patch.visible === undefined) return state;

  const nextLayers = cloneLayers(state.layers);
  nextLayers[idx] = {
    ...target,
    ...patch,
    opacity:
      patch.opacity !== undefined
        ? Math.max(0, Math.min(1, Number(patch.opacity.toFixed(2))))
        : target.opacity,
    adjustments: patch.adjustments
      ? {
          brightness: Math.max(50, Math.min(150, patch.adjustments.brightness)),
          contrast: Math.max(50, Math.min(150, patch.adjustments.contrast)),
          saturation: Math.max(0, Math.min(200, patch.adjustments.saturation)),
          warmth: Math.max(-40, Math.min(40, patch.adjustments.warmth)),
        }
      : target.adjustments,
  };
  return recordHistory ? withHistory(state, nextLayers) : { ...state, layers: nextLayers };
}

export function deleteLayer(state: StudioLayerState, id: string): StudioLayerState {
  const target = state.layers.find((l) => l.id === id);
  if (!target || target.locked) return state;
  const nextLayers = state.layers.filter((l) => l.id !== id);
  const nextSelected =
    state.selectedId === id ? nextLayers[nextLayers.length - 1]?.id ?? null : state.selectedId;
  return withHistory(state, nextLayers, nextSelected);
}

export function duplicateLayer(state: StudioLayerState, id: string, seq = Date.now()): StudioLayerState {
  if (state.layers.length >= MAX_STUDIO_LAYERS) return state;
  const idx = state.layers.findIndex((l) => l.id === id);
  if (idx < 0) return state;
  const orig = state.layers[idx];
  const copy: StudioLayer = {
    ...orig,
    id: `${orig.kind}_copy_${seq.toString(36)}`,
    name: `${orig.name} Copy`.slice(0, 48),
    locked: false,
    x: orig.x !== undefined ? Math.min(0.95, orig.x + 0.04) : undefined,
    y: orig.y !== undefined ? Math.min(0.95, orig.y + 0.04) : undefined,
    adjustments: orig.adjustments ? { ...orig.adjustments } : undefined,
  };
  const nextLayers = [...state.layers.slice(0, idx + 1), copy, ...state.layers.slice(idx + 1)];
  return withHistory(state, nextLayers, copy.id);
}

export function moveLayer(state: StudioLayerState, id: string, direction: 'up' | 'down'): StudioLayerState {
  const idx = state.layers.findIndex((l) => l.id === id);
  if (idx < 0) return state;
  const swapIdx = direction === 'up' ? idx + 1 : idx - 1;
  if (swapIdx < 0 || swapIdx >= state.layers.length) return state;
  const nextLayers = cloneLayers(state.layers);
  const temp = nextLayers[idx];
  nextLayers[idx] = nextLayers[swapIdx];
  nextLayers[swapIdx] = temp;
  return withHistory(state, nextLayers);
}

export function undoLayerState(state: StudioLayerState): StudioLayerState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  const past = state.past.slice(0, -1);
  const future = [cloneLayers(state.layers), ...state.future].slice(0, MAX_HISTORY);
  return {
    layers: previous,
    selectedId: previous.some((l) => l.id === state.selectedId)
      ? state.selectedId
      : previous[previous.length - 1]?.id ?? null,
    past,
    future,
  };
}

export function redoLayerState(state: StudioLayerState): StudioLayerState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  const future = state.future.slice(1);
  const past = [...state.past, cloneLayers(state.layers)].slice(-MAX_HISTORY);
  return {
    layers: next,
    selectedId: next.some((l) => l.id === state.selectedId)
      ? state.selectedId
      : next[next.length - 1]?.id ?? null,
    past,
    future,
  };
}

/**
 * Computes combined CSS filter string from all visible adjustment layers.
 */
export function buildAdjustmentFilterCss(layers: StudioLayer[]): string {
  let brightness = 1;
  let contrast = 1;
  let saturation = 1;
  let sepia = 0;
  let hue = 0;

  for (const layer of layers) {
    if (!layer.visible || layer.kind !== 'adjustment' || !layer.adjustments) continue;
    const w = layer.opacity;
    brightness *= 1 + ((layer.adjustments.brightness / 100) - 1) * w;
    contrast *= 1 + ((layer.adjustments.contrast / 100) - 1) * w;
    saturation *= 1 + ((layer.adjustments.saturation / 100) - 1) * w;
    if (layer.adjustments.warmth >= 0) {
      sepia += (layer.adjustments.warmth / 100) * 0.75 * w;
    } else {
      hue += layer.adjustments.warmth * 0.45 * w;
    }
  }

  const parts = [
    `brightness(${brightness.toFixed(2)})`,
    `contrast(${contrast.toFixed(2)})`,
    `saturate(${saturation.toFixed(2)})`,
  ];
  if (sepia > 0.01) parts.push(`sepia(${Math.min(0.8, sepia).toFixed(2)})`);
  if (Math.abs(hue) > 0.5) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`);
  return parts.join(' ');
}
