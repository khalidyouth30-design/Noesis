import type { ImageAspectRatio, ImagePaletteMood, ImageStyle } from '../types';

export type StudioHeroSubject =
  | 'observatory'
  | 'lighthouse'
  | 'temple'
  | 'skyline'
  | 'monolith'
  | 'crystal'
  | 'rocket'
  | 'cabin'
  | 'planet'
  | 'bridge'
  | 'none';

export type StudioSkyMood = 'twilight' | 'golden' | 'night' | 'dawn' | 'mist' | 'neon' | 'daylight';

export type StudioSceneType =
  | 'landscape'
  | 'deep_space'
  | 'ocean_underwater'
  | 'city_night'
  | 'abstract_fluid'
  | 'botanical'
  | 'arctic_aurora'
  | 'cozy_interior'
  | 'minimal_emblem'
  | 'custom_svg';

export const ALL_STUDIO_SCENE_TYPES: StudioSceneType[] = [
  'custom_svg',
  'deep_space',
  'ocean_underwater',
  'city_night',
  'abstract_fluid',
  'botanical',
  'arctic_aurora',
  'cozy_interior',
  'minimal_emblem',
  'landscape',
];

export const STUDIO_SCENE_META: Record<StudioSceneType | 'auto', { label: string; hint: string }> = {
  auto: { label: 'Auto Match', hint: 'Picks the best engine or custom AI vector illustration for your prompt.' },
  custom_svg: { label: 'AI Vector', hint: 'Custom multi-layered smooth SVG artwork drawn for any subject.' },
  deep_space: { label: 'Deep Space', hint: 'Nebula clouds, starfields, ringed planets, and comets.' },
  ocean_underwater: { label: 'Underwater', hint: 'Caustic light shafts, coral reefs, kelp, and jellyfish.' },
  city_night: { label: 'City Night', hint: 'Rainy neon skyline with glass towers and wet reflections.' },
  abstract_fluid: { label: 'Abstract', hint: 'Silky fluid gradient waves and frosted glass orbs.' },
  botanical: { label: 'Botanical', hint: 'Lush overlapping leaves, canopy rays, and sunlit bokeh.' },
  arctic_aurora: { label: 'Aurora', hint: 'Emerald and violet polar aurora over glacial reflections.' },
  cozy_interior: { label: 'Interior', hint: 'Warm architectural room with arched window and lamp light.' },
  minimal_emblem: { label: 'Poster', hint: 'Clean Swiss-inspired geometric poster and emblem layout.' },
  landscape: { label: 'Landscape', hint: 'Smooth alpine horizons, clouds, mist, and water.' },
};

export interface StudioArtSpec {
  title: string;
  description: string;
  style: ImageStyle;
  paletteMood: ImagePaletteMood;
  skyMood: StudioSkyMood;
  sceneType?: StudioSceneType;
  aspectRatio: ImageAspectRatio;
  heroSubject: StudioHeroSubject;
  palette: {
    skyTop: string;
    skyMid: string;
    skyHorizon: string;
    sunColor: string;
    sunGlow: string;
    farRidge: string;
    midRidge: string;
    nearRidge: string;
    accent: string;
    highlight: string;
  };
  celestial: {
    type: 'sun' | 'moon' | 'crescent' | 'ringed_planet' | 'none';
    x: number; // 0..1
    y: number; // 0..1
    size: number; // 0.04..0.18
  };
  hasWater: boolean;
  hasForest: boolean;
  hasAurora: boolean;
  hasStars: boolean;
  hasClouds: boolean;
  hasBirds: boolean;
  hasFireflies: boolean;
  hasMist: boolean;
  posterLabel?: string;
  posterSubtitle?: string;
  seed: number;
}

const VALID_HEROES: StudioHeroSubject[] = [
  'observatory',
  'lighthouse',
  'temple',
  'skyline',
  'monolith',
  'crystal',
  'rocket',
  'cabin',
  'planet',
  'bridge',
  'none',
];

const VALID_SKY: StudioSkyMood[] = ['twilight', 'golden', 'night', 'dawn', 'mist', 'neon', 'daylight'];

const VALID_CELESTIAL = ['sun', 'moon', 'crescent', 'ringed_planet', 'none'] as const;

const VALID_SCENES: StudioSceneType[] = [
  'landscape',
  'deep_space',
  'ocean_underwater',
  'city_night',
  'abstract_fluid',
  'botanical',
  'arctic_aurora',
  'cozy_interior',
  'minimal_emblem',
  'custom_svg',
];

export const PALETTE_PRESETS: Record<ImagePaletteMood, StudioArtSpec['palette']> = {
  auto: {
    skyTop: '#0d1b2a',
    skyMid: '#1b3a4b',
    skyHorizon: '#427f8c',
    sunColor: '#e8f7fa',
    sunGlow: '#78cad2',
    farRidge: '#254e63',
    midRidge: '#173446',
    nearRidge: '#0c1f2c',
    accent: '#48cae4',
    highlight: '#b8f2e6',
  },
  sunset: {
    skyTop: '#1b1433',
    skyMid: '#6e2c52',
    skyHorizon: '#f28c5e',
    sunColor: '#fff4d6',
    sunGlow: '#ff9b54',
    farRidge: '#4f294d',
    midRidge: '#331c38',
    nearRidge: '#1b1024',
    accent: '#ffb36b',
    highlight: '#ffe4b5',
  },
  oceanic: {
    skyTop: '#081826',
    skyMid: '#133b5c',
    skyHorizon: '#3c8d99',
    sunColor: '#e8fcff',
    sunGlow: '#5ce1e6',
    farRidge: '#1c4d69',
    midRidge: '#123449',
    nearRidge: '#091f2e',
    accent: '#5ce1e6',
    highlight: '#d6fff6',
  },
  obsidian: {
    skyTop: '#070811',
    skyMid: '#16162e',
    skyHorizon: '#382252',
    sunColor: '#ffd4fb',
    sunGlow: '#ff4fd8',
    farRidge: '#1c1836',
    midRidge: '#120f24',
    nearRidge: '#080712',
    accent: '#00f0ff',
    highlight: '#ff4fd8',
  },
  emerald: {
    skyTop: '#0a1f1c',
    skyMid: '#184239',
    skyHorizon: '#63a38d',
    sunColor: '#f6ffe8',
    sunGlow: '#c9e2a4',
    farRidge: '#245247',
    midRidge: '#173830',
    nearRidge: '#0b201b',
    accent: '#90e0be',
    highlight: '#f5dca4',
  },
  monochrome: {
    skyTop: '#0f1318',
    skyMid: '#2a313b',
    skyHorizon: '#8592a1',
    sunColor: '#f8fafc',
    sunGlow: '#cbd5e1',
    farRidge: '#46505e',
    midRidge: '#2c333d',
    nearRidge: '#14181f',
    accent: '#38bdf8',
    highlight: '#f1f5f9',
  },
};

function safeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function hashPromptSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0) % 1000000;
}

export function inferHeroSubjectFromPrompt(prompt: string): StudioHeroSubject {
  const p = (prompt || '').toLowerCase();
  if (/observatory|telescope|dome/.test(p)) return 'observatory';
  if (/lighthouse|beacon|coast/.test(p)) return 'lighthouse';
  if (/temple|shrine|pagoda|castle|palace|cathedral|tower/.test(p)) return 'temple';
  if (/city|skyline|cyberpunk|neon street|metropolis|skyscraper/.test(p)) return 'skyline';
  if (/crystal|gem|prism|brain|diamond/.test(p)) return 'crystal';
  if (/rocket|spacecraft|spaceship|shuttle|launch/.test(p)) return 'rocket';
  if (/cabin|treehouse|house|cottage|library|lantern/.test(p)) return 'cabin';
  if (/planet|saturn|cosmos|nebula|galaxy|space/.test(p)) return 'planet';
  if (/bridge|arch|viaduct/.test(p)) return 'bridge';
  if (/monolith|portal|ruin|obelisk/.test(p)) return 'monolith';
  return 'none';
}

export function inferSceneTypeFromPrompt(prompt: string, style?: ImageStyle): StudioSceneType {
  const p = (prompt || '').toLowerCase();
  if (style === 'cyber' && /city|street|skyline|alley|tokyo|neon|rain|building/.test(p)) {
    return 'city_night';
  }
  if (/underwater|jellyfish|coral|reef|kelp|submarine|whale|dolphin|shark|octopus|deep sea|ocean floor|aquarium|fish/.test(p)) {
    return 'ocean_underwater';
  }
  if (/nebula|galaxy|cosmos|deep space|ringed planet|saturn|jupiter|comet|asteroid|black hole|astronaut|starfield|outer space|supernova|milky way/.test(p)) {
    return 'deep_space';
  }
  if (/aurora|northern lights|polar|arctic|glacier|iceberg|borealis/.test(p)) {
    return 'arctic_aurora';
  }
  if (/abstract|fluid|liquid|wave|marble|glass orb|gradient|wallpaper|mesh|ribbon|minimal wave|swirl|silk/.test(p)) {
    return 'abstract_fluid';
  }
  if (/city|skyline|cyberpunk|neon street|metropolis|downtown|skyscraper|tokyo|alley|rainy street/.test(p)) {
    return 'city_night';
  }
  if (/botanical|monstera|fern|leaf|leaves|jungle|garden|conservatory|greenhouse|foliage|plant|flora|canopy/.test(p)) {
    return 'botanical';
  }
  if (/room|interior|bedroom|living room|studio desk|cafe|coffee shop|armchair|window|cozy|apartment|bookshelf|library/.test(p) && !/treehouse/.test(p)) {
    return 'cozy_interior';
  }
  // Specific tangible subjects (people, animals, objects, food, vehicles, logos, dragons, etc.)
  // get routed to AI custom SVG vector illustration instead of a generic mountain/sunset!
  if (
    /\b(cat|kitten|dog|puppy|fox|wolf|bird|owl|eagle|bear|tiger|lion|deer|whale|butterfly|dragon|phoenix|unicorn|character|person|woman|man|girl|boy|portrait|face|astronaut|robot|android|mech|car|sports car|motorcycle|train|bicycle|guitar|piano|camera|coffee|tea|cup|cake|pizza|burger|ramen|sushi|food|fruit|flower|rose|lotus|tulip|mushroom|sneaker|shoe|watch|logo|icon|badge|emblem|mascot|skull|crown|sword|shield|book|potion|bottle|lamp|chair|rocket|spaceship|ufo|airplane|ship|boat|balloon)\b/.test(
      p
    )
  ) {
    return 'custom_svg';
  }
  if (style === 'geometric' || style === 'editorial' || style === 'minimal') {
    return 'minimal_emblem';
  }
  if (/mountain|ridge|valley|hill|lake|sunset|sunrise|dawn|dusk|desert|dune|canyon|cliff|lighthouse|observatory|temple|shrine|cabin|treehouse|island|beach|coast|volcano|meadow|waterfall/.test(p)) {
    return 'landscape';
  }
  return 'abstract_fluid';
}

export function inferPaletteMoodFromPrompt(prompt: string, sceneType?: StudioSceneType): ImagePaletteMood {
  const p = (prompt || '').toLowerCase();
  if (/sunset|sunrise|golden hour|dusk|dawn|amber|coral|peach|lava|volcano|fire|autumn|fall|desert|mars|warm orange/.test(p)) {
    return 'sunset';
  }
  if (/underwater|ocean|sea|water|coral|reef|ice|arctic|glacier|aqua|turquoise|teal|rain|mist|blue|cobalt|cyan|lagoon/.test(p)) {
    return 'oceanic';
  }
  if (/forest|emerald|jungle|plant|leaf|botanical|moss|sage|garden|meadow|green|jade|nature|bamboo|fern/.test(p)) {
    return 'emerald';
  }
  if (/monochrome|black and white|grayscale|graphite|minimal|silver|slate|sketch|ink|foggy/.test(p)) {
    return 'monochrome';
  }
  if (/space|galaxy|nebula|cosmos|night|cyber|neon|obsidian|purple|violet|midnight|dark|city/.test(p)) {
    return 'obsidian';
  }
  if (sceneType === 'deep_space' || sceneType === 'city_night') return 'obsidian';
  if (sceneType === 'ocean_underwater' || sceneType === 'arctic_aurora') return 'oceanic';
  if (sceneType === 'botanical') return 'emerald';
  return 'auto';
}

export function normalizeStudioArtSpec(
  raw: Record<string, unknown>,
  defaults: {
    prompt: string;
    style: ImageStyle;
    paletteMood: ImagePaletteMood;
    aspectRatio: ImageAspectRatio;
    sceneType?: StudioSceneType;
  }
): StudioArtSpec {
  const sceneCandidate = String(raw.sceneType || defaults.sceneType || '');
  const inferredScene = inferSceneTypeFromPrompt(defaults.prompt, defaults.style);
  const sceneType: StudioSceneType = VALID_SCENES.includes(sceneCandidate as StudioSceneType)
    ? (sceneCandidate as StudioSceneType)
    : inferredScene === 'custom_svg'
      ? 'abstract_fluid'
      : inferredScene;

  const effectiveMood: ImagePaletteMood =
    defaults.paletteMood === 'auto'
      ? inferPaletteMoodFromPrompt(defaults.prompt, sceneType)
      : defaults.paletteMood;
  const preset = PALETTE_PRESETS[effectiveMood] || PALETTE_PRESETS.auto;
  const rawPal = (raw.palette && typeof raw.palette === 'object' ? raw.palette : {}) as Record<string, unknown>;
  const rawCel = (raw.celestial && typeof raw.celestial === 'object' ? raw.celestial : {}) as Record<string, unknown>;
  const heroCandidate = String(raw.heroSubject || '');
  const inferred = inferHeroSubjectFromPrompt(defaults.prompt);
  const heroSubject: StudioHeroSubject = VALID_HEROES.includes(heroCandidate as StudioHeroSubject)
    ? (heroCandidate as StudioHeroSubject)
    : inferred;

  const skyCandidate = String(raw.skyMood || '');
  const skyMood: StudioSkyMood = VALID_SKY.includes(skyCandidate as StudioSkyMood)
    ? (skyCandidate as StudioSkyMood)
    : effectiveMood === 'sunset'
      ? 'golden'
      : effectiveMood === 'obsidian'
        ? 'night'
        : effectiveMood === 'oceanic'
          ? 'mist'
          : effectiveMood === 'emerald'
            ? 'daylight'
            : 'twilight';

  const celType = VALID_CELESTIAL.includes(rawCel.type as (typeof VALID_CELESTIAL)[number])
    ? (rawCel.type as (typeof VALID_CELESTIAL)[number])
    : sceneType === 'deep_space'
      ? 'ringed_planet'
      : skyMood === 'golden' || skyMood === 'dawn'
        ? 'sun'
        : 'moon';

  const seed =
    typeof raw.seed === 'number' && Number.isFinite(raw.seed)
      ? Math.abs(Math.floor(raw.seed)) % 1000000
      : hashPromptSeed(defaults.prompt + defaults.style);

  return {
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 72) : 'Studio 3.0 Artwork',
    description:
      typeof raw.description === 'string' && raw.description.trim()
        ? raw.description.trim().slice(0, 220)
        : defaults.prompt.slice(0, 200),
    style: defaults.style,
    paletteMood: defaults.paletteMood,
    skyMood,
    sceneType,
    aspectRatio: defaults.aspectRatio,
    heroSubject: heroSubject === 'none' && inferred !== 'none' ? inferred : heroSubject,
    palette: {
      skyTop: safeHex(rawPal.skyTop, preset.skyTop),
      skyMid: safeHex(rawPal.skyMid, preset.skyMid),
      skyHorizon: safeHex(rawPal.skyHorizon, preset.skyHorizon),
      sunColor: safeHex(rawPal.sunColor, preset.sunColor),
      sunGlow: safeHex(rawPal.sunGlow, preset.sunGlow),
      farRidge: safeHex(rawPal.farRidge, preset.farRidge),
      midRidge: safeHex(rawPal.midRidge, preset.midRidge),
      nearRidge: safeHex(rawPal.nearRidge, preset.nearRidge),
      accent: safeHex(rawPal.accent, preset.accent),
      highlight: safeHex(rawPal.highlight, preset.highlight),
    },
    celestial: {
      type: celType,
      x: clamp(typeof rawCel.x === 'number' ? rawCel.x : 0.68, 0.14, 0.86),
      y: clamp(typeof rawCel.y === 'number' ? rawCel.y : 0.28, 0.14, 0.52),
      size: clamp(typeof rawCel.size === 'number' ? rawCel.size : 0.085, 0.045, 0.16),
    },
    hasWater: typeof raw.hasWater === 'boolean' ? raw.hasWater : /lake|ocean|wave|sea|water|reflect|river|coast/.test(defaults.prompt.toLowerCase()),
    hasForest: typeof raw.hasForest === 'boolean' ? raw.hasForest : /forest|pine|tree|mountain|valley|cabin|nature|wild/.test(defaults.prompt.toLowerCase()),
    hasAurora: typeof raw.hasAurora === 'boolean' ? raw.hasAurora : /aurora|northern|magic|luminous|twilight/.test(defaults.prompt.toLowerCase()),
    hasStars: typeof raw.hasStars === 'boolean' ? raw.hasStars : skyMood === 'night' || skyMood === 'twilight' || skyMood === 'neon',
    hasClouds: typeof raw.hasClouds === 'boolean' ? raw.hasClouds : true,
    hasBirds: typeof raw.hasBirds === 'boolean' ? raw.hasBirds : skyMood === 'golden' || skyMood === 'dawn' || skyMood === 'daylight',
    hasFireflies: typeof raw.hasFireflies === 'boolean' ? raw.hasFireflies : /lantern|glow|forest|magic|night|library|firefl/.test(defaults.prompt.toLowerCase()),
    hasMist: typeof raw.hasMist === 'boolean' ? raw.hasMist : true,
    posterLabel:
      typeof raw.posterLabel === 'string' && raw.posterLabel.trim()
        ? raw.posterLabel.trim().slice(0, 34).toUpperCase()
        : undefined,
    posterSubtitle:
      typeof raw.posterSubtitle === 'string' && raw.posterSubtitle.trim()
        ? raw.posterSubtitle.trim().slice(0, 64)
        : undefined,
    seed,
  };
}

