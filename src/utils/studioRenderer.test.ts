import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluatePixelBuffer,
  hashPromptSeed,
  inferHeroSubjectFromPrompt,
  inferPaletteMoodFromPrompt,
  inferSceneTypeFromPrompt,
  normalizeStudioArtSpec,
  refineSpecFromCritique,
} from './studioRenderer.ts';

test('inferHeroSubjectFromPrompt detects architectural and sci-fi focal subjects', () => {
  assert.equal(inferHeroSubjectFromPrompt('A serene glass observatory overlooking misty mountains'), 'observatory');
  assert.equal(inferHeroSubjectFromPrompt('Futuristic neon city skyline in the rain'), 'skyline');
  assert.equal(inferHeroSubjectFromPrompt('Luminous crystal prism floating over ocean'), 'crystal');
  assert.equal(inferHeroSubjectFromPrompt('Cozy glowing treehouse library in a forest'), 'cabin');
  assert.equal(inferHeroSubjectFromPrompt('Calm sunrise over rolling hills'), 'none');
});

test('normalizeStudioArtSpec enforces valid hex colors, celestial bounds, and deterministic seeds', () => {
  const spec = normalizeStudioArtSpec(
    {
      title: 'Twilight Observatory',
      palette: { skyTop: 'not-a-color', accent: '#38bdf8' },
      celestial: { type: 'moon', x: 5, y: -2, size: 9 },
    },
    {
      prompt: 'Twilight glass observatory over reflective lake with pines',
      style: 'cinematic',
      paletteMood: 'oceanic',
      aspectRatio: '16:9',
    }
  );
  assert.equal(spec.title, 'Twilight Observatory');
  assert.equal(spec.heroSubject, 'observatory');
  assert.match(spec.palette.skyTop, /^#[0-9a-fA-F]{6}$/);
  assert.equal(spec.palette.accent, '#38bdf8');
  assert.ok(spec.celestial.x >= 0.14 && spec.celestial.x <= 0.86);
  assert.ok(spec.celestial.y >= 0.14 && spec.celestial.y <= 0.52);
  assert.ok(spec.celestial.size >= 0.045 && spec.celestial.size <= 0.16);
  assert.equal(spec.hasWater, true);
  assert.equal(spec.hasForest, true);
  assert.equal(spec.seed, hashPromptSeed('Twilight glass observatory over reflective lake with pinescinematic'));
});

test('evaluatePixelBuffer flags flat dark image and refineSpecFromCritique adjusts spec', () => {
  const baseSpec = normalizeStudioArtSpec(
    {},
    { prompt: 'Mountain lake sunrise', style: 'cinematic', paletteMood: 'sunset', aspectRatio: '16:9' }
  );
  const w = 16;
  const h = 16;
  const flatDark = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < flatDark.length; i += 4) {
    flatDark[i] = 5;
    flatDark[i + 1] = 5;
    flatDark[i + 2] = 6;
    flatDark[i + 3] = 255;
  }
  const poorCritique = evaluatePixelBuffer(flatDark, w, h, baseSpec);
  assert.ok(poorCritique.mistakes.length > 0);
  assert.ok(poorCritique.score < 85);

  const refined = refineSpecFromCritique(baseSpec, poorCritique, 2);
  assert.notEqual(refined.seed, baseSpec.seed);
  assert.match(refined.palette.skyTop, /^#[0-9a-fA-F]{6}$/);
});

test('photorealistic mode normalizes cleanly and flags flat blocky gradient bands', () => {
  const spec = normalizeStudioArtSpec(
    { title: 'Alpine Dusk' },
    {
      prompt: 'Serene mountain lake observatory at sunset',
      style: 'photorealistic',
      paletteMood: 'sunset',
      aspectRatio: '16:9',
    }
  );
  assert.equal(spec.style, 'photorealistic');
  assert.equal(spec.heroSubject, 'observatory');
  assert.equal(spec.hasWater, true);

  // Two flat contrasting bands: high contrastStdDev (>28) but ultra-low edgeEnergy (<5)
  const w = 32;
  const h = 32;
  const banded = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const val = y < h / 2 ? 175 : 55;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      banded[idx] = val;
      banded[idx + 1] = val;
      banded[idx + 2] = val;
      banded[idx + 3] = 255;
    }
  }
  const critique = evaluatePixelBuffer(banded, w, h, spec);
  assert.ok(critique.mistakes.some((m) => m.toLowerCase().includes('blocky')));
});

