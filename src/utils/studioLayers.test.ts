import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addLayer,
  buildAdjustmentFilterCss,
  createInitialLayerState,
  createLayerFromKind,
  deleteLayer,
  duplicateLayer,
  moveLayer,
  redoLayerState,
  undoLayerState,
  updateLayer,
} from './studioLayers.ts';

test('Studio 3.0 layer stack supports add, duplicate, reorder, lock, delete, and undo/redo', () => {
  let state = createInitialLayerState('data:image/png;base64,BASE');
  assert.equal(state.layers.length, 1);

  const textLayer = createLayerFromKind('text', 100);
  state = addLayer(state, textLayer);
  assert.equal(state.layers.length, 2);

  const frameLayer = createLayerFromKind('shape', 200);
  state = addLayer(state, frameLayer);
  assert.equal(state.layers.length, 3);

  state = moveLayer(state, textLayer.id, 'up');
  assert.equal(state.layers[2].id, textLayer.id);

  state = duplicateLayer(state, textLayer.id, 300);
  assert.equal(state.layers.length, 4);

  // Lock prevents update & delete
  state = updateLayer(state, textLayer.id, { locked: true });
  const lockedAttempt = deleteLayer(state, textLayer.id);
  assert.equal(lockedAttempt.layers.length, 4);

  // Undo & redo restore snapshots cleanly
  const undone = undoLayerState(state);
  assert.equal(undone.layers.find((l) => l.id === textLayer.id)?.locked, false);
  const redone = redoLayerState(undone);
  assert.equal(redone.layers.find((l) => l.id === textLayer.id)?.locked, true);
});

test('buildAdjustmentFilterCss combines visible adjustment layers and ignores hidden ones', () => {
  let state = createInitialLayerState();
  const adj = createLayerFromKind('adjustment', 1);
  state = addLayer(state, adj);
  const cssOn = buildAdjustmentFilterCss(state.layers);
  assert.ok(cssOn.includes('brightness('));
  assert.ok(cssOn.includes('contrast('));
  assert.ok(cssOn.includes('sepia('));

  state = updateLayer(state, adj.id, { visible: false });
  assert.equal(buildAdjustmentFilterCss(state.layers), 'brightness(1.00) contrast(1.00) saturate(1.00)');
});