// Seeded PRNG (mulberry32)
function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const k = clamp(t, 0, 1);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const bl = Math.round(b1 + (b2 - b1) * k);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

// Smooth 1D value noise for organic mountain ridges
function makeNoise1D(seed: number) {
  const rng = makeRng(seed);
  const table = new Float32Array(256);
  for (let i = 0; i < 256; i++) table[i] = rng();
  return (x: number): number => {
    const xi = Math.floor(x) & 255;
    const xf = x - Math.floor(x);
    const u = xf * xf * (3 - 2 * xf);
    const a = table[xi];
    const b = table[(xi + 1) & 255];
    return a + (b - a) * u;
  };
}

function fbmRidge(noise: (x: number) => number, x: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = noise(x * freq);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += ridge * ridge * amp;
    norm += amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum / norm;
}

function getDimensions(aspect: ImageAspectRatio): { w: number; h: number } {
  if (aspect === '16:9') return { w: 1280, h: 720 };
  if (aspect === '9:16') return { w: 720, h: 1280 };
  return { w: 1024, h: 1024 };
}

function drawFilmGrain(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, strength = 0.045) {
  const rng = makeRng(seed + 99991);
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  if (!tctx) return;
  const img = tctx.createImageData(160, 160);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.floor(rng() * 255);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = Math.floor(255 * strength);
  }
  tctx.putImageData(img, 0, 0);
  const pat = ctx.createPattern(tile, 'repeat');
  if (!pat) return;
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number, intensity = 0.38) {
  const r = Math.hypot(w, h) * 0.62;
  const g = ctx.createRadialGradient(w * 0.5, h * 0.48, r * 0.42, w * 0.5, h * 0.5, r);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(4,7,14,${intensity})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  // Multi-stop Rayleigh-to-Mie atmospheric sky gradient (prevents harsh banding)
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.82);
  g.addColorStop(0, spec.palette.skyTop);
  g.addColorStop(0.28, mixHex(spec.palette.skyTop, spec.palette.skyMid, 0.55));
  g.addColorStop(0.54, spec.palette.skyMid);
  g.addColorStop(0.76, mixHex(spec.palette.skyMid, spec.palette.skyHorizon, 0.62));
  g.addColorStop(0.92, spec.palette.skyHorizon);
  g.addColorStop(1, mixHex(spec.palette.skyHorizon, spec.palette.sunGlow, 0.25));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Soft directional atmospheric Mie scattering glow around sun/moon azimuth
  const cx = spec.celestial.x * w;
  const cy = Math.min(h * 0.72, spec.celestial.y * h + h * 0.14);
  const hg = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(w, h) * 0.78);
  hg.addColorStop(0, hexToRgba(spec.palette.sunColor, 0.44));
  hg.addColorStop(0.18, hexToRgba(spec.palette.sunGlow, 0.34));
  hg.addColorStop(0.45, hexToRgba(spec.palette.sunGlow, 0.14));
  hg.addColorStop(0.78, hexToRgba(spec.palette.skyHorizon, 0.05));
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, w, h);
}

function drawVolumetricGodRays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: StudioArtSpec,
  rayCount = 7,
  intensity = 0.08
) {
  if (spec.celestial.type === 'none') return;
  const cx = spec.celestial.x * w;
  const cy = spec.celestial.y * h;
  const maxLen = Math.hypot(w, h) * 0.9;
  const rng = makeRng(spec.seed + 8817);

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  // Paint feathered multi-pass rays so edges dissolve softly instead of looking like crisp wedges
  for (let i = 0; i < rayCount; i++) {
    const baseAngle = Math.PI * 0.18 + (i / Math.max(1, rayCount - 1)) * Math.PI * 0.64 + (rng() - 0.5) * 0.1;
    const baseSpread = 0.036 + rng() * 0.06;
    const alphaCore = intensity * (0.45 + rng() * 0.65);

    for (const layer of [
      { mult: 2.1, a: 0.24 },
      { mult: 1.45, a: 0.36 },
      { mult: 0.85, a: 0.5 },
    ]) {
      const spread = baseSpread * layer.mult;
      const ex1 = cx + Math.cos(baseAngle - spread) * maxLen;
      const ey1 = cy + Math.sin(baseAngle - spread) * maxLen;
      const ex2 = cx + Math.cos(baseAngle + spread) * maxLen;
      const ey2 = cy + Math.sin(baseAngle + spread) * maxLen;
      const rg = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.04, cx, cy, maxLen * 0.72);
      const a = alphaCore * layer.a;
      rg.addColorStop(0, hexToRgba(spec.palette.sunColor, a));
      rg.addColorStop(0.35, hexToRgba(spec.palette.sunGlow, a * 0.45));
      rg.addColorStop(0.7, hexToRgba(spec.palette.sunGlow, a * 0.12));
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex1, ey1);
      ctx.lineTo(ex2, ey2);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawStars(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec, rng: () => number) {
  if (!spec.hasStars) return;
  const count = Math.round((w * h) / 4800);
  // Subtle Milky Way band
  ctx.save();
  ctx.translate(w * 0.35, h * 0.25);
  ctx.rotate(-0.35);
  const mw = ctx.createLinearGradient(0, -h * 0.12, 0, h * 0.12);
  mw.addColorStop(0, 'rgba(255,255,255,0)');
  mw.addColorStop(0.5, hexToRgba(spec.palette.highlight, 0.06));
  mw.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mw;
  ctx.fillRect(-w, -h * 0.14, w * 2, h * 0.28);
  ctx.restore();

  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = Math.pow(rng(), 1.35) * h * 0.62;
    const r = rng() < 0.08 ? 1.5 + rng() * 1.4 : 0.45 + rng() * 1.05;
    const a = (1 - y / (h * 0.68)) * (0.28 + rng() * 0.72);
    ctx.fillStyle = rng() < 0.2 ? hexToRgba(spec.palette.accent, a) : `rgba(255,252,245,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 2.1) {
      ctx.strokeStyle = `rgba(255,255,255,${a * 0.45})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - r * 3.5, y);
      ctx.lineTo(x + r * 3.5, y);
      ctx.moveTo(x, y - r * 3.5);
      ctx.lineTo(x, y + r * 3.5);
      ctx.stroke();
    }
  }
}