test('inferSceneTypeFromPrompt routes prompts to diverse engines instead of defaulting to sunset landscapes', () => {
  assert.equal(inferSceneTypeFromPrompt('Ringed gas giant and teal nebula in deep space'), 'deep_space');
  assert.equal(inferSceneTypeFromPrompt('Glowing bioluminescent jellyfish over a coral reef underwater'), 'ocean_underwater');
  assert.equal(inferSceneTypeFromPrompt('Rainy neon Tokyo skyline at night'), 'city_night');
  assert.equal(inferSceneTypeFromPrompt('Silky abstract glass waves wallpaper'), 'abstract_fluid');
  assert.equal(inferSceneTypeFromPrompt('Lush botanical monstera leaves in a greenhouse'), 'botanical');
  assert.equal(inferSceneTypeFromPrompt('Emerald aurora borealis over an arctic glacier'), 'arctic_aurora');
  assert.equal(inferSceneTypeFromPrompt('Cozy living room interior with armchair and window'), 'cozy_interior');
  assert.equal(inferSceneTypeFromPrompt('Orange tabby cat sitting near a teacup'), 'custom_svg');
  assert.equal(inferSceneTypeFromPrompt('Sleek red sports car'), 'custom_svg');
  assert.equal(inferSceneTypeFromPrompt('Steaming bowl of ramen with chopsticks'), 'custom_svg');
  assert.equal(inferSceneTypeFromPrompt('Modern geometric poster', 'editorial'), 'minimal_emblem');
  assert.equal(inferSceneTypeFromPrompt('Misty alpine mountain lake at sunrise'), 'landscape');
});

test('inferPaletteMoodFromPrompt never forces sunset on non-sunset subjects', () => {
  assert.equal(inferPaletteMoodFromPrompt('Bioluminescent jellyfish underwater', 'ocean_underwater'), 'oceanic');
  assert.equal(inferPaletteMoodFromPrompt('Deep space galaxy with ringed planet', 'deep_space'), 'obsidian');
  assert.equal(inferPaletteMoodFromPrompt('Emerald botanical monstera garden', 'botanical'), 'emerald');
  assert.equal(inferPaletteMoodFromPrompt('Minimal monochrome ink poster'), 'monochrome');
  assert.equal(inferPaletteMoodFromPrompt('Desert canyon at golden sunset'), 'sunset');
  assert.notEqual(inferPaletteMoodFromPrompt('Abstract calm waves'), 'sunset');

  const autoSpec = normalizeStudioArtSpec(
    {},
    { prompt: 'Calm silky abstract glass waves', style: 'cinematic', paletteMood: 'auto', aspectRatio: '16:9' }
  );
  assert.equal(autoSpec.sceneType, 'abstract_fluid');
  assert.notEqual(autoSpec.skyMood, 'golden');
});

test('refineSpecFromCritique does not inject forest or aurora into non-landscape scenes', () => {
  const underwater = normalizeStudioArtSpec(
    { hasForest: false, hasAurora: false },
    {
      prompt: 'Bioluminescent jellyfish underwater',
      style: 'cinematic',
      paletteMood: 'oceanic',
      aspectRatio: '16:9',
      sceneType: 'ocean_underwater',
    }
  );
  const w = 16;
  const h = 16;
  const flatDark = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < flatDark.length; i += 4) {
    flatDark[i] = 8;
    flatDark[i + 1] = 20;
    flatDark[i + 2] = 30;
    flatDark[i + 3] = 255;
  }
  const critique = evaluatePixelBuffer(flatDark, w, h, underwater);
  const refined = refineSpecFromCritique(underwater, critique, 3);
  assert.equal(refined.sceneType, 'ocean_underwater');
  assert.equal(refined.hasForest, false);
  assert.equal(refined.hasAurora, false);
});

