import { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Lock,
  Redo2,
  SlidersHorizontal,
  Square,
  SunMedium,
  Trash2,
  Type,
  Undo2,
  Unlock,
} from 'lucide-react';
import {
  BLEND_MODE_OPTIONS,
  addLayer,
  createLayerFromKind,
  deleteLayer,
  duplicateLayer,
  moveLayer,
  redoLayerState,
  undoLayerState,
  updateLayer,
  type LayerBlendMode,
  type StudioLayer,
  type StudioLayerState,
} from '../utils/studioLayers';

interface StudioLayersPanelProps {
  layerState: StudioLayerState;
  onChangeState: (next: StudioLayerState) => void;
  onExportPng: () => void;
}

export function StudioLayersPanel({
  layerState,
  onChangeState,
  onExportPng,
}: StudioLayersPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedLayer =
    layerState.layers.find((l) => l.id === layerState.selectedId) || null;

  // Display top-most layer first in stack UI
  const displayOrder = [...layerState.layers].reverse();

  const handleUploadOverlay = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const layer = createLayerFromKind('uploaded_image');
        layer.name = file.name.slice(0, 26);
        layer.imageSrc = reader.result;
        onChangeState(addLayer(layerState, layer));
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const renderLayerIcon = (kind: StudioLayer['kind']) => {
    switch (kind) {
      case 'text':
        return <Type className="w-3.5 h-3.5 shrink-0" />;
      case 'shape':
        return <Square className="w-3.5 h-3.5 shrink-0" />;
      case 'vignette':
        return <SunMedium className="w-3.5 h-3.5 shrink-0" />;
      case 'adjustment':
        return <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />;
      default:
        return <ImagePlus className="w-3.5 h-3.5 shrink-0" />;
    }
  };

  return (
    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Layers className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Studio 3.0 Layers</span>
          <span className="font-mono font-normal text-[var(--text-muted)] tabular-nums">
            · {layerState.layers.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={layerState.past.length === 0}
            onClick={() => onChangeState(undoLayerState(layerState))}
            aria-label="Undo layer change"
            className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={layerState.future.length === 0}
            onClick={() => onChangeState(redoLayerState(layerState))}
            aria-label="Redo layer change"
            className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onExportPng}
            disabled={layerState.layers.length === 0}
            className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-medium hover:bg-[var(--accent-hover)] disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            <span>Export PNG</span>
          </button>
        </div>
      </div>

      {/* Add Layer toolbar */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChangeState(addLayer(layerState, createLayerFromKind('text')))}
          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-[11px] font-medium text-[var(--text-primary)]"
        >
          <Type className="w-3 h-3" />
          <span>Text</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeState(addLayer(layerState, createLayerFromKind('shape')))}
          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-[11px] font-medium text-[var(--text-primary)]"
        >
          <Square className="w-3 h-3" />
          <span>Frame</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeState(addLayer(layerState, createLayerFromKind('vignette')))}
          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-[11px] font-medium text-[var(--text-primary)]"
        >
          <SunMedium className="w-3 h-3" />
          <span>Vignette</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeState(addLayer(layerState, createLayerFromKind('adjustment')))}
          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-[11px] font-medium text-[var(--text-primary)]"
        >
          <SlidersHorizontal className="w-3 h-3" />
          <span>Grade</span>
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="h-7 px-2.5 inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] text-[11px] font-medium text-[var(--text-primary)]"
        >
          <ImagePlus className="w-3 h-3" />
          <span>Photo</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadOverlay}
          className="hidden"
        />
      </div>

      {/* Stack list */}
      {displayOrder.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] text-center py-4">
          Generate an image or add a layer above to start composing.
        </p>
      ) : (
        <div className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] max-h-48 overflow-y-auto">
          {displayOrder.map((layer) => {
            const isSelected = layer.id === layerState.selectedId;
            return (
              <div
                key={layer.id}
                onClick={() => onChangeState({ ...layerState, selectedId: layer.id })}
                className={`px-2.5 py-1.5 flex items-center gap-2 text-xs cursor-pointer transition-colors ${
                  isSelected ? 'bg-[var(--accent-tint)]/70 text-[var(--text-primary)]' : 'hover:bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)]'
                }`}
              >
                {renderLayerIcon(layer.kind)}
                <span className={`flex-1 min-w-0 truncate ${!layer.visible ? 'opacity-45 line-through' : ''}`}>
                  {layer.name}
                </span>
                <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums shrink-0">
                  {Math.round(layer.opacity * 100)}%
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeState(updateLayer(layerState, layer.id, { visible: !layer.visible }));
                  }}
                  aria-label={layer.visible ? `Hide ${layer.name}` : `Show ${layer.name}`}
                  className="p-0.5 hover:text-[var(--text-primary)]"
                >
                  {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-55" />}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeState(updateLayer(layerState, layer.id, { locked: !layer.locked }));
                  }}
                  aria-label={layer.locked ? `Unlock ${layer.name}` : `Lock ${layer.name}`}
                  className="p-0.5 hover:text-[var(--text-primary)]"
                >
                  {layer.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 opacity-55" />}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected layer inspector */}
      {selectedLayer && (
        <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-[var(--text-primary)] truncate">
              {selectedLayer.name}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onChangeState(moveLayer(layerState, selectedLayer.id, 'up'))}
                aria-label="Move layer up"
                className="p-1 rounded border border-[var(--border-hairline)] hover:border-[var(--accent)]"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onChangeState(moveLayer(layerState, selectedLayer.id, 'down'))}
                aria-label="Move layer down"
                className="p-1 rounded border border-[var(--border-hairline)] hover:border-[var(--accent)]"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onChangeState(duplicateLayer(layerState, selectedLayer.id))}
                aria-label="Duplicate layer"
                className="p-1 rounded border border-[var(--border-hairline)] hover:border-[var(--accent)]"
              >
                <Copy className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={selectedLayer.locked}
                onClick={() => onChangeState(deleteLayer(layerState, selectedLayer.id))}
                aria-label="Delete layer"
                className="p-1 rounded border border-[var(--border-hairline)] hover:text-red-600 disabled:opacity-35"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-muted)] flex justify-between tabular-nums">
                <span>Opacity</span>
                <span>{Math.round(selectedLayer.opacity * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(selectedLayer.opacity * 100)}
                disabled={selectedLayer.locked}
                onChange={(e) =>
                  onChangeState(
                    updateLayer(layerState, selectedLayer.id, { opacity: Number(e.target.value) / 100 }, false)
                  )
                }
                className="w-full accent-[var(--accent)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--text-muted)] block">Blend mode</span>
              <select
                value={selectedLayer.blendMode}
                disabled={selectedLayer.locked}
                onChange={(e) =>
                  onChangeState(
                    updateLayer(layerState, selectedLayer.id, { blendMode: e.target.value as LayerBlendMode })
                  )
                }
                className="w-full h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)]"
              >
                {BLEND_MODE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedLayer.kind === 'text' && (
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <input
                type="text"
                value={selectedLayer.text || ''}
                disabled={selectedLayer.locked}
                onChange={(e) =>
                  onChangeState(updateLayer(layerState, selectedLayer.id, { text: e.target.value }, false))
                }
                placeholder="Overlay text…"
                className="h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              />
              <input
                type="color"
                value={selectedLayer.color || '#ffffff'}
                disabled={selectedLayer.locked}
                onChange={(e) =>
                  onChangeState(updateLayer(layerState, selectedLayer.id, { color: e.target.value }, false))
                }
                aria-label="Text layer color"
                className="w-8 h-7 rounded border border-[var(--border-hairline)] bg-transparent cursor-pointer"
              />
            </div>
          )}

          {selectedLayer.kind === 'shape' && (
            <div className="flex items-center justify-between gap-2">
              <select
                value={selectedLayer.shape || 'frame'}
                disabled={selectedLayer.locked}
                onChange={(e) =>
                  onChangeState(
                    updateLayer(layerState, selectedLayer.id, { shape: e.target.value as 'rect' | 'circle' | 'frame' })
                  )
                }
                className="h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-xs text-[var(--text-primary)]"
              >
                <option value="frame">Border frame</option>
                <option value="rect">Rectangle</option>
                <option value="circle">Circle</option>
              </select>
              <input
                type="color"
                value={selectedLayer.color || '#2bb5a8'}
                disabled={selectedLayer.locked}
                onChange={(e) =>
                  onChangeState(updateLayer(layerState, selectedLayer.id, { color: e.target.value }, false))
                }
                aria-label="Shape color"
                className="w-8 h-7 rounded border border-[var(--border-hairline)] bg-transparent cursor-pointer"
              />
            </div>
          )}

          {selectedLayer.kind === 'adjustment' && selectedLayer.adjustments && (
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {(['brightness', 'contrast', 'saturation', 'warmth'] as const).map((key) => {
                const adj = selectedLayer.adjustments!;
                const min = key === 'warmth' ? -40 : key === 'saturation' ? 0 : 50;
                const max = key === 'warmth' ? 40 : key === 'saturation' ? 200 : 150;
                return (
                  <label key={key} className="space-y-0.5">
                    <span className="text-[10.5px] text-[var(--text-muted)] flex justify-between capitalize tabular-nums">
                      <span>{key}</span>
                      <span>{adj[key]}</span>
                    </span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      value={adj[key]}
                      disabled={selectedLayer.locked}
                      onChange={(e) =>
                        onChangeState(
                          updateLayer(
                            layerState,
                            selectedLayer.id,
                            { adjustments: { ...adj, [key]: Number(e.target.value) } },
                            false
                          )
                        )
                      }
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