function drawAurora(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec, rng: () => number) {
  if (!spec.hasAurora) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let b = 0; b < 3; b++) {
    const baseY = h * (0.14 + b * 0.08 + rng() * 0.03);
    const amp = h * (0.04 + rng() * 0.03);
    const grad = ctx.createLinearGradient(0, baseY - h * 0.14, 0, baseY + h * 0.12);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.55, hexToRgba(b === 1 ? spec.palette.highlight : spec.palette.accent, 0.16 - b * 0.03));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, baseY + h * 0.12);
    for (let x = 0; x <= w; x += 24) {
      const y = baseY + Math.sin(x * 0.0045 + b * 1.9 + spec.seed * 0.01) * amp + Math.cos(x * 0.009 - b) * amp * 0.4;
      ctx.lineTo(x, y - h * 0.1);
    }
    ctx.lineTo(w, baseY + h * 0.12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCelestial(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  if (spec.celestial.type === 'none') return;
  const cx = spec.celestial.x * w;
  const cy = spec.celestial.y * h;
  const r = spec.celestial.size * Math.min(w, h);

  // Soft atmospheric outer corona + optical bloom
  const bloom = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r * 5.2);
  bloom.addColorStop(0, hexToRgba(spec.palette.sunColor, 0.62));
  bloom.addColorStop(0.18, hexToRgba(spec.palette.sunGlow, 0.44));
  bloom.addColorStop(0.42, hexToRgba(spec.palette.sunGlow, 0.14));
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 5.2, 0, Math.PI * 2);
  ctx.fill();

  if (spec.celestial.type === 'ringed_planet') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.26);
    const rGrad = ctx.createLinearGradient(-r * 2.3, 0, r * 2.3, 0);
    rGrad.addColorStop(0, hexToRgba(spec.palette.highlight, 0.15));
    rGrad.addColorStop(0.5, hexToRgba(spec.palette.sunColor, 0.48));
    rGrad.addColorStop(1, hexToRgba(spec.palette.highlight, 0.15));
    ctx.strokeStyle = rGrad;
    ctx.lineWidth = r * 0.24;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.2, r * 0.46, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Soft shaded body disc
  const disc = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.05, cx, cy, r);
  disc.addColorStop(0, '#fffdf9');
  disc.addColorStop(0.45, spec.palette.sunColor);
  disc.addColorStop(0.88, spec.palette.sunGlow);
  disc.addColorStop(1, mixHex(spec.palette.sunGlow, spec.palette.skyMid, 0.22));
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle surface maria shading on moons so they look astronomical, not flat stickers
  if (spec.celestial.type === 'moon') {
    const rng = makeRng(spec.seed + 312);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.99, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 9; i++) {
      const mx = cx + (rng() - 0.5) * r * 1.45;
      const my = cy + (rng() - 0.5) * r * 1.45;
      const mr = r * (0.14 + rng() * 0.22);
      const mg = ctx.createRadialGradient(mx, my, 1, mx, my, mr);
      mg.addColorStop(0, hexToRgba(spec.palette.skyMid, 0.22));
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle terminator shading (keep inner circle strictly inside outer circle to avoid tangent cutoffs)
    const term = ctx.createRadialGradient(
      cx - r * 0.24,
      cy - r * 0.24,
      r * 0.08,
      cx,
      cy,
      r * 1.18
    );
    term.addColorStop(0, 'rgba(0,0,0,0)');
    term.addColorStop(0.58, 'rgba(0,0,0,0)');
    term.addColorStop(1, hexToRgba(spec.palette.skyTop, 0.36));
    ctx.fillStyle = term;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (spec.celestial.type === 'crescent') {
    const shadow = ctx.createRadialGradient(cx + r * 0.32, cy - r * 0.14, r * 0.2, cx + r * 0.36, cy - r * 0.14, r * 0.9);
    shadow.addColorStop(0, spec.palette.skyTop);
    shadow.addColorStop(0.86, spec.palette.skyTop);
    shadow.addColorStop(1, hexToRgba(spec.palette.skyTop, 0.1));
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(cx + r * 0.36, cy - r * 0.14, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
  }

  if (spec.celestial.type === 'ringed_planet') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.26);
    ctx.strokeStyle = hexToRgba(spec.palette.sunColor, 0.72);
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.2, r * 0.46, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(spec.palette.highlight, 0.35);
    ctx.lineWidth = r * 0.06;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.38, 0, 0, Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: StudioArtSpec,
  rng: () => number,
  richness = 1
) {
  if (!spec.hasClouds) return;
  const sunX = spec.celestial.x * w;
  const sunY = spec.celestial.y * h;

  // High feathery cirrus streaks
  const cirrusCount = Math.round(5 * richness);
  for (let i = 0; i < cirrusCount; i++) {
    const cy = h * (0.09 + rng() * 0.24);
    const startX = rng() * w * 0.6;
    const span = w * (0.35 + rng() * 0.45);
    const cg = ctx.createLinearGradient(startX, cy, startX + span, cy + 12);
    cg.addColorStop(0, 'rgba(0,0,0,0)');
    cg.addColorStop(0.5, hexToRgba(spec.palette.sunColor, 0.09));
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.strokeStyle = cg;
    ctx.lineWidth = 4 + rng() * 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, cy);
    ctx.bezierCurveTo(
      startX + span * 0.35,
      cy - 18 + rng() * 20,
      startX + span * 0.7,
      cy + 16 - rng() * 20,
      startX + span,
      cy + (rng() - 0.5) * 16
    );
    ctx.stroke();
    ctx.restore();
  }

  // Volumetric cumulus banks placed naturally across the sky (avoiding heavy dark puffs across the sun disc)
  const bankCount = Math.round(7 * richness);
  for (let c = 0; c < bankCount; c++) {
    let cx = rng() * w;
    let cy = h * (0.18 + rng() * 0.34);
    const sunDist = Math.hypot(cx - sunX, cy - sunY);
    if (sunDist < Math.min(w, h) * 0.22) {
      cx = cx < sunX ? Math.max(w * 0.08, sunX - w * 0.26) : Math.min(w * 0.92, sunX + w * 0.26);
    }
    const scale = 0.65 + rng() * 0.9;
    const puffs = 7 + Math.floor(rng() * 5);
    const lightBiasX = clamp((sunX - cx) / Math.max(1, w), -1, 1);
    const lightBiasY = clamp((sunY - cy) / Math.max(1, h), -1, 1);

    ctx.save();
    for (let p = 0; p < puffs; p++) {
      const frac = p / Math.max(1, puffs - 1) - 0.5;
      const px = cx + frac * 240 * scale + (rng() - 0.5) * 32;
      const py = cy - Math.cos(frac * Math.PI) * 16 * scale + (rng() - 0.5) * 14;
      const rx = (68 + rng() * 52) * scale;
      const ry = (18 + rng() * 18) * scale;

      const bodyGrad = ctx.createRadialGradient(
        px + lightBiasX * rx * 0.32,
        py + lightBiasY * ry * 0.4,
        4,
        px,
        py,
        rx
      );
      bodyGrad.addColorStop(0, hexToRgba(mixHex(spec.palette.skyHorizon, spec.palette.sunColor, 0.42), 0.14));
      bodyGrad.addColorStop(0.55, hexToRgba(mixHex(spec.palette.skyMid, spec.palette.farRidge, 0.32), 0.08));
      bodyGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Warm sunlit silver-lining underside facing the celestial light
      const rimGrad = ctx.createRadialGradient(
        px + lightBiasX * rx * 0.38,
        py + 8 * scale,
        2,
        px + lightBiasX * rx * 0.18,
        py + 6 * scale,
        rx * 0.9
      );
      rimGrad.addColorStop(0, hexToRgba(spec.palette.sunColor, 0.16));
      rimGrad.addColorStop(0.5, hexToRgba(spec.palette.sunGlow, 0.08));
      rimGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.ellipse(px, py + 4 * scale, rx * 0.9, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  shadowColor: string,
  litColor?: string,
  sunDir = 1
) {
  const halfW = height * 0.29;
  const tiers = 6;
  ctx.fillStyle = shadowColor;
  for (let t = 0; t < tiers; t++) {
    const progress = t / (tiers - 1);
    const topY = baseY - height * (0.24 + progress * 0.76);
    const botY = topY + height * (0.28 + (1 - progress) * 0.08);
    const w = halfW * (1 - progress * 0.68);
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.bezierCurveTo(x + w * 0.35, topY + (botY - topY) * 0.55, x + w * 0.8, botY - 2, x + w, botY);
    ctx.quadraticCurveTo(x, botY + height * 0.04, x - w, botY);
    ctx.bezierCurveTo(x - w * 0.8, botY - 2, x - w * 0.35, topY + (botY - topY) * 0.55, x, topY);
    ctx.closePath();
    ctx.fill();

    // Soft sun-side rim stroke for realistic volumetric foliage
    if (litColor) {
      ctx.fillStyle = hexToRgba(litColor, 0.18 + progress * 0.16);
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.quadraticCurveTo(x + sunDir * w * 0.55, topY + (botY - topY) * 0.55, x + sunDir * w * 0.92, botY);
      ctx.quadraticCurveTo(x + sunDir * w * 0.22, botY - 2, x, topY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shadowColor;
    }
  }
}

function drawRidgeLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseY: number,
  amp: number,
  colorTop: string,
  colorBot: string,
  seed: number,
  rimColor?: string,
  withForest?: boolean,
  sunXRatio = 0.65,
  textureGlow?: string
): Float32Array {
  const noise = makeNoise1D(seed);
  const steps = Math.max(96, Math.ceil(w / 5));
  const ys = new Float32Array(steps + 1);
  const xs = new Float32Array(steps + 1);

  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * w;
    const n = fbmRidge(noise, x / (w * 0.27), 5);
    const y = baseY - n * amp;
    xs[i] = x;
    ys[i] = y;
  }

  // Smooth quadratic spline curve (zero faceted polygon edges!)
  const traceSpline = () => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(xs[0], ys[0]);
    for (let i = 1; i < steps; i++) {
      const mx = (xs[i] + xs[i + 1]) * 0.5;
      const my = (ys[i] + ys[i + 1]) * 0.5;
      ctx.quadraticCurveTo(xs[i], ys[i], mx, my);
    }
    ctx.lineTo(xs[steps], ys[steps]);
    ctx.lineTo(w, h);
    ctx.closePath();
  };

  traceSpline();
  const rg = ctx.createLinearGradient(0, baseY - amp, 0, h);
  rg.addColorStop(0, colorTop);
  rg.addColorStop(0.55, mixHex(colorTop, colorBot, 0.52));
  rg.addColorStop(1, colorBot);
  ctx.fillStyle = rg;
  ctx.fill();

  // Clip inside ridge to add slope-based sunlit facets & subtle alpine mist scatter
  ctx.save();
  traceSpline();
  ctx.clip();

  const sunX = sunXRatio * w;
  const lightTint = textureGlow || rimColor || colorTop;
  // Smooth aerial cross-light wash (feathered radial glow instead of sharp diagonal strips)
  const washGrad = ctx.createRadialGradient(sunX, baseY - amp * 0.8, amp * 0.1, sunX, baseY, w * 0.56);
  const washHex = lightTint.startsWith('#') ? lightTint : colorTop;
  washGrad.addColorStop(0, hexToRgba(washHex, 0.28));
  washGrad.addColorStop(0.45, hexToRgba(washHex, 0.08));
  washGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = washGrad;
  ctx.fillRect(0, baseY - amp * 1.1, w, h);

  // Soft wide sunlit ridge facets blended seamlessly across sunlit faces
  for (let i = 4; i < steps - 4; i += 6) {
    const dy = ys[i + 2] - ys[i - 2];
    const facingSun = (xs[i] < sunX && dy < 0) || (xs[i] >= sunX && dy > 0);
    if (!facingSun) continue;
    const fRadius = Math.max(55, amp * 0.72);
    const fg = ctx.createRadialGradient(xs[i], ys[i] + 12, 4, xs[i], ys[i] + 24, fRadius);
    fg.addColorStop(0, hexToRgba(washHex, 0.14));
    fg.addColorStop(0.6, hexToRgba(washHex, 0.04));
    fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(xs[i], ys[i] + 24, fRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft valley base atmospheric haze
  const haze = ctx.createLinearGradient(0, baseY - amp * 0.12, 0, baseY + amp * 0.75);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(1, hexToRgba(colorBot, 0.42));
  ctx.fillStyle = haze;
  ctx.fillRect(0, baseY - amp * 0.12, w, h);
  ctx.restore();

  // Soft sunlit ridge crest rim
  if (rimColor) {
    ctx.save();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    for (let i = 1; i < steps; i++) {
      const mx = (xs[i] + xs[i + 1]) * 0.5;
      const my = (ys[i] + ys[i + 1]) * 0.5;
      ctx.quadraticCurveTo(xs[i], ys[i], mx, my);
    }
    ctx.lineTo(xs[steps], ys[steps]);
    ctx.stroke();
    ctx.restore();
  }

  if (withForest) {
    const rng = makeRng(seed + 4242);
    const sunDir = sunXRatio >= 0.5 ? 1 : -1;
    const litHint = textureGlow && textureGlow.startsWith('#') ? textureGlow : undefined;
    // Organic clustered foreground groves framing edges naturally instead of a uniform comb
    for (let x = -12; x < w + 12; x += 10 + rng() * 16) {
      const normX = x / Math.max(1, w);
      const groveFactor = Math.abs(normX - 0.5) * 1.45 + 0.25;
      if (rng() > Math.min(0.95, groveFactor * 0.85)) continue;
      const idx = Math.min(steps, Math.max(0, Math.round(normX * steps)));
      const y = ys[idx] + 6;
      const th = (24 + rng() * 58) * clamp(groveFactor * 0.9, 0.52, 1.38);
      drawPineTree(ctx, x, y + th * 0.18, th, mixHex(colorBot, '#05080d', 0.42), litHint, sunDir);
    }
  }

  return ys;
}

function drawMistBand(ctx: CanvasRenderingContext2D, w: number, y: number, bandH: number, color: string, alpha: number) {
  const g = ctx.createLinearGradient(0, y - bandH, 0, y + bandH);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.45, hexToRgba(color, alpha * 0.72));
  g.addColorStop(0.62, hexToRgba(color, alpha));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y - bandH, w, bandH * 2);
}

function drawHeroSubject(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  spec: StudioArtSpec
) {
  if (spec.heroSubject === 'none') return;
  const hx = spec.celestial.x > 0.52 ? w * 0.3 : w * 0.68;
  const hy = horizonY;
  const s = Math.min(w, h) * 0.001;

  ctx.save();
  // Warm glow halo behind hero focal structure
  const halo = ctx.createRadialGradient(hx, hy - 80 * s, 8 * s, hx, hy - 80 * s, 190 * s);
  halo.addColorStop(0, hexToRgba(spec.palette.highlight, 0.28));
  halo.addColorStop(0.5, hexToRgba(spec.palette.accent, 0.1));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(hx, hy - 80 * s, 190 * s, 0, Math.PI * 2);
  ctx.fill();

  const body = spec.palette.nearRidge;
  const rim = hexToRgba(spec.palette.highlight, 0.85);
  const warm = spec.palette.highlight;
  const sunDir = spec.celestial.x >= (hx / w) ? 1 : -1;

  // Soft feathered ambient contact shadow grounding hero onto terrain
  const contact = ctx.createRadialGradient(hx, hy + 2 * s, 10 * s, hx, hy + 4 * s, 145 * s);
  contact.addColorStop(0, 'rgba(4,7,14,0.55)');
  contact.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = contact;
  ctx.beginPath();
  ctx.ellipse(hx, hy + 4 * s, 145 * s, 26 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawWindowGlow = (wx: number, wy: number, radius: number, color = warm) => {
    const wg = ctx.createRadialGradient(wx, wy, 1, wx, wy, radius);
    wg.addColorStop(0, '#fff7e0');
    wg.addColorStop(0.32, hexToRgba(color, 0.55));
    wg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(wx, wy, radius, 0, Math.PI * 2);
    ctx.fill();
  };

  if (spec.heroSubject === 'observatory') {
    // Organic curved cliff headland
    const cliffGrad = ctx.createLinearGradient(hx - 140 * s, hy - 20 * s, hx + 140 * s, hy + 46 * s);
    cliffGrad.addColorStop(0, sunDir < 0 ? mixHex(body, spec.palette.sunGlow, 0.16) : body);
    cliffGrad.addColorStop(0.6, spec.palette.midRidge);
    cliffGrad.addColorStop(1, sunDir > 0 ? mixHex(body, spec.palette.sunGlow, 0.16) : '#05080f');
    ctx.fillStyle = cliffGrad;
    ctx.beginPath();
    ctx.moveTo(hx - 155 * s, hy + 44 * s);
    ctx.bezierCurveTo(hx - 130 * s, hy - 8 * s, hx - 92 * s, hy - 18 * s, hx - 58 * s, hy - 15 * s);
    ctx.quadraticCurveTo(hx, hy - 22 * s, hx + 58 * s, hy - 15 * s);
    ctx.bezierCurveTo(hx + 98 * s, hy - 16 * s, hx + 132 * s, hy + 6 * s, hx + 165 * s, hy + 44 * s);
    ctx.closePath();
    ctx.fill();

    // Cylindrical shaded base masonry with wrap-around light
    const wallGrad = ctx.createLinearGradient(hx - 56 * s, 0, hx + 56 * s, 0);
    wallGrad.addColorStop(0, sunDir < 0 ? mixHex(spec.palette.midRidge, spec.palette.highlight, 0.25) : '#0b101b');
    wallGrad.addColorStop(0.5, spec.palette.midRidge);
    wallGrad.addColorStop(1, sunDir > 0 ? mixHex(spec.palette.midRidge, spec.palette.highlight, 0.28) : '#090d16');
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.roundRect(hx - 54 * s, hy - 88 * s, 108 * s, 76 * s, [10 * s, 10 * s, 4 * s, 4 * s]);
    ctx.fill();

    // Subtle cornice lip beneath dome
    ctx.fillStyle = mixHex(spec.palette.midRidge, spec.palette.highlight, 0.18);
    ctx.beginPath();
    ctx.roundRect(hx - 60 * s, hy - 91 * s, 120 * s, 8 * s, 4 * s);
    ctx.fill();

    // Warm recessed arched windows with exterior bloom
    for (let i = -1; i <= 1; i++) {
      const wx = hx + i * 28 * s;
      drawWindowGlow(wx, hy - 50 * s, 28 * s);
      ctx.fillStyle = '#fff5da';
      ctx.beginPath();
      ctx.roundRect(wx - 7 * s, hy - 64 * s, 14 * s, 26 * s, [7 * s, 7 * s, 2 * s, 2 * s]);
      ctx.fill();
    }

    // Specular glass-and-titanium observatory dome
    const dg = ctx.createRadialGradient(hx + sunDir * 24 * s, hy - 122 * s, 6 * s, hx, hy - 86 * s, 68 * s);
    dg.addColorStop(0, hexToRgba(spec.palette.sunColor, 0.85));
    dg.addColorStop(0.35, hexToRgba(spec.palette.accent, 0.72));
    dg.addColorStop(0.75, spec.palette.midRidge);
    dg.addColorStop(1, '#080c14');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(hx, hy - 88 * s, 56 * s, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Curved dome ribs
    ctx.strokeStyle = hexToRgba(spec.palette.highlight, 0.35);
    ctx.lineWidth = 1.4 * s;
    for (const rx of [0.35, 0.68]) {
      ctx.beginPath();
      ctx.ellipse(hx, hy - 88 * s, 56 * s * rx, 56 * s, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    // Crisp specular edge highlight
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.1 * s;
    ctx.beginPath();
    ctx.arc(hx, hy - 88 * s, 56 * s, Math.PI * 1.06, Math.PI * 1.94);
    ctx.stroke();

    // Tapered anodized-titanium telescope tube recessed from the dome slit
    ctx.save();
    ctx.translate(hx + 16 * s, hy - 126 * s);
    ctx.rotate(-0.66);
    const tubeG = ctx.createLinearGradient(0, -6 * s, 0, 6 * s);
    tubeG.addColorStop(0, '#f1f5f9');
    tubeG.addColorStop(0.5, '#64748b');
    tubeG.addColorStop(1, '#1e293b');
    ctx.fillStyle = tubeG;
    ctx.beginPath();
    ctx.roundRect(0, -5 * s, 44 * s, 10 * s, 3 * s);
    ctx.fill();
    // Subtle dark lens collar cap
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(38 * s, -6 * s, 7 * s, 12 * s, 2 * s);
    ctx.fill();
    ctx.restore();

    // Soft warm amber terrace path bollards (no harsh bright white circles)
    for (const lx of [-84, -62, 62, 86]) {
      ctx.fillStyle = '#18202f';
      ctx.beginPath();
      ctx.roundRect(hx + lx * s - 1.5 * s, hy - 17 * s, 3 * s, 10 * s, 1 * s);
      ctx.fill();
      drawWindowGlow(hx + lx * s, hy - 18 * s, 14 * s, '#ffbf69');
    }
  } else if (spec.heroSubject === 'lighthouse') {
    // Volumetric sweeping Fresnel beacon beam
    const beam = ctx.createLinearGradient(hx, hy - 172 * s, hx + sunDir * 460 * s, hy - 230 * s);
    beam.addColorStop(0, hexToRgba('#fff7dc', 0.62));
    beam.addColorStop(0.28, hexToRgba(warm, 0.24));
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 172 * s);
    ctx.lineTo(hx + sunDir * 480 * s, hy - 275 * s);
    ctx.lineTo(hx + sunDir * 480 * s, hy - 120 * s);
    ctx.closePath();
    ctx.fill();

    // Shaded tapered masonry tower
    const tg = ctx.createLinearGradient(hx - 28 * s, 0, hx + 28 * s, 0);
    tg.addColorStop(0, sunDir < 0 ? '#dbe4f0' : '#121824');
    tg.addColorStop(0.55, '#59687d');
    tg.addColorStop(1, sunDir > 0 ? '#f1e4cd' : '#0a0f18');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(hx - 30 * s, hy + 12 * s);
    ctx.quadraticCurveTo(hx - 18 * s, hy - 80 * s, hx - 15 * s, hy - 156 * s);
    ctx.lineTo(hx + 15 * s, hy - 156 * s);
    ctx.quadraticCurveTo(hx + 18 * s, hy - 80 * s, hx + 30 * s, hy + 12 * s);
    ctx.closePath();
    ctx.fill();

    // Curved gallery balcony
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(hx - 22 * s, hy - 160 * s, 44 * s, 6 * s, 3 * s);
    ctx.fill();

    // Lantern glass room with radiant core
    drawWindowGlow(hx, hy - 172 * s, 68 * s, '#fff0c4');
    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.roundRect(hx - 12 * s, hy - 184 * s, 24 * s, 24 * s, 4 * s);
    ctx.fill();

    // Rounded cupola dome roof
    ctx.fillStyle = mixHex(body, spec.palette.accent, 0.25);
    ctx.beginPath();
    ctx.arc(hx, hy - 184 * s, 16 * s, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  } else if (spec.heroSubject === 'crystal') {
    const cy = hy - 140 * s;
    const cg = ctx.createLinearGradient(hx - 75 * s, cy - 115 * s, hx + 75 * s, cy + 115 * s);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.28, spec.palette.sunColor);
    cg.addColorStop(0.62, spec.palette.accent);
    cg.addColorStop(1, spec.palette.midRidge);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(hx, cy - 122 * s);
    ctx.bezierCurveTo(hx + 34 * s, cy - 72 * s, hx + 70 * s, cy - 34 * s, hx + 76 * s, cy - 10 * s);
    ctx.bezierCurveTo(hx + 68 * s, cy + 40 * s, hx + 40 * s, cy + 80 * s, hx, cy + 120 * s);
    ctx.bezierCurveTo(hx - 40 * s, cy + 80 * s, hx - 70 * s, cy + 36 * s, hx - 76 * s, cy - 16 * s);
    ctx.bezierCurveTo(hx - 62 * s, cy - 52 * s, hx - 30 * s, cy - 82 * s, hx, cy - 122 * s);
    ctx.closePath();
    ctx.fill();

    // Internal caustic glow facets
    ctx.strokeStyle = hexToRgba('#ffffff', 0.65);
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(hx, cy - 122 * s);
    ctx.lineTo(hx + 14 * s, cy + 10 * s);
    ctx.lineTo(hx, cy + 120 * s);
    ctx.moveTo(hx - 76 * s, cy - 16 * s);
    ctx.lineTo(hx + 14 * s, cy + 10 * s);
    ctx.lineTo(hx + 76 * s, cy - 10 * s);
    ctx.stroke();

    // Orbiting luminous halo rings
    ctx.strokeStyle = hexToRgba(spec.palette.highlight, 0.58);
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.ellipse(hx, cy, 134 * s, 30 * s, -0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(spec.palette.accent, 0.35);
    ctx.beginPath();
    ctx.ellipse(hx, cy, 112 * s, 24 * s, 0.22, 0, Math.PI * 2);
    ctx.stroke();
  } else if (spec.heroSubject === 'cabin') {
    // Cozy timber cabin with chimney smoke, solid pitched chalet roof & warm porch glow
    const smokeG = ctx.createLinearGradient(hx + 34 * s, hy - 122 * s, hx + 72 * s, hy - 220 * s);
    smokeG.addColorStop(0, 'rgba(255,255,255,0.26)');
    smokeG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = smokeG;
    ctx.lineWidth = 12 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx + 32 * s, hy - 120 * s);
    ctx.bezierCurveTo(hx + 22 * s, hy - 154 * s, hx + 62 * s, hy - 182 * s, hx + 52 * s, hy - 220 * s);
    ctx.stroke();

    // Stone chimney
    ctx.fillStyle = mixHex(body, '#2b3340', 0.35);
    ctx.beginPath();
    ctx.roundRect(hx + 24 * s, hy - 132 * s, 16 * s, 42 * s, 3 * s);
    ctx.fill();

    // Grounded timber wall gradient + gable peak filled solidly
    const cabinG = ctx.createLinearGradient(hx - 62 * s, 0, hx + 62 * s, 0);
    cabinG.addColorStop(0, mixHex(body, '#261810', 0.55));
    cabinG.addColorStop(0.55, mixHex(body, '#3d2a1c', 0.35));
    cabinG.addColorStop(1, mixHex(body, spec.palette.sunGlow, 0.16));
    ctx.fillStyle = cabinG;
    ctx.beginPath();
    ctx.moveTo(hx - 60 * s, hy + 6 * s);
    ctx.lineTo(hx - 60 * s, hy - 68 * s);
    ctx.lineTo(hx, hy - 124 * s);
    ctx.lineTo(hx + 60 * s, hy - 68 * s);
    ctx.lineTo(hx + 60 * s, hy + 6 * s);
    ctx.closePath();
    ctx.fill();

    // Solid pitched chalet roof overhanging cleanly on both sides
    const roofG = ctx.createLinearGradient(hx - 82 * s, hy - 128 * s, hx + 82 * s, hy - 60 * s);
    roofG.addColorStop(0, mixHex(body, spec.palette.accent, 0.14));
    roofG.addColorStop(1, '#080c12');
    ctx.fillStyle = roofG;
    ctx.beginPath();
    ctx.moveTo(hx - 82 * s, hy - 58 * s);
    ctx.lineTo(hx, hy - 136 * s);
    ctx.lineTo(hx + 82 * s, hy - 58 * s);
    ctx.lineTo(hx + 72 * s, hy - 52 * s);
    ctx.lineTo(hx, hy - 118 * s);
    ctx.lineTo(hx - 72 * s, hy - 52 * s);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit ridge highlight along roof peak
    ctx.strokeStyle = hexToRgba(spec.palette.sunColor, 0.38);
    ctx.lineWidth = 2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 80 * s, hy - 58 * s);
    ctx.lineTo(hx, hy - 135 * s);
    ctx.lineTo(hx + 80 * s, hy - 58 * s);
    ctx.stroke();

    // Warm radiant window light spill centered cleanly inside timber walls
    drawWindowGlow(hx - 27 * s, hy - 34 * s, 42 * s, '#ffcf87');
    drawWindowGlow(hx + 27 * s, hy - 34 * s, 42 * s, '#ffcf87');
    drawWindowGlow(hx, hy - 84 * s, 26 * s, '#ffcf87');
    ctx.fillStyle = '#fff0c7';
    ctx.beginPath();
    ctx.roundRect(hx - 40 * s, hy - 48 * s, 26 * s, 28 * s, 4 * s);
    ctx.roundRect(hx + 14 * s, hy - 48 * s, 26 * s, 28 * s, 4 * s);
    ctx.arc(hx, hy - 84 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (spec.heroSubject === 'temple') {
    for (let t = 0; t < 3; t++) {
      const bw = (138 - t * 30) * s;
      const y = hy - t * 48 * s;
      ctx.fillStyle = mixHex(body, spec.palette.midRidge, 0.3);
      ctx.beginPath();
      ctx.roundRect(hx - bw * 0.35, y - 34 * s, bw * 0.7, 34 * s, 4 * s);
      ctx.fill();
      drawWindowGlow(hx, y - 18 * s, bw * 0.36, '#ffd28e');
      ctx.fillStyle = '#ffeec9';
      ctx.beginPath();
      ctx.roundRect(hx - bw * 0.22, y - 22 * s, bw * 0.44, 8 * s, 4 * s);
      ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(hx - bw * 0.68, y - 26 * s);
      ctx.quadraticCurveTo(hx, y - 50 * s, hx + bw * 0.68, y - 26 * s);
      ctx.lineTo(hx + bw * 0.54, y - 40 * s);
      ctx.quadraticCurveTo(hx, y - 62 * s, hx - bw * 0.54, y - 40 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx, hy - 148 * s);
    ctx.lineTo(hx, hy - 198 * s);
    ctx.stroke();
  } else if (spec.heroSubject === 'rocket') {
    // Volumetric shock-diamond exhaust plume
    const plume = ctx.createRadialGradient(hx, hy - 12 * s, 6 * s, hx, hy + 28 * s, 95 * s);
    plume.addColorStop(0, '#ffffff');
    plume.addColorStop(0.28, '#ffd28a');
    plume.addColorStop(0.65, hexToRgba(spec.palette.sunGlow, 0.35));
    plume.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.ellipse(hx, hy + 8 * s, 58 * s, 72 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Contoured metallic cylindrical hull wrap
    const hg = ctx.createLinearGradient(hx - 28 * s, 0, hx + 28 * s, 0);
    hg.addColorStop(0, '#64748b');
    hg.addColorStop(0.42, '#f8fafc');
    hg.addColorStop(0.72, '#cbd5e1');
    hg.addColorStop(1, '#334155');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 234 * s);
    ctx.bezierCurveTo(hx + 34 * s, hy - 165 * s, hx + 28 * s, hy - 85 * s, hx + 26 * s, hy - 54 * s);
    ctx.lineTo(hx - 26 * s, hy - 54 * s);
    ctx.bezierCurveTo(hx - 28 * s, hy - 85 * s, hx - 34 * s, hy - 165 * s, hx, hy - 234 * s);
    ctx.closePath();
    ctx.fill();

    // Sleek swept fins
    ctx.fillStyle = spec.palette.accent;
    ctx.beginPath();
    ctx.moveTo(hx - 25 * s, hy - 102 * s);
    ctx.quadraticCurveTo(hx - 54 * s, hy - 70 * s, hx - 52 * s, hy - 44 * s);
    ctx.lineTo(hx - 24 * s, hy - 56 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx + 25 * s, hy - 102 * s);
    ctx.quadraticCurveTo(hx + 54 * s, hy - 70 * s, hx + 52 * s, hy - 44 * s);
    ctx.lineTo(hx + 24 * s, hy - 56 * s);
    ctx.closePath();
    ctx.fill();
  } else if (spec.heroSubject === 'skyline') {
    const rng = makeRng(spec.seed + 777);
    // Two-pass aerial-perspective glass skyline (smooth soft gradients, not blocky boxes)
    for (let layer = 0; layer < 2; layer++) {
      const alpha = layer === 0 ? 0.55 : 0.94;
      for (let x = -20; x < w + 20; x += (layer === 0 ? 64 : 52) * s) {
        const bw = (32 + rng() * 38) * s;
        const bh = (layer === 0 ? 95 + rng() * 190 : 58 + rng() * 165) * s;
        const tg = ctx.createLinearGradient(x, horizonY - bh, x + bw, horizonY);
        tg.addColorStop(0, hexToRgba(layer === 0 ? spec.palette.farRidge : spec.palette.midRidge, alpha));
        tg.addColorStop(1, hexToRgba(layer === 0 ? spec.palette.midRidge : body, alpha));
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.roundRect(x, horizonY - bh, bw, bh + 22 * s, [8 * s, 8 * s, 0, 0]);
        ctx.fill();
        // Soft glass rim sheen
        ctx.strokeStyle = hexToRgba(spec.palette.accent, layer === 0 ? 0.14 : 0.28);
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();

        // Warm lit horizontal window glints
        if (layer === 1) {
          for (let wy = horizonY - bh + 16 * s; wy < horizonY - 12 * s; wy += 15 * s) {
            if (rng() > 0.45) {
              ctx.fillStyle = rng() < 0.5 ? hexToRgba(warm, 0.52) : hexToRgba(spec.palette.accent, 0.45);
              ctx.beginPath();
              ctx.roundRect(x + 8 * s, wy, bw - 16 * s, 2.2 * s, 1 * s);
              ctx.fill();
            }
          }
        }
      }
    }
  } else if (spec.heroSubject === 'bridge') {
    // Graceful suspension arch bridge spanning softly across the frame
    ctx.strokeStyle = body;
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(0, hy - 34 * s);
    ctx.quadraticCurveTo(w * 0.5, hy - 68 * s, w, hy - 34 * s);
    ctx.stroke();

    // Main curved suspension towers
    for (const tx of [w * 0.26, w * 0.74]) {
      ctx.fillStyle = mixHex(body, spec.palette.midRidge, 0.35);
      ctx.beginPath();
      ctx.roundRect(tx - 8 * s, hy - 156 * s, 16 * s, 162 * s, 4 * s);
      ctx.fill();
      drawWindowGlow(tx, hy - 156 * s, 22 * s, warm);
    }
    // Parabolic main cables
    ctx.strokeStyle = hexToRgba(spec.palette.highlight, 0.65);
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(0, hy - 36 * s);
    ctx.quadraticCurveTo(w * 0.13, hy - 96 * s, w * 0.26, hy - 152 * s);
    ctx.quadraticCurveTo(w * 0.5, hy - 42 * s, w * 0.74, hy - 152 * s);
    ctx.quadraticCurveTo(w * 0.87, hy - 96 * s, w, hy - 36 * s);
    ctx.stroke();
  } else if (spec.heroSubject === 'monolith') {
    const mg = ctx.createLinearGradient(hx - 30 * s, hy - 196 * s, hx + 30 * s, hy);
    mg.addColorStop(0, mixHex(spec.palette.midRidge, spec.palette.accent, 0.25));
    mg.addColorStop(1, '#05080f');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.roundRect(hx - 28 * s, hy - 192 * s, 56 * s, 200 * s, 12 * s);
    ctx.fill();
    drawWindowGlow(hx, hy - 98 * s, 96 * s, spec.palette.accent);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    ctx.fillStyle = hexToRgba(spec.palette.sunColor, 0.82);
    ctx.beginPath();
    ctx.roundRect(hx - 5 * s, hy - 158 * s, 10 * s, 134 * s, 5 * s);
    ctx.fill();
  }
  ctx.restore();
}

function drawWaterReflection(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  w: number,
  h: number,
  horizonY: number,
  spec: StudioArtSpec
) {
  const waterH = h - horizonY;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonY, w, waterH);
  ctx.clip();

  // Silky 1px sinusoidal ripple reflection (zero horizontal scanline striping!)
  const bandStep = 1;
  for (let y = 0; y < waterH; y += bandStep) {
    const t = y / Math.max(1, waterH);
    const srcY = Math.max(0, Math.min(horizonY - 2, horizonY - 1 - y * 0.96));
    const amp = 0.8 + t * t * 11.5;
    const shift =
      Math.sin(y * 0.14 + spec.seed * 0.03) * amp +
      Math.cos(y * 0.065 + spec.seed * 0.01) * amp * 0.42;
    ctx.globalAlpha = 0.72 * (1 - t * 0.34);
    ctx.drawImage(sourceCanvas, 0, srcY, w, 2, shift, horizonY + y, w, 1.5);
  }

  // Deep Fresnel water absorption veil
  ctx.globalAlpha = 1;
  const wg = ctx.createLinearGradient(0, horizonY, 0, h);
  wg.addColorStop(0, hexToRgba(spec.palette.skyHorizon, 0.12));
  wg.addColorStop(0.28, hexToRgba(spec.palette.midRidge, 0.34));
  wg.addColorStop(1, hexToRgba(spec.palette.nearRidge, 0.82));
  ctx.fillStyle = wg;
  ctx.fillRect(0, horizonY, w, waterH);

  // Soft curved specular sun/moon glitter path
  const cx = spec.celestial.x * w;
  const rng = makeRng(spec.seed + 551);
  for (let i = 0; i < 64; i++) {
    const t = i / 64;
    const wy = horizonY + Math.pow(t, 1.85) * waterH * 0.95 + 3;
    const rw = (18 + t * 210) * (0.45 + rng() * 0.9);
    const ox = (rng() - 0.5) * (16 + t * 110);
    const grad = ctx.createLinearGradient(cx - rw / 2 + ox, wy, cx + rw / 2 + ox, wy);
    const alpha = 0.07 + (1 - t) * 0.26;
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, hexToRgba(spec.palette.sunColor, alpha));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1 + t * 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rw / 2 + ox, wy);
    ctx.quadraticCurveTo(cx + ox, wy + Math.sin(i * 1.4) * 2.4, cx + rw / 2 + ox, wy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBirds(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec, rng: () => number) {
  if (!spec.hasBirds) return;
  ctx.save();
  ctx.strokeStyle = hexToRgba(spec.palette.nearRidge, 0.78);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const gx = w * (0.28 + rng() * 0.44);
  const gy = h * (0.22 + rng() * 0.16);
  for (let i = 0; i < 6; i++) {
    const bx = gx + (i - 2.5) * 34 + (rng() - 0.5) * 18;
    const by = gy + Math.abs(i - 2.5) * 14 + (rng() - 0.5) * 14;
    const span = 8 + rng() * 7;
    ctx.beginPath();
    ctx.moveTo(bx - span, by - span * 0.3);
    ctx.quadraticCurveTo(bx - span * 0.3, by - span * 0.65, bx, by);
    ctx.quadraticCurveTo(bx + span * 0.3, by - span * 0.65, bx + span, by - span * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFireflies(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec, rng: () => number) {
  if (!spec.hasFireflies) return;
  ctx.save();
  for (let i = 0; i < 28; i++) {
    const fx = rng() * w;
    const fy = h * (0.48 + rng() * 0.46);
    const fr = 4 + rng() * 14;
    const g = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, fr);
    g.addColorStop(0, hexToRgba(spec.palette.highlight, 0.85));
    g.addColorStop(0.35, hexToRgba(spec.palette.highlight, 0.25));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function renderCyberNeon(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  const horizonY = h * 0.58;
  drawSky(ctx, w, h, spec);
  drawStars(ctx, w, h, { ...spec, hasStars: true }, rng);

  // Retro sliced glowing sun
  const cx = w * 0.5;
  const cy = horizonY - h * 0.08;
  const r = Math.min(w, h) * 0.19;
  const halo = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 2.5);
  halo.addColorStop(0, hexToRgba(spec.palette.highlight, 0.55));
  halo.addColorStop(0.5, hexToRgba(spec.palette.accent, 0.14));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const sg = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  sg.addColorStop(0, '#fff29c');
  sg.addColorStop(0.45, '#ff6ec7');
  sg.addColorStop(1, '#6a2cff');
  ctx.fillStyle = sg;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  for (let i = 0; i < 6; i++) {
    const sy = cy + r * (0.08 + i * 0.15);
    ctx.fillStyle = spec.palette.skyMid;
    ctx.fillRect(cx - r, sy, r * 2, 2 + i * 2.5);
  }
  ctx.restore();

  // Jagged neon ridges + skyline
  drawRidgeLayer(ctx, w, h, horizonY + 8, h * 0.14, spec.palette.farRidge, spec.palette.nearRidge, spec.seed + 11, hexToRgba(spec.palette.accent, 0.65));
  drawHeroSubject(ctx, w, h, horizonY, { ...spec, heroSubject: spec.heroSubject === 'none' ? 'skyline' : spec.heroSubject });

  // Perspective grid floor
  ctx.fillStyle = '#060510';
  ctx.fillRect(0, horizonY, w, h - horizonY);
  const floorGlow = ctx.createLinearGradient(0, horizonY, 0, horizonY + h * 0.16);
  floorGlow.addColorStop(0, hexToRgba(spec.palette.accent, 0.48));
  floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = floorGlow;
  ctx.fillRect(0, horizonY, w, h * 0.16);

  ctx.strokeStyle = hexToRgba(spec.palette.accent, 0.65);
  ctx.lineWidth = 1.4;
  for (let i = -14; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + i * 18, horizonY);
    ctx.lineTo(w * 0.5 + i * 195, h);
    ctx.stroke();
  }
  for (let j = 1; j <= 16; j++) {
    const t = Math.pow(j / 16, 1.9);
    const y = horizonY + t * (h - horizonY);
    ctx.strokeStyle = hexToRgba(spec.palette.highlight, 0.25 + t * 0.55);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  drawFilmGrain(ctx, w, h, spec.seed, 0.05);
  drawVignette(ctx, w, h, 0.44);
}

function renderBlueprint(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#0a2540');
  g.addColorStop(1, '#071a30');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Minor & major CAD grid
  ctx.strokeStyle = 'rgba(125,211,252,0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(125,211,252,0.18)';
  for (let x = 0; x < w; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y < h; y += 128) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // Border frame & tick marks
  ctx.strokeStyle = 'rgba(186,230,253,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  // Orthographic concentric target rings & technical arcs
  const cx = w * 0.5;
  const cy = h * 0.5;
  const minD = Math.min(w, h);
  for (const frac of [0.14, 0.24, 0.34, 0.41]) {
    ctx.strokeStyle = frac === 0.24 ? 'rgba(56,189,248,0.85)' : 'rgba(186,230,253,0.38)';
    ctx.lineWidth = frac === 0.24 ? 2 : 1.2;
    ctx.setLineDash(frac === 0.34 ? [8, 6] : []);
    ctx.beginPath();
    ctx.arc(cx, cy, minD * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Center axes
  ctx.strokeStyle = 'rgba(186,230,253,0.35)';
  ctx.beginPath();
  ctx.moveTo(64, cy); ctx.lineTo(w - 64, cy);
  ctx.moveTo(cx, 64); ctx.lineTo(cx, h - 64);
  ctx.stroke();

  // Centered hero schematic right inside orthographic rings
  ctx.save();
  ctx.translate(w * 0.2, 0);
  ctx.globalAlpha = 0.92;
  drawHeroSubject(ctx, w, h, h * 0.64, {
    ...spec,
    celestial: { ...spec.celestial, x: 0.85, y: 0.2, size: 0.05 },
    heroSubject: spec.heroSubject === 'none' ? 'rocket' : spec.heroSubject,
    palette: {
      ...spec.palette,
      nearRidge: 'rgba(14,165,233,0.18)',
      midRidge: 'rgba(56,189,248,0.28)',
      highlight: '#7dd3fc',
      accent: '#38bdf8',
    },
  });
  ctx.restore();

  // Center diagonal callout ticks
  ctx.strokeStyle = 'rgba(125,211,252,0.5)';
  ctx.lineWidth = 1.2;
  for (let a = 0; a < 8; a++) {
    const ang = (a * Math.PI) / 4;
    const r0 = minD * 0.39;
    const r1 = minD * 0.43;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
  }

  // Title block
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '600 18px ui-monospace, monospace';
  ctx.fillText(`NOESIS STUDIO 3.0  ·  ${spec.title.toUpperCase()}`, 56, h - 58);
  ctx.fillStyle = 'rgba(186,230,253,0.68)';
  ctx.font = '400 13px ui-monospace, monospace';
  ctx.fillText(`REF #${spec.seed}  ·  SCALE 1:100  ·  ${w}×${h}PX`, w - 340, h - 58);
}

function renderGeometricOrPoster(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, spec.palette.skyTop);
  bg.addColorStop(0.55, spec.palette.skyMid);
  bg.addColorStop(1, spec.palette.nearRidge);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft ambient corner blooms
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const bloom1 = ctx.createRadialGradient(w * 0.22, h * 0.22, 10, w * 0.22, h * 0.22, Math.max(w, h) * 0.55);
  bloom1.addColorStop(0, hexToRgba(spec.palette.accent, 0.34));
  bloom1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom1;
  ctx.fillRect(0, 0, w, h);

  const bloom2 = ctx.createRadialGradient(w * 0.82, h * 0.68, 10, w * 0.82, h * 0.68, Math.max(w, h) * 0.5);
  bloom2.addColorStop(0, hexToRgba(spec.palette.highlight, 0.22));
  bloom2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom2;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Balanced Swiss / Bauhaus overlapping arcs & translucent discs (no forced sun)
  const minD = Math.min(w, h);
  const cx = w * (0.44 + (rng() - 0.5) * 0.14);
  const cy = h * 0.42;
  const shapes = [
    { r: minD * 0.28, dx: -minD * 0.08, dy: 0, color: spec.palette.accent, alpha: 0.72 },
    { r: minD * 0.22, dx: minD * 0.11, dy: minD * 0.05, color: spec.palette.highlight, alpha: 0.55 },
    { r: minD * 0.14, dx: -minD * 0.02, dy: -minD * 0.12, color: spec.palette.sunColor, alpha: 0.82 },
  ];
  for (const sh of shapes) {
    const sg = ctx.createLinearGradient(cx + sh.dx - sh.r, cy + sh.dy - sh.r, cx + sh.dx + sh.r, cy + sh.dy + sh.r);
    sg.addColorStop(0, hexToRgba(sh.color, sh.alpha));
    sg.addColorStop(1, hexToRgba(mixHex(sh.color, spec.palette.skyTop, 0.55), sh.alpha * 0.45));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(cx + sh.dx, cy + sh.dy, sh.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp architectural concentric rings
  ctx.save();
  ctx.strokeStyle = hexToRgba(spec.palette.sunColor, 0.28);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, minD * 0.34, -Math.PI * 0.2, Math.PI * 1.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, minD * 0.39, Math.PI * 0.65, Math.PI * 1.8);
  ctx.stroke();
  ctx.restore();

  // Subtle curved bottom wave plinth
  ctx.fillStyle = hexToRgba(spec.palette.nearRidge, 0.88);
  ctx.beginPath();
  ctx.moveTo(0, h * 0.78);
  ctx.bezierCurveTo(w * 0.3, h * 0.68, w * 0.65, h * 0.88, w, h * 0.74);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  if (spec.style === 'editorial' || spec.style === 'minimal') {
    const pad = Math.round(minD * 0.075);
    ctx.fillStyle = hexToRgba(spec.palette.sunColor, 0.94);
    ctx.font = `700 ${Math.round(minD * 0.05)}px system-ui, sans-serif`;
    ctx.fillText(spec.posterLabel || spec.title.toUpperCase().slice(0, 22), pad, h - pad - 28);
    ctx.fillStyle = hexToRgba(spec.palette.accent, 0.85);
    ctx.font = `500 ${Math.round(minD * 0.022)}px system-ui, sans-serif`;
    ctx.fillText(spec.posterSubtitle || 'NOESIS STUDIO 3.0 EDITION', pad, h - pad);
  }

  drawFilmGrain(ctx, w, h, spec.seed, 0.036);
  drawVignette(ctx, w, h, 0.26);
}

function renderDeepSpace(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#040611');
  bg.addColorStop(0.5, '#0a0f24');
  bg.addColorStop(1, '#080518');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal nebula dust blooms (no sunset!)
  const nebColors = [
    spec.palette.accent || '#38bdf8',
    '#7c3aed',
    '#0ea5e9',
    '#ec4899',
    '#2dd4bf',
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    const nx = w * (0.08 + t * 0.84) + (rng() - 0.5) * w * 0.18;
    const ny = h * (0.82 - t * 0.64) + (rng() - 0.5) * h * 0.22;
    const nr = Math.min(w, h) * (0.18 + rng() * 0.26);
    const ng = ctx.createRadialGradient(nx, ny, nr * 0.04, nx, ny, nr);
    const col = nebColors[i % nebColors.length];
    ng.addColorStop(0, hexToRgba(col, 0.22));
    ng.addColorStop(0.45, hexToRgba(col, 0.09));
    ng.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Multi-tier crisp starfield
  const starCount = 260;
  for (let i = 0; i < starCount; i++) {
    const sx = rng() * w;
    const sy = rng() * h;
    const sr = 0.5 + Math.pow(rng(), 3.2) * 2.8;
    const tint = i % 7 === 0 ? '#a5f3fc' : i % 11 === 0 ? '#e9d5ff' : '#f8fafc';
    ctx.fillStyle = hexToRgba(tint, 0.32 + rng() * 0.68);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    if (sr > 2.2) {
      ctx.save();
      ctx.strokeStyle = hexToRgba(tint, 0.55);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - sr * 5, sy);
      ctx.lineTo(sx + sr * 5, sy);
      ctx.moveTo(sx, sy - sr * 5);
      ctx.lineTo(sx, sy + sr * 5);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Shooting comet with tapered glowing tail
  const cx0 = w * 0.78;
  const cy0 = h * 0.22;
  const cometGrad = ctx.createLinearGradient(cx0, cy0, cx0 + w * 0.16, cy0 - h * 0.12);
  cometGrad.addColorStop(0, 'rgba(224,242,254,0.92)');
  cometGrad.addColorStop(0.25, 'rgba(56,189,248,0.45)');
  cometGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.strokeStyle = cometGrad;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx0, cy0);
  ctx.lineTo(cx0 + w * 0.16, cy0 - h * 0.12);
  ctx.stroke();
  ctx.fillStyle = '#f0f9ff';
  ctx.beginPath();
  ctx.arc(cx0, cy0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Ringed gas giant in golden ratio position
  const minD = Math.min(w, h);
  const px = w * 0.44;
  const py = h * 0.52;
  const pr = minD * 0.2;
  const tilt = -0.3;

  // Atmospheric rim bloom behind planet
  const halo = ctx.createRadialGradient(px, py, pr * 0.85, px, py, pr * 1.9);
  halo.addColorStop(0, hexToRgba('#38bdf8', 0.34));
  halo.addColorStop(0.5, hexToRgba('#818cf8', 0.14));
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, pr * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Back half of planetary rings
  const drawRingArc = (startAngle: number, endAngle: number) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    for (let r = 0; r < 5; r++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, pr * (1.42 + r * 0.14), pr * (0.34 + r * 0.036), 0, startAngle, endAngle);
      ctx.strokeStyle = r % 2 === 0 ? hexToRgba('#bae6fd', 0.46 - r * 0.06) : hexToRgba('#c4b5fd', 0.32 - r * 0.04);
      ctx.lineWidth = Math.max(2, pr * (0.075 - r * 0.008));
      ctx.stroke();
    }
    ctx.restore();
  };
  drawRingArc(Math.PI, Math.PI * 2);

  // Planet sphere with curved atmospheric bands
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.clip();
  const pg = ctx.createLinearGradient(px - pr, py - pr, px + pr, py + pr);
  pg.addColorStop(0, '#bae6fd');
  pg.addColorStop(0.28, '#38bdf8');
  pg.addColorStop(0.62, '#1e3a8a');
  pg.addColorStop(1, '#050816');
  ctx.fillStyle = pg;
  ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);

  // Smooth swirled gas bands
  for (let b = 0; b < 8; b++) {
    const by = py - pr * 0.78 + (b / 7) * pr * 1.56;
    ctx.strokeStyle = b % 2 === 0 ? 'rgba(224,242,254,0.16)' : 'rgba(129,140,248,0.14)';
    ctx.lineWidth = pr * (0.08 + (b % 3) * 0.03);
    ctx.beginPath();
    ctx.moveTo(px - pr * 1.2, by - 8);
    ctx.bezierCurveTo(px - pr * 0.3, by + 18, px + pr * 0.4, by - 14, px + pr * 1.2, by + 10);
    ctx.stroke();
  }

  // Deep shadow terminator crescent
  const term = ctx.createRadialGradient(px - pr * 0.48, py - pr * 0.42, pr * 0.15, px + pr * 0.18, py + pr * 0.18, pr * 1.25);
  term.addColorStop(0, 'rgba(255,255,255,0.2)');
  term.addColorStop(0.48, 'rgba(0,0,0,0)');
  term.addColorStop(1, 'rgba(2,4,14,0.88)');
  ctx.fillStyle = term;
  ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  ctx.restore();

  // Front half of planetary rings
  drawRingArc(0, Math.PI);

  // Small distant icy moon
  const mx = w * 0.22;
  const my = h * 0.26;
  const mr = minD * 0.048;
  const mg = ctx.createRadialGradient(mx - mr * 0.35, my - mr * 0.35, mr * 0.1, mx, my, mr);
  mg.addColorStop(0, '#f1f5f9');
  mg.addColorStop(0.65, '#94a3b8');
  mg.addColorStop(1, '#0f172a');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();

  drawFilmGrain(ctx, w, h, spec.seed, 0.032);
  drawVignette(ctx, w, h, 0.34);
}

function renderOceanUnderwater(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0ea5b7');
  bg.addColorStop(0.24, '#0c6b86');
  bg.addColorStop(0.62, '#073b5c');
  bg.addColorStop(1, '#03192b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Shimmering surface caustic ceiling
  const surf = ctx.createRadialGradient(w * 0.5, -h * 0.08, 10, w * 0.5, h * 0.08, w * 0.72);
  surf.addColorStop(0, 'rgba(207,250,254,0.68)');
  surf.addColorStop(0.35, 'rgba(34,211,238,0.28)');
  surf.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = surf;
  ctx.fillRect(0, 0, w, h);

  // Diagonal volumetric underwater light shafts
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i++) {
    const x = w * (0.08 + i * 0.14);
    const beamW = w * (0.045 + rng() * 0.055);
    const spread = w * 0.14;
    const beam = ctx.createLinearGradient(x, 0, x + spread * 0.5, h * 0.85);
    beam.addColorStop(0, `rgba(165,243,252,${(0.18 + rng() * 0.12).toFixed(3)})`);
    beam.addColorStop(0.55, 'rgba(34,211,238,0.06)');
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + beamW, 0);
    ctx.lineTo(x + beamW + spread, h * 0.88);
    ctx.lineTo(x + spread * 0.3, h * 0.88);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // School of distant gracefully curved fish silhouettes
  ctx.save();
  const schoolX = w * 0.24;
  const schoolY = h * 0.36;
  ctx.fillStyle = 'rgba(10,36,58,0.42)';
  for (let f = 0; f < 16; f++) {
    const fx = schoolX + (rng() - 0.5) * w * 0.24;
    const fy = schoolY + (rng() - 0.5) * h * 0.12;
    const fs = 6 + rng() * 7;
    ctx.beginPath();
    ctx.ellipse(fx, fy, fs, fs * 0.42, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fx - fs * 0.8, fy);
    ctx.lineTo(fx - fs * 1.45, fy - fs * 0.45);
    ctx.lineTo(fx - fs * 1.45, fy + fs * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Softly undulating seabed contours (zero blocky edges)
  const drawSeabed = (yBase: number, color: string, seedOff: number) => {
    const n = makeNoise1D(spec.seed + seedOff);
    ctx.beginPath();
    ctx.moveTo(0, h);
    const steps = 64;
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= steps; i++) {
      const x = (i / steps) * w;
      const y = yBase + Math.sin(x * 0.008 + seedOff) * 28 + (n(x * 0.006) - 0.5) * 42;
      pts.push([x, y]);
    }
    ctx.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    }
    ctx.lineTo(w, pts[pts.length - 1][1]);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  drawSeabed(h * 0.76, '#052c44', 11);
  drawSeabed(h * 0.86, '#031d2f', 29);

  // Flowing kelp strands on sides
  const drawKelp = (kx: number, kh: number, color: string) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(kx, h);
    ctx.bezierCurveTo(kx - 22, h - kh * 0.35, kx + 28, h - kh * 0.65, kx - 12, h - kh);
    ctx.stroke();
    for (let l = 1; l <= 6; l++) {
      const t = l / 7;
      const ly = h - kh * t;
      const side = l % 2 === 0 ? 1 : -1;
      const lx = kx + Math.sin(t * Math.PI * 2) * 14;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.quadraticCurveTo(lx + side * 26, ly - 10, lx + side * 34, ly - 24);
      ctx.quadraticCurveTo(lx + side * 12, ly - 16, lx, ly);
      ctx.fill();
    }
    ctx.restore();
  };
  for (let i = 0; i < 6; i++) {
    const leftSide = i < 3;
    const kx = leftSide ? w * (0.04 + i * 0.055) : w * (0.82 + (i - 3) * 0.06);
    drawKelp(kx, h * (0.28 + rng() * 0.22), leftSide ? 'rgba(6,78,89,0.75)' : 'rgba(5,56,74,0.82)');
  }

  // Luminous translucent bioluminescent jellyfish
  const drawJelly = (jx: number, jy: number, jr: number, tint: string, core: string) => {
    ctx.save();
    const glow = ctx.createRadialGradient(jx, jy, jr * 0.1, jx, jy, jr * 2.5);
    glow.addColorStop(0, hexToRgba(tint, 0.38));
    glow.addColorStop(0.55, hexToRgba(core, 0.12));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(jx, jy, jr * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Flowing curved tentacles
    for (let t = -3; t <= 3; t++) {
      const tx = jx + t * (jr * 0.24);
      const len = jr * (1.8 + Math.abs(t) * 0.15 + rng() * 0.6);
      const sway = (rng() - 0.5) * jr * 0.9;
      ctx.strokeStyle = hexToRgba(tint, 0.48);
      ctx.lineWidth = Math.max(1.2, jr * 0.032);
      ctx.beginPath();
      ctx.moveTo(tx, jy + jr * 0.12);
      ctx.bezierCurveTo(tx + sway, jy + len * 0.38, tx - sway * 0.8, jy + len * 0.72, tx + sway * 0.5, jy + len);
      ctx.stroke();
    }

    // Translucent curved bell dome
    const bell = ctx.createRadialGradient(jx, jy - jr * 0.35, jr * 0.05, jx, jy, jr);
    bell.addColorStop(0, hexToRgba('#f0fdfa', 0.92));
    bell.addColorStop(0.45, hexToRgba(tint, 0.72));
    bell.addColorStop(1, hexToRgba(core, 0.22));
    ctx.fillStyle = bell;
    ctx.beginPath();
    ctx.moveTo(jx - jr, jy + jr * 0.12);
    ctx.bezierCurveTo(jx - jr, jy - jr * 1.05, jx + jr, jy - jr * 1.05, jx + jr, jy + jr * 0.12);
    ctx.bezierCurveTo(jx + jr * 0.45, jy + jr * 0.34, jx - jr * 0.45, jy + jr * 0.34, jx - jr, jy + jr * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hexToRgba('#ccfbf1', 0.72);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  };

  const minD = Math.min(w, h);
  drawJelly(w * 0.54, h * 0.42, minD * 0.12, '#2dd4bf', '#0ea5e9');
  drawJelly(w * 0.76, h * 0.29, minD * 0.068, '#a78bfa', '#38bdf8');
  drawJelly(w * 0.32, h * 0.62, minD * 0.058, '#67e8f9', '#14b8a6');

  // Rising shimmering bubbles
  for (let b = 0; b < 46; b++) {
    const bx = rng() * w;
    const by = rng() * h;
    const br = 2 + Math.pow(rng(), 2) * 10;
    ctx.strokeStyle = `rgba(207,250,254,${(0.18 + rng() * 0.34).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.32, by - br * 0.32, br * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFilmGrain(ctx, w, h, spec.seed, 0.028);
  drawVignette(ctx, w, h, 0.28);
}

function renderCityNight(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  const horizonY = h * 0.67;

  // Deep indigo-cyan rainy night sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#070b18');
  sky.addColorStop(0.55, '#121d3a');
  sky.addColorStop(1, '#1d3b5c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY);

  // Soft cyan/violet city glow bloom along skyline horizon
  const glow = ctx.createRadialGradient(w * 0.5, horizonY, 20, w * 0.5, horizonY, w * 0.62);
  glow.addColorStop(0, hexToRgba(spec.palette.accent || '#38bdf8', 0.34));
  glow.addColorStop(0.5, hexToRgba('#7c3aed', 0.16));
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, horizonY);

  // Pale moon halo behind misty clouds
  const mx = w * 0.74;
  const my = h * 0.22;
  const mr = Math.min(w, h) * 0.055;
  const mGlow = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.5);
  mGlow.addColorStop(0, 'rgba(224,242,254,0.45)');
  mGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mGlow;
  ctx.beginPath();
  ctx.arc(mx, my, mr * 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2f1ff';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();

  const drawTowerLayer = (count: number, minH: number, maxH: number, baseCol: string, winAlpha: number) => {
    let x = -10;
    while (x < w + 20) {
      const tw = (w / count) * (0.72 + rng() * 0.75);
      const th = minH + rng() * (maxH - minH);
      const ty = horizonY - th;
      const bGrad = ctx.createLinearGradient(x, ty, x + tw, horizonY);
      bGrad.addColorStop(0, mixHex(baseCol, '#38bdf8', 0.08));
      bGrad.addColorStop(1, baseCol);
      ctx.fillStyle = bGrad;
      ctx.fillRect(x, ty, tw, th + 2);

      // Clean lit rooftop rim & antenna beacon
      if (rng() > 0.55) {
        ctx.fillStyle = rng() > 0.5 ? hexToRgba('#22d3ee', 0.75) : hexToRgba('#f472b6', 0.65);
        ctx.fillRect(x + 2, ty, tw - 4, 2.5);
      }
      if (rng() > 0.65) {
        ctx.strokeStyle = 'rgba(148,163,184,0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + tw * 0.5, ty);
        ctx.lineTo(x + tw * 0.5, ty - 28 - rng() * 24);
        ctx.stroke();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(x + tw * 0.5, ty - 28 - rng() * 10, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp micro-windows
      const cols = Math.max(2, Math.floor((tw - 10) / 10));
      const rows = Math.max(3, Math.floor((th - 18) / 14));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rng() > 0.42) continue;
          const wx = x + 6 + c * ((tw - 12) / cols);
          const wy = ty + 10 + r * 14;
          const pick = rng();
          ctx.fillStyle =
            pick > 0.78
              ? `rgba(103,232,249,${winAlpha})`
              : pick > 0.55
                ? `rgba(244,114,182,${winAlpha * 0.75})`
                : `rgba(254,243,199,${winAlpha * 0.88})`;
          ctx.fillRect(wx, wy, Math.max(2.5, (tw - 16) / cols * 0.55), 5.5);
        }
      }
      x += tw + rng() * 10;
    }
  };

  drawTowerLayer(18, h * 0.18, h * 0.44, '#13203d', 0.36);
  drawMistBand(ctx, w, horizonY - h * 0.08, h * 0.1, '#22d3ee', 0.14);
  drawTowerLayer(12, h * 0.14, h * 0.38, '#0b1328', 0.68);

  // Mirror skyline onto wet rainy water/street below horizon
  const snap = document.createElement('canvas');
  snap.width = w;
  snap.height = Math.round(horizonY);
  snap.getContext('2d')?.drawImage(ctx.canvas, 0, 0, w, horizonY, 0, 0, w, horizonY);

  ctx.fillStyle = '#050a14';
  ctx.fillRect(0, horizonY, w, h - horizonY);
  ctx.save();
  ctx.translate(0, horizonY);
  ctx.scale(1, -0.58);
  ctx.globalAlpha = 0.56;
  ctx.drawImage(snap, 0, -horizonY);
  ctx.restore();
  // Soft depth vignette on wet reflection
  const reflFade = ctx.createLinearGradient(0, horizonY, 0, h);
  reflFade.addColorStop(0, 'rgba(5,10,20,0.12)');
  reflFade.addColorStop(1, 'rgba(5,10,20,0.82)');
  ctx.fillStyle = reflFade;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Horizontal wet shimmer ripples
  for (let y = horizonY + 4; y < h; y += 5) {
    const t = (y - horizonY) / (h - horizonY);
    ctx.fillStyle = y % 10 === 0 ? `rgba(56,189,248,${(0.08 * (1 - t)).toFixed(3)})` : `rgba(244,114,182,${(0.06 * (1 - t)).toFixed(3)})`;
    const rx = (rng() * 0.4) * w;
    ctx.fillRect(rx, y, w * (0.2 + rng() * 0.55), 1.6);
  }

  // Soft foreground bokeh rain lights
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let b = 0; b < 20; b++) {
    const bx = rng() * w;
    const by = horizonY + rng() * (h - horizonY) * 0.85;
    const br = 8 + rng() * 24;
    const col = b % 2 === 0 ? '#38bdf8' : b % 3 === 0 ? '#f472b6' : '#fef08a';
    const bg = ctx.createRadialGradient(bx, by, 1, bx, by, br);
    bg.addColorStop(0, hexToRgba(col, 0.28));
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle angled rain streaks
  ctx.save();
  ctx.strokeStyle = 'rgba(224,242,254,0.14)';
  ctx.lineWidth = 1;
  for (let r = 0; r < 110; r++) {
    const rx = rng() * w;
    const ry = rng() * h;
    const len = 18 + rng() * 26;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 4, ry + len);
    ctx.stroke();
  }
  ctx.restore();

  drawFilmGrain(ctx, w, h, spec.seed, 0.032);
  drawVignette(ctx, w, h, 0.32);
}

function renderAbstractFluid(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, spec.palette.skyTop);
  bg.addColorStop(0.5, spec.palette.skyMid);
  bg.addColorStop(1, spec.palette.nearRidge);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const ribbonColors = [
    spec.palette.accent,
    spec.palette.skyHorizon,
    spec.palette.highlight,
    mixHex(spec.palette.accent, '#7c3aed', 0.45),
    spec.palette.sunGlow,
    mixHex(spec.palette.skyMid, spec.palette.accent, 0.6),
  ];

  // Layered mesh-gradient atmospheric glow blooms
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 6; i++) {
    const gx = rng() * w;
    const gy = rng() * h;
    const gr = Math.max(w, h) * (0.34 + rng() * 0.25);
    const gg = ctx.createRadialGradient(gx, gy, 10, gx, gy, gr);
    gg.addColorStop(0, hexToRgba(ribbonColors[i % ribbonColors.length], 0.28));
    gg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Silky sweeping cubic Bezier fluid waves
  for (let i = 0; i < 6; i++) {
    const yStart = h * (0.12 + i * 0.14);
    const yEnd = h * (0.28 + i * 0.11);
    const cp1y = h * (rng() * 0.9);
    const cp2y = h * (rng() * 0.9);
    const waveCol = ribbonColors[i % ribbonColors.length];
    const wg = ctx.createLinearGradient(0, yStart, w, yEnd + h * 0.35);
    wg.addColorStop(0, hexToRgba(waveCol, 0.42));
    wg.addColorStop(0.5, hexToRgba(spec.palette.highlight, 0.22));
    wg.addColorStop(1, hexToRgba(spec.palette.nearRidge, 0.56));
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(0, yStart);
    ctx.bezierCurveTo(w * 0.32, cp1y, w * 0.68, cp2y, w, yEnd);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Crisp glossy specular crest edge
    ctx.strokeStyle = hexToRgba(spec.palette.sunColor, 0.36);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, yStart);
    ctx.bezierCurveTo(w * 0.32, cp1y, w * 0.68, cp2y, w, yEnd);
    ctx.stroke();
  }

  // Translucent frosted glass orbs with rim specular arcs
  const minD = Math.min(w, h);
  for (let o = 0; o < 4; o++) {
    const ox = w * (0.22 + o * 0.19 + (rng() - 0.5) * 0.08);
    const oy = h * (0.28 + rng() * 0.44);
    const or = minD * (0.075 + rng() * 0.095);
    const og = ctx.createRadialGradient(ox - or * 0.35, oy - or * 0.35, or * 0.06, ox, oy, or);
    og.addColorStop(0, 'rgba(255,255,255,0.48)');
    og.addColorStop(0.35, hexToRgba(ribbonColors[o % ribbonColors.length], 0.24));
    og.addColorStop(0.85, hexToRgba(spec.palette.skyTop, 0.2));
    og.addColorStop(1, 'rgba(255,255,255,0.34)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(ox, oy, or, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ox, oy, or, -Math.PI * 0.9, -Math.PI * 0.18);
    ctx.stroke();
  }

  drawFilmGrain(ctx, w, h, spec.seed, 0.03);
  drawVignette(ctx, w, h, 0.22);
}

function renderBotanical(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#103b31');
  bg.addColorStop(0.45, '#0b2923');
  bg.addColorStop(1, '#051613');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit emerald canopy bloom & shafts
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const sunBloom = ctx.createRadialGradient(w * 0.26, h * 0.14, 15, w * 0.26, h * 0.14, Math.max(w, h) * 0.72);
  sunBloom.addColorStop(0, 'rgba(236,253,245,0.42)');
  sunBloom.addColorStop(0.38, 'rgba(110,231,183,0.18)');
  sunBloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sunBloom;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 5; i++) {
    const x = w * (0.05 + i * 0.14);
    const sg = ctx.createLinearGradient(x, 0, x + w * 0.35, h * 0.9);
    sg.addColorStop(0, 'rgba(217,249,157,0.14)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 70, 0);
    ctx.lineTo(x + w * 0.42, h);
    ctx.lineTo(x + w * 0.22, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const drawLeaf = (lx: number, ly: number, len: number, width: number, angle: number, col1: string, col2: string, alpha: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    const lg = ctx.createLinearGradient(0, 0, 0, -len);
    lg.addColorStop(0, col1);
    lg.addColorStop(1, col2);
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-width, -len * 0.3, -width * 0.85, -len * 0.78, 0, -len);
    ctx.bezierCurveTo(width * 0.85, -len * 0.78, width, -len * 0.3, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Central vein & gentle lateral veins
    ctx.strokeStyle = 'rgba(236,253,245,0.28)';
    ctx.lineWidth = Math.max(1, len * 0.012);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -len * 0.92);
    ctx.stroke();
    for (let v = 1; v <= 4; v++) {
      const vy = -len * (v * 0.18);
      const vw = width * (0.62 - v * 0.09);
      ctx.beginPath();
      ctx.moveTo(0, vy);
      ctx.quadraticCurveTo(-vw * 0.5, vy - 8, -vw, vy - 18);
      ctx.moveTo(0, vy);
      ctx.quadraticCurveTo(vw * 0.5, vy - 8, vw, vy - 18);
      ctx.stroke();
    }
    ctx.restore();
  };

  const minD = Math.min(w, h);
  // Soft deep background leaves for lush atmospheric depth
  for (let i = 0; i < 10; i++) {
    drawLeaf(
      rng() * w,
      h * (0.78 + rng() * 0.35),
      minD * (0.34 + rng() * 0.25),
      minD * (0.1 + rng() * 0.07),
      (rng() - 0.5) * 1.4,
      '#064e3b',
      '#10b981',
      0.34
    );
  }

  // Crisp foreground framed botanical composition
  const foregroundLeaves = [
    { x: w * 0.08, y: h * 1.02, len: minD * 0.56, wid: minD * 0.18, ang: 0.34, c1: '#064e3b', c2: '#34d399' },
    { x: w * 0.22, y: h * 1.04, len: minD * 0.44, wid: minD * 0.15, ang: 0.52, c1: '#065f46', c2: '#6ee7b7' },
    { x: w * 0.92, y: h * 1.02, len: minD * 0.58, wid: minD * 0.19, ang: -0.36, c1: '#064e3b', c2: '#34d399' },
    { x: w * 0.78, y: h * 1.04, len: minD * 0.42, wid: minD * 0.14, ang: -0.58, c1: '#047857', c2: '#a7f3d0' },
    { x: -w * 0.04, y: h * 0.32, len: minD * 0.48, wid: minD * 0.15, ang: 1.95, c1: '#065f46', c2: '#6ee7b7' },
    { x: w * 1.04, y: h * 0.24, len: minD * 0.46, wid: minD * 0.14, ang: -2.02, c1: '#064e3b', c2: '#34d399' },
    { x: w * 0.5, y: h * 1.08, len: minD * 0.36, wid: minD * 0.12, ang: 0.08, c1: '#14532d', c2: '#86efac' },
  ];
  for (const lf of foregroundLeaves) {
    drawLeaf(lf.x, lf.y, lf.len, lf.wid, lf.ang, lf.c1, lf.c2, 0.92);
  }

  // Sunlit pollen bokeh & floating motes
  for (let p = 0; p < 28; p++) {
    const px = rng() * w;
    const py = rng() * h;
    const pr = 4 + rng() * 18;
    const pg = ctx.createRadialGradient(px, py, 0.5, px, py, pr);
    pg.addColorStop(0, 'rgba(236,253,245,0.45)');
    pg.addColorStop(0.6, 'rgba(167,243,208,0.14)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFilmGrain(ctx, w, h, spec.seed, 0.028);
  drawVignette(ctx, w, h, 0.24);
}

function renderArcticAurora(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  const horizonY = h * 0.64;

  // Polar midnight sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#04091a');
  sky.addColorStop(0.6, '#091f38');
  sky.addColorStop(1, '#123e54');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY);

  // Shimmering polar stars
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(241,245,249,${(0.28 + rng() * 0.72).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(rng() * w, rng() * horizonY * 0.88, 0.6 + rng() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sweeping multi-ribbon aurora borealis curtains
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const ribbons = [
    { y0: h * 0.36, y1: h * 0.22, amp: h * 0.14, colTop: '#a78bfa', colBot: '#34d399', height: h * 0.28 },
    { y0: h * 0.44, y1: h * 0.28, amp: h * 0.1, colTop: '#38bdf8', colBot: '#2dd4bf', height: h * 0.24 },
  ];
  for (const rb of ribbons) {
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = t * w;
      const waveY = rb.y0 + (rb.y1 - rb.y0) * t + Math.sin(t * Math.PI * 2.4 + spec.seed * 0.01) * rb.amp * 0.5;
      const strength = Math.sin(t * Math.PI) * (0.45 + 0.55 * Math.sin(t * 14));
      if (strength < 0.05) continue;
      const ag = ctx.createLinearGradient(x, waveY - rb.height, x, waveY + 12);
      ag.addColorStop(0, 'rgba(0,0,0,0)');
      ag.addColorStop(0.4, hexToRgba(rb.colTop, 0.22 * strength));
      ag.addColorStop(0.8, hexToRgba(rb.colBot, 0.52 * strength));
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.fillRect(x - 6, waveY - rb.height, 14, rb.height + 16);
    }
  }
  ctx.restore();

  // Softly rounded snow-dusted glacial slopes
  const drawSnowHill = (base: number, colTop: string, colBot: string, off: number) => {
    const grad = ctx.createLinearGradient(0, base - 70, 0, h);
    grad.addColorStop(0, colTop);
    grad.addColorStop(1, colBot);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.bezierCurveTo(w * 0.25, base - 65 + off, w * 0.62, base + 24, w, base - 32);
    ctx.lineTo(w, horizonY + 8);
    ctx.lineTo(0, horizonY + 8);
    ctx.closePath();
    ctx.fill();
  };
  drawSnowHill(horizonY - 12, '#3b6d8c', '#12293e', 0);
  drawSnowHill(horizonY + 8, '#7dd3fc', '#1e425e', 30);

  // Mirror aurora across glassy glacial lake
  const snap = document.createElement('canvas');
  snap.width = w;
  snap.height = Math.round(horizonY);
  snap.getContext('2d')?.drawImage(ctx.canvas, 0, 0, w, horizonY, 0, 0, w, horizonY);

  ctx.fillStyle = '#061526';
  ctx.fillRect(0, horizonY, w, h - horizonY);
  ctx.save();
  ctx.translate(0, horizonY);
  ctx.scale(1, -0.62);
  ctx.globalAlpha = 0.68;
  ctx.drawImage(snap, 0, -horizonY);
  ctx.restore();
  const lakeFade = ctx.createLinearGradient(0, horizonY, 0, h);
  lakeFade.addColorStop(0, 'rgba(6,21,38,0.08)');
  lakeFade.addColorStop(1, 'rgba(4,12,24,0.72)');
  ctx.fillStyle = lakeFade;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  for (let y = horizonY + 4; y < h; y += 6) {
    ctx.fillStyle = `rgba(110,231,183,${(0.055 * (1 - (y - horizonY) / (h - horizonY))).toFixed(3)})`;
    ctx.fillRect(rng() * w * 0.3, y, w * (0.35 + rng() * 0.45), 1.5);
  }

  drawFilmGrain(ctx, w, h, spec.seed, 0.03);
  drawVignette(ctx, w, h, 0.26);
}

function renderCozyInterior(ctx: CanvasRenderingContext2D, w: number, h: number, spec: StudioArtSpec) {
  const rng = makeRng(spec.seed);
  // Warm architectural plaster wall
  const wall = ctx.createLinearGradient(0, 0, w, h);
  wall.addColorStop(0, '#273447');
  wall.addColorStop(0.55, '#1e293b');
  wall.addColorStop(1, '#111827');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, h);

  const floorY = h * 0.78;
  // Subtle hardwood floor plane
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, '#3b2c25');
  floor.addColorStop(1, '#1e1613');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);

  // Tall arched window overlooking cool starry night sky
  const winW = Math.min(w * 0.38, 360);
  const winH = h * 0.52;
  const winX = w * 0.5 - winW * 0.5;
  const winY = h * 0.14;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(winX, winY + winH);
  ctx.lineTo(winX, winY + winW * 0.5);
  ctx.arc(winX + winW * 0.5, winY + winW * 0.5, winW * 0.5, Math.PI, 0);
  ctx.lineTo(winX + winW, winY + winH);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  const nSky = ctx.createLinearGradient(winX, winY, winX, winY + winH);
  nSky.addColorStop(0, '#09142b');
  nSky.addColorStop(0.65, '#1d3b5e');
  nSky.addColorStop(1, '#3b6d8c');
  ctx.fillStyle = nSky;
  ctx.fillRect(winX, winY, winW, winH);
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = `rgba(241,245,249,${(0.35 + rng() * 0.65).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(winX + rng() * winW, winY + rng() * winH * 0.78, 0.8 + rng() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crescent moon inside window
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(winX + winW * 0.68, winY + winH * 0.28, winW * 0.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#112545';
  ctx.beginPath();
  ctx.arc(winX + winW * 0.71, winY + winH * 0.26, winW * 0.08, 0, Math.PI * 2);
  ctx.fill();
  // Window mullions
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(winX + winW * 0.5, winY);
  ctx.lineTo(winX + winW * 0.5, winY + winH);
  ctx.moveTo(winX, winY + winH * 0.58);
  ctx.lineTo(winX + winW, winY + winH * 0.58);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.restore();

  // Hanging warm pendant lamp & soft wall cone glow
  const lx = w * 0.26;
  const ly = h * 0.26;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(lx, 0);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  const cone = ctx.createRadialGradient(lx, ly + 18, 12, lx, ly + h * 0.24, h * 0.48);
  cone.addColorStop(0, 'rgba(254,243,199,0.5)');
  cone.addColorStop(0.42, 'rgba(251,191,36,0.16)');
  cone.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.arc(lx, ly + h * 0.2, h * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(lx, ly + 16, 26, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(lx, ly + 18, 8, 0, Math.PI * 2);
  ctx.fill();

  // Ground contact shadows under furniture so everything feels anchored
  const drawFloorShadow = (sx: number, sw: number) => {
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(sx, floorY + 18, sw, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  };

  // Minimal framed art print on right wall for balance
  const fx = w * 0.72;
  const fy = h * 0.24;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(fx - 46, fy, 92, 118, 6);
  ctx.fill();
  ctx.fillStyle = '#1e3a5f';
  ctx.fillRect(fx - 38, fy + 8, 76, 102);
  ctx.fillStyle = '#5eead4';
  ctx.beginPath();
  ctx.arc(fx, fy + 48, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b1d2e';
  ctx.beginPath();
  ctx.moveTo(fx - 38, fy + 110);
  ctx.bezierCurveTo(fx - 12, fy + 76, fx + 18, fy + 88, fx + 38, fy + 70);
  ctx.lineTo(fx + 38, fy + 110);
  ctx.closePath();
  ctx.fill();

  // Smooth rounded armchair silhouette on floor
  const ax = w * 0.27;
  const ay = floorY - 10;
  drawFloorShadow(ax, 84);
  ctx.fillStyle = '#2d6a6a';
  ctx.beginPath();
  ctx.roundRect(ax - 70, ay - 96, 140, 88, 32);
  ctx.fill();
  ctx.fillStyle = '#1f4e52';
  ctx.beginPath();
  ctx.roundRect(ax - 80, ay - 46, 160, 48, 18);
  ctx.fill();
  ctx.strokeStyle = '#785a46';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(ax - 54, ay);
  ctx.lineTo(ax - 62, ay + 24);
  ctx.moveTo(ax + 54, ay);
  ctx.lineTo(ax + 62, ay + 24);
  ctx.stroke();

  // Side table with steaming ceramic mug
  const tx = w * 0.44;
  drawFloorShadow(tx, 34);
  ctx.fillStyle = '#5c4033';
  ctx.beginPath();
  ctx.roundRect(tx - 38, floorY - 56, 76, 10, 5);
  ctx.fill();
  ctx.fillRect(tx - 5, floorY - 46, 10, 62);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(tx - 12, floorY - 76, 24, 20, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248,250,252,0.45)';
  ctx.lineWidth = 2;
  for (let s = -1; s <= 1; s++) {
    ctx.beginPath();
    ctx.moveTo(tx + s * 6, floorY - 82);
    ctx.bezierCurveTo(tx + s * 6 - 6, floorY - 94, tx + s * 6 + 6, floorY - 104, tx + s * 6, floorY - 116);
    ctx.stroke();
  }

  // Potted indoor plant on right side
  const px = w * 0.78;
  drawFloorShadow(px, 38);
  ctx.fillStyle = '#b4694f';
  ctx.beginPath();
  ctx.moveTo(px - 30, floorY - 52);
  ctx.lineTo(px + 30, floorY - 52);
  ctx.lineTo(px + 22, floorY + 14);
  ctx.lineTo(px - 22, floorY + 14);
  ctx.closePath();
  ctx.fill();
  for (let l = -3; l <= 3; l++) {
    ctx.save();
    ctx.translate(px, floorY - 52);
    ctx.rotate(l * 0.24);
    ctx.fillStyle = l % 2 === 0 ? '#15803d' : '#10b981';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-18, -42, -16, -92, 0, -118 + Math.abs(l) * 14);
    ctx.bezierCurveTo(16, -92, 18, -42, 0, 0);
    ctx.fill();
    ctx.restore();
  }

  drawFilmGrain(ctx, w, h, spec.seed, 0.03);
  drawVignette(ctx, w, h, 0.28);
}

/**
 * Renders a smooth, high-craft PNG Data URL from a StudioArtSpec on a browser Canvas.
 * Routes automatically to 9 distinct non-blocky scene engines so Studio 3.0 isn't stuck on sunsets.
 */
export function renderStudioArtworkToCanvas(
  spec: StudioArtSpec,
  opts?: { focusMode?: boolean; proMode?: boolean }
): HTMLCanvasElement {
  const { w, h } = getDimensions(spec.aspectRatio);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const isPro = Boolean(opts?.proMode || spec.style === 'photorealistic');
  const isFocus = Boolean(opts?.focusMode);
  const scene = spec.sceneType || inferSceneTypeFromPrompt(spec.description, spec.style);

  if (spec.style === 'blueprint') {
    renderBlueprint(ctx, w, h, spec);
    return canvas;
  }
  if (scene === 'deep_space') {
    renderDeepSpace(ctx, w, h, spec);
    return canvas;
  }
  if (scene === 'ocean_underwater') {
    renderOceanUnderwater(ctx, w, h, spec);
    return canvas;
  }
  if (scene === 'city_night') {
    renderCityNight(ctx, w, h, spec);
    return canvas;
  }
  if (scene === 'abstract_fluid') {
    renderAbstractFluid(ctx, w, h, spec);
    return canvas;
  }
  if (scene === 'botanical') {
    renderBotanical(ctx, w, h, spec);
    return canvas;
  }
  if (scene === 'arctic_aurora') {
    renderArcticAurora(ctx, w, h, spec);
    return canvas;
  }
  if (scene === 'cozy_interior') {
    renderCozyInterior(ctx, w, h, spec);
    return canvas;
  }
  if (spec.style === 'cyber') {
    renderCyberNeon(ctx, w, h, spec);
    return canvas;
  }
  if (scene === 'minimal_emblem' || spec.style === 'geometric' || spec.style === 'editorial' || spec.style === 'minimal') {
    renderGeometricOrPoster(ctx, w, h, spec);
    return canvas;
  }

  // Smooth photorealistic / cinematic / architectural / illustrated atmospheric engine
  const rng = makeRng(spec.seed);
  const horizonY = spec.hasWater ? h * 0.62 : h * 0.77;

  drawSky(ctx, w, h, spec);
  drawStars(ctx, w, h, spec, rng);
  drawAurora(ctx, w, h, spec, rng);
  if (isPro || isFocus || spec.style === 'cinematic') {
    drawVolumetricGodRays(ctx, w, h, spec, isFocus ? 9 : 6, isFocus ? 0.1 : 0.075);
  }
  drawCelestial(ctx, w, h, spec);
  drawClouds(ctx, w, h, spec, rng, isFocus ? 1.45 : isPro ? 1.2 : 1);
  drawBirds(ctx, w, h, spec, rng);

  // Far atmospheric ridge (soft aerial perspective)
  drawRidgeLayer(
    ctx,
    w,
    h,
    horizonY - h * 0.06,
    h * 0.25,
    mixHex(spec.palette.farRidge, spec.palette.skyHorizon, isPro ? 0.28 : 0.12),
    spec.palette.skyHorizon,
    spec.seed + 101,
    hexToRgba(spec.palette.sunGlow, 0.28),
    false,
    spec.celestial.x,
    spec.palette.sunColor
  );
  if (spec.hasMist) drawMistBand(ctx, w, horizonY - h * 0.04, h * 0.09, spec.palette.sunGlow, isPro ? 0.22 : 0.16);

  // Mid ridge with directional sunlight slope facets
  drawRidgeLayer(
    ctx,
    w,
    h,
    horizonY + h * 0.01,
    h * 0.17,
    spec.palette.midRidge,
    spec.palette.nearRidge,
    spec.seed + 202,
    hexToRgba(spec.palette.highlight, 0.22),
    spec.hasForest && !spec.hasWater,
    spec.celestial.x,
    spec.palette.highlight
  );

  // Soft curved hero architecture grounded on terrain/shoreline
  drawHeroSubject(ctx, w, h, horizonY - (spec.hasWater ? h * 0.008 : 0), spec);

  if (spec.hasWater) {
    const snap = document.createElement('canvas');
    snap.width = w;
    snap.height = h;
    snap.getContext('2d')?.drawImage(canvas, 0, 0);
    drawWaterReflection(ctx, snap, w, h, horizonY, spec);
    drawRidgeLayer(
      ctx,
      w,
      h,
      h * 0.94,
      h * 0.09,
      spec.palette.nearRidge,
      '#060a12',
      spec.seed + 303,
      undefined,
      spec.hasForest,
      spec.celestial.x,
      spec.palette.accent
    );
  } else {
    if (spec.hasMist) drawMistBand(ctx, w, horizonY + h * 0.02, h * 0.08, spec.palette.accent, isPro ? 0.18 : 0.14);
    drawRidgeLayer(
      ctx,
      w,
      h,
      h * 0.87,
      h * 0.12,
      spec.palette.nearRidge,
      '#05080f',
      spec.seed + 303,
      hexToRgba(spec.palette.accent, 0.2),
      spec.hasForest,
      spec.celestial.x,
      spec.palette.highlight
    );
  }

  // Soft lens bokeh & atmospheric dust motes in Focus/Pro mode
  if (isPro || isFocus) {
    const bokehCount = isFocus ? 22 : 12;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let b = 0; b < bokehCount; b++) {
      const bx = rng() * w;
      const by = h * (0.28 + rng() * 0.62);
      const br = 8 + rng() * 26;
      const bg = ctx.createRadialGradient(bx, by, 0.5, bx, by, br);
      bg.addColorStop(0, hexToRgba(spec.palette.sunColor, 0.09));
      bg.addColorStop(0.7, hexToRgba(spec.palette.sunGlow, 0.04));
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawFireflies(ctx, w, h, spec, rng);
  // Subtle micro-dither film grain eliminates 8-bit gradient banding
  drawFilmGrain(ctx, w, h, spec.seed, isPro ? 0.036 : spec.style === 'illustrated' ? 0.05 : 0.042);
  drawVignette(ctx, w, h, isPro ? 0.3 : spec.style === 'cinematic' ? 0.42 : 0.26);

  return canvas;
}

export interface StudioCritiqueMetrics {
  meanLuminance: number; // 0..255
  contrastStdDev: number; // 0..128
  avgSaturation: number; // 0..1
  edgeEnergy: number; // 0..100
  clippedDarkRatio: number; // 0..1
  clippedBrightRatio: number; // 0..1
}

export interface StudioCritiqueResult {
  score: number; // 0..100
  mistakes: string[];
  fixes: string[];
  metrics: StudioCritiqueMetrics;
}

function adjustHexBrightness(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = clamp(Math.round(parseInt(clean.slice(0, 2), 16) * factor), 8, 252);
  const g = clamp(Math.round(parseInt(clean.slice(2, 4), 16) * factor), 8, 252);
  const b = clamp(Math.round(parseInt(clean.slice(4, 6), 16) * factor), 8, 252);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function boostHexSaturation(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const gray = 0.299 * r + 0.587 * g + 0.114 * b;
  const nr = clamp(Math.round(gray + (r - gray) * (1 + amount)), 6, 252);
  const ng = clamp(Math.round(gray + (g - gray) * (1 + amount)), 6, 252);
  const nb = clamp(Math.round(gray + (b - gray) * (1 + amount)), 6, 252);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

/**
 * Pure pixel-level critique evaluator — testable in Node and fast in browser.
 */
export function evaluatePixelBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  spec: StudioArtSpec
): StudioCritiqueResult {
  const totalPixels = Math.max(1, Math.floor(data.length / 4));
  let sumLum = 0;
  let sumLumSq = 0;
  let sumSat = 0;
  let darkClip = 0;
  let brightClip = 0;
  let edgeSum = 0;
  let edgeCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    sumLum += lum;
    sumLumSq += lum * lum;
    if (lum < 14) darkClip += 1;
    if (lum > 242) brightClip += 1;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    sumSat += maxC > 0 ? (maxC - minC) / maxC : 0;

    const pxIdx = i / 4;
    const x = pxIdx % width;
    if (x + 1 < width && pxIdx + width < totalPixels) {
      const rightIdx = i + 4;
      const downIdx = i + width * 4;
      const lumR = 0.299 * data[rightIdx] + 0.587 * data[rightIdx + 1] + 0.114 * data[rightIdx + 2];
      const lumD = 0.299 * data[downIdx] + 0.587 * data[downIdx + 1] + 0.114 * data[downIdx + 2];
      edgeSum += Math.abs(lum - lumR) + Math.abs(lum - lumD);
      edgeCount += 1;
    }
  }

  const meanLuminance = sumLum / totalPixels;
  const variance = Math.max(0, sumLumSq / totalPixels - meanLuminance * meanLuminance);
  const contrastStdDev = Math.sqrt(variance);
  const avgSaturation = sumSat / totalPixels;
  const edgeEnergy = edgeCount > 0 ? (edgeSum / edgeCount) * 1.6 : 0;
  const clippedDarkRatio = darkClip / totalPixels;
  const clippedBrightRatio = brightClip / totalPixels;

  const mistakes: string[] = [];
  const fixes: string[] = [];
  let score = 96;

  if (meanLuminance < 40) {
    mistakes.push('Image is too dark; shadows crush mid-ground details.');
    fixes.push('Lift sky horizon, sun glow, and mid-ridge luminance.');
    score -= Math.min(20, (40 - meanLuminance) * 0.65);
  } else if (meanLuminance > 188) {
    mistakes.push('Image is overexposed and lacks moody tonal depth.');
    fixes.push('Deepen sky zenith and anchor foreground silhouette.');
    score -= Math.min(18, (meanLuminance - 188) * 0.5);
  }

  if (contrastStdDev < 36) {
    mistakes.push('Low dynamic contrast makes layers feel flat.');
    fixes.push('Increase separation between sky highlights and near ridge.');
    score -= Math.min(22, (36 - contrastStdDev) * 0.85);
  }

  if (spec.paletteMood !== 'monochrome' && avgSaturation < 0.22) {
    mistakes.push('Palette looks slightly washed out and muted.');
    fixes.push('Enrich accent, glow, and horizon saturation.');
    score -= Math.min(14, (0.22 - avgSaturation) * 65);
  }

  if (clippedDarkRatio > 0.36) {
    mistakes.push('Too much pure-black shadow clipping at the frame edges.');
    fixes.push('Open near-ridge shadow values and add atmospheric mist.');
    score -= Math.min(14, (clippedDarkRatio - 0.36) * 40);
  }

  if (clippedBrightRatio > 0.14) {
    mistakes.push('Highlight clipping around the light source reduces glow softness.');
    fixes.push('Balance celestial radius and soften sky bloom.');
    score -= Math.min(10, (clippedBrightRatio - 0.14) * 50);
  }

  if (edgeEnergy < 6.5) {
    mistakes.push('Sparse detail energy across mid-ground composition.');
    fixes.push('Add layered stars/mist/forest texture and sharpen focal subject.');
    score -= Math.min(15, (6.5 - edgeEnergy) * 2.5);
  }

  if (spec.celestial.y > 0.42) {
    mistakes.push('Celestial light sits too low and risks horizon occlusion.');
    fixes.push('Raise celestial focal point into upper golden-ratio third.');
    score -= 6;
  }

  if (spec.heroSubject === 'none' && (!spec.sceneType || spec.sceneType === 'landscape')) {
    mistakes.push('No clear focal landmark anchors the viewer’s eye.');
    fixes.push('Introduce subtle atmospheric focal framing (god rays/mist/celestial).');
    score -= 4;
  }

  // Flag flat blocky banding zones (hard step contrast with sparse smooth micro-detail)
  if (contrastStdDev > 28 && edgeEnergy < 7.5) {
    mistakes.push('Gradient zones look too flat/blocky without micro-detail.');
    fixes.push('Apply volumetric clouds, sun-facing ridge texture, and fine grain.');
    score -= 8;
  }

  if (mistakes.length === 0) {
    mistakes.push('Smooth gradients & atmospheric balance — testing micro-lighting polish.');
    fixes.push('Subtle god-ray angle & seed refinement for peak Image 1.1 Pro quality.');
  }

  return {
    score: Math.round(clamp(score, 42, 99)),
    mistakes,
    fixes,
    metrics: {
      meanLuminance: Math.round(meanLuminance * 10) / 10,
      contrastStdDev: Math.round(contrastStdDev * 10) / 10,
      avgSaturation: Math.round(avgSaturation * 1000) / 1000,
      edgeEnergy: Math.round(edgeEnergy * 10) / 10,
      clippedDarkRatio: Math.round(clippedDarkRatio * 1000) / 1000,
      clippedBrightRatio: Math.round(clippedBrightRatio * 1000) / 1000,
    },
  };
}

/**
 * Downsamples a rendered canvas and runs Studio 2.1 pixel critique.
 */
export function evaluateRenderedArtworkQuality(
  canvas: HTMLCanvasElement,
  spec: StudioArtSpec
): StudioCritiqueResult {
  const sampleW = 128;
  const sampleH = Math.max(64, Math.round((canvas.height / Math.max(1, canvas.width)) * sampleW));
  const probe = document.createElement('canvas');
  probe.width = sampleW;
  probe.height = sampleH;
  const pctx = probe.getContext('2d');
  if (!pctx) {
    return {
      score: 78,
      mistakes: ['Unable to sample pixels; applying balanced lighting polish.'],
      fixes: ['Shift composition seed and boost atmospheric separation.'],
      metrics: {
        meanLuminance: 90,
        contrastStdDev: 46,
        avgSaturation: 0.34,
        edgeEnergy: 10,
        clippedDarkRatio: 0.08,
        clippedBrightRatio: 0.02,
      },
    };
  }
  pctx.drawImage(canvas, 0, 0, sampleW, sampleH);
  const img = pctx.getImageData(0, 0, sampleW, sampleH);
  return evaluatePixelBuffer(img.data, sampleW, sampleH, spec);
}

/**
 * Adjusts a StudioArtSpec directly based on mistakes caught in the previous attempt.
 */
export function refineSpecFromCritique(
  spec: StudioArtSpec,
  critique: StudioCritiqueResult,
  attempt: number
): StudioArtSpec {
  const next: StudioArtSpec = {
    ...spec,
    palette: { ...spec.palette },
    celestial: { ...spec.celestial },
    seed: (spec.seed + 1373 * attempt + 29) % 1000000,
  };

  if (critique.metrics.meanLuminance < 48 || critique.metrics.clippedDarkRatio > 0.3) {
    next.palette.skyMid = adjustHexBrightness(next.palette.skyMid, 1.24);
    next.palette.skyHorizon = adjustHexBrightness(next.palette.skyHorizon, 1.28);
    next.palette.farRidge = adjustHexBrightness(next.palette.farRidge, 1.22);
    next.palette.midRidge = adjustHexBrightness(next.palette.midRidge, 1.2);
    next.palette.nearRidge = adjustHexBrightness(next.palette.nearRidge, 1.18);
    next.hasMist = true;
  } else if (critique.metrics.meanLuminance > 180) {
    next.palette.skyTop = adjustHexBrightness(next.palette.skyTop, 0.78);
    next.palette.skyMid = adjustHexBrightness(next.palette.skyMid, 0.85);
    next.palette.nearRidge = adjustHexBrightness(next.palette.nearRidge, 0.75);
  }

  if (critique.metrics.contrastStdDev < 42) {
    next.palette.skyTop = adjustHexBrightness(next.palette.skyTop, 0.84);
    next.palette.sunGlow = adjustHexBrightness(next.palette.sunGlow, 1.16);
    next.palette.highlight = adjustHexBrightness(next.palette.highlight, 1.12);
    next.palette.nearRidge = adjustHexBrightness(next.palette.nearRidge, 0.86);
  }

  if (spec.paletteMood !== 'monochrome' && critique.metrics.avgSaturation < 0.28) {
    next.palette.skyHorizon = boostHexSaturation(next.palette.skyHorizon, 0.35);
    next.palette.sunGlow = boostHexSaturation(next.palette.sunGlow, 0.32);
    next.palette.accent = boostHexSaturation(next.palette.accent, 0.38);
    next.palette.highlight = boostHexSaturation(next.palette.highlight, 0.28);
  }

  const isLandscape = !next.sceneType || next.sceneType === 'landscape';
  if (critique.metrics.edgeEnergy < 8.5 && isLandscape) {
    next.hasStars = true;
    next.hasForest = true;
    next.hasFireflies = true;
    next.hasMist = true;
  }

  if (critique.metrics.clippedBrightRatio > 0.12) {
    next.celestial.size = clamp(next.celestial.size * 0.88, 0.055, 0.14);
  } else {
    next.celestial.size = clamp(next.celestial.size * (1 + (attempt % 2 === 0 ? 0.06 : -0.04)), 0.055, 0.15);
  }

  // Lift celestial point into clear upper third and explore balanced horizontal framing
  next.celestial.y = clamp(Math.min(next.celestial.y, 0.32) - 0.015 * (attempt % 2), 0.18, 0.34);
  const framingOffsets = [0.68, 0.32, 0.62, 0.38, 0.52];
  next.celestial.x = framingOffsets[attempt % framingOffsets.length];

  if (isLandscape && attempt >= 2 && !next.hasAurora && (next.skyMood === 'night' || next.skyMood === 'twilight')) {
    next.hasAurora = true;
  }
  if (isLandscape && attempt >= 3) {
    next.hasClouds = true;
  }

  return next;
}
