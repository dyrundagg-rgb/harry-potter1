import * as THREE from 'three';
import type { HouseKey } from './types';
import paintedSkyUrl from '../assets/images/painted_sky_clouds_1796988410868.jpg';
import paintedDragonScalesUrl from '../assets/images/painted_dragon_scales_1796988412248.jpg';
import paintedStoneArenaUrl from '../assets/images/painted_stone_arena_1796988410803.jpg';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a real-time tangent-space normal map from a grayscale height canvas using a Sobel filter.
 * This gives flat meshes authentic, crisp physical surface relief under directional & point lights.
 */
function buildNormalMapFromHeight(
  heightCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
  strength = 2.6,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [nCanvas, nCtx] = makeCanvas(w, h);
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dstImg, 0, 0);
  return finalizeTexture(nCanvas, maxAnisotropy, false, repeatX, repeatY);
}

export interface ProceduralTextureSet {
  stormySky: THREE.CanvasTexture;
  stormEnvEquirect: THREE.CanvasTexture;
  stoneArena: THREE.CanvasTexture;
  stoneArenaRoughness: THREE.CanvasTexture;
  stoneArenaNormal: THREE.CanvasTexture;
  gothicWall: THREE.CanvasTexture;
  gothicWallNormal: THREE.CanvasTexture;
  gothicCastle: THREE.CanvasTexture;
  terrainGrassRock: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  bristle: THREE.CanvasTexture;
  robeFabricBump: THREE.CanvasTexture;
  dragonScales: THREE.CanvasTexture;
  dragonScalesNormal: THREE.CanvasTexture;
  dragonScalesRoughness: THREE.CanvasTexture;
  dragonWingMembrane: THREE.CanvasTexture;
  dragonWingNormal: THREE.CanvasTexture;
  dragonWingGlow: THREE.CanvasTexture;
  goldenEgg: THREE.CanvasTexture;
  goldenEggNormal: THREE.CanvasTexture;
  fireParticle: THREE.CanvasTexture;
  smokeParticle: THREE.CanvasTexture;
  sparkParticle: THREE.CanvasTexture;
  velvetPouch: THREE.CanvasTexture;
  velvetPouchNormal: THREE.CanvasTexture;
  tentCanvas: THREE.CanvasTexture;
  paintedSky: THREE.Texture;
  paintedDragonScales: THREE.Texture;
  paintedStoneArena: THREE.Texture;
  toonGradientMap: THREE.DataTexture;
  houseBanners: Record<HouseKey, THREE.CanvasTexture>;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Photorealistic Stormy Highlands Dusk Sky + Natural Equirectangular IBL Map
  const [skyCanvas, skyCtx] = makeCanvas(1024, 512);
  const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#141922');
  skyGrad.addColorStop(0.22, '#272f3a');
  skyGrad.addColorStop(0.45, '#4c525b');
  skyGrad.addColorStop(0.64, '#7d7569');
  skyGrad.addColorStop(0.78, '#3d3935');
  skyGrad.addColorStop(1.0, '#14161c');
  skyCtx.fillStyle = skyGrad;
  skyCtx.fillRect(0, 0, 1024, 512);

  // Crepuscular warm sun break behind Hogwarts spires
  const sunGlow = skyCtx.createRadialGradient(545, 205, 10, 545, 205, 310);
  sunGlow.addColorStop(0.0, 'rgba(255, 240, 198, 0.96)');
  sunGlow.addColorStop(0.22, 'rgba(235, 184, 114, 0.56)');
  sunGlow.addColorStop(0.58, 'rgba(132, 114, 96, 0.22)');
  sunGlow.addColorStop(1.0, 'rgba(48, 54, 66, 0)');
  skyCtx.fillStyle = sunGlow;
  skyCtx.fillRect(0, 0, 1024, 512);

  // Layered multi-scale realistic storm clouds with sunlit silver-gold undersides
  for (let i = 0; i < 420; i++) {
    const cx = Math.random() * 1024;
    const cy = 12 + Math.random() * 305;
    const rx = 38 + Math.random() * 135;
    const ry = 10 + Math.random() * 38;
    const distSun = Math.hypot(cx - 545, cy - 205);
    const sunRim = Math.max(0, 1 - distSun / 360);
    const baseShade = 24 + Math.floor(Math.random() * 58);
    const r = Math.min(255, Math.round(baseShade + sunRim * 78));
    const g = Math.min(255, Math.round(baseShade + 2 + sunRim * 54));
    const b = Math.min(255, Math.round(baseShade + 8 + sunRim * 22));
    const cg = skyCtx.createRadialGradient(cx, cy, 3, cx, cy, rx);
    cg.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.14 + Math.random() * 0.24})`);
    cg.addColorStop(1, 'rgba(28, 32, 40, 0)');
    skyCtx.save();
    skyCtx.translate(cx, cy);
    skyCtx.scale(1, ry / rx);
    skyCtx.translate(-cx, -cy);
    skyCtx.fillStyle = cg;
    skyCtx.beginPath();
    skyCtx.arc(cx, cy, rx, 0, Math.PI * 2);
    skyCtx.fill();
    skyCtx.restore();
  }
  const stormySky = finalizeTexture(skyCanvas, maxAnisotropy, true);

  // Equirectangular IBL copy with warm brazier horizon bounce for realistic wet stone & gold reflections
  const [envCanvas, envCtx] = makeCanvas(512, 256);
  envCtx.drawImage(skyCanvas, 0, 0, 512, 256);
  for (let i = 0; i < 16; i++) {
    const fx = (i / 16) * 512;
    const fg = envCtx.createRadialGradient(fx, 162, 1, fx, 162, 26);
    fg.addColorStop(0, 'rgba(255, 162, 58, 0.55)');
    fg.addColorStop(1, 'rgba(255, 120, 20, 0)');
    envCtx.fillStyle = fg;
    envCtx.fillRect(fx - 26, 136, 52, 52);
  }
  const stormEnvEquirect = finalizeTexture(envCanvas, maxAnisotropy, true);
  stormEnvEquirect.mapping = THREE.EquirectangularReflectionMapping;

  // 2. Photorealistic Wet Flagstone Arena Floor (Albedo + Puddle Roughness + Sobel Normal)
  const [stoneCanvas, stoneCtx] = makeCanvas(1024, 1024);
  const [roughCanvas, roughCtx] = makeCanvas(1024, 1024);
  const [stoneHCanvas, stoneHCtx] = makeCanvas(1024, 1024);

  stoneCtx.fillStyle = '#1e1f22';
  stoneCtx.fillRect(0, 0, 1024, 1024);
  roughCtx.fillStyle = '#d4d4d4';
  roughCtx.fillRect(0, 0, 1024, 1024);
  stoneHCtx.fillStyle = '#242424'; // recessed mortar joints
  stoneHCtx.fillRect(0, 0, 1024, 1024);

  const rows = 14;
  const rowH = 1024 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -(r % 2) * 54;
    while (x < 1024) {
      const w = 78 + Math.floor(Math.random() * 68);
      const pad = 4;
      const v = 42 + Math.floor(Math.random() * 34);
      const warm = Math.floor(Math.random() * 11);
      stoneCtx.fillStyle = `rgb(${v + warm}, ${v + 3}, ${v - 2})`;
      stoneCtx.fillRect(x + pad, r * rowH + pad, w - pad * 2, rowH - pad * 2);

      // Subtle beveled top edge & stone micro-height
      const bv = 148 + Math.floor(Math.random() * 72);
      stoneHCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      stoneHCtx.fillRect(x + pad + 2, r * rowH + pad + 2, w - pad * 2 - 4, rowH - pad * 2 - 4);
      x += w;
    }
  }

  // Fine mineral pitting, soot streaks & weathered moss flecks
  for (let i = 0; i < 4200; i++) {
    const px = Math.random() * 1024;
    const py = Math.random() * 1024;
    const rad = 1.2 + Math.random() * 8.5;
    const roll = Math.random();
    if (roll < 0.48) {
      stoneCtx.fillStyle = 'rgba(14, 13, 12, 0.28)';
      stoneHCtx.fillStyle = 'rgba(80, 80, 80, 0.25)';
    } else if (roll < 0.88) {
      stoneCtx.fillStyle = 'rgba(116, 108, 96, 0.16)';
      stoneHCtx.fillStyle = 'rgba(215, 215, 215, 0.18)';
    } else {
      stoneCtx.fillStyle = 'rgba(38, 48, 30, 0.22)'; // damp highland moss
      stoneHCtx.fillStyle = 'rgba(140, 140, 140, 0.15)';
    }
    stoneCtx.beginPath();
    stoneCtx.arc(px, py, rad, 0, Math.PI * 2);
    stoneCtx.fill();
    stoneHCtx.beginPath();
    stoneHCtx.arc(px, py, rad, 0, Math.PI * 2);
    stoneHCtx.fill();
  }

  // Mirror-smooth rainwater puddles across low flagstones (near 0.04 roughness!)
  for (let p = 0; p < 34; p++) {
    const px = Math.random() * 1024;
    const py = Math.random() * 1024;
    const pr = 36 + Math.random() * 105;
    const rg = roughCtx.createRadialGradient(px, py, 4, px, py, pr);
    rg.addColorStop(0, 'rgba(10, 10, 10, 0.98)');
    rg.addColorStop(0.62, 'rgba(42, 42, 42, 0.72)');
    rg.addColorStop(1, 'rgba(210, 210, 210, 0)');
    roughCtx.fillStyle = rg;
    roughCtx.beginPath();
    roughCtx.arc(px, py, pr, 0, Math.PI * 2);
    roughCtx.fill();

    // Flatten height inside puddles so water pools levelly!
    const hg = stoneHCtx.createRadialGradient(px, py, 4, px, py, pr);
    hg.addColorStop(0, 'rgba(165, 165, 165, 0.85)');
    hg.addColorStop(1, 'rgba(165, 165, 165, 0)');
    stoneHCtx.fillStyle = hg;
    stoneHCtx.beginPath();
    stoneHCtx.arc(px, py, pr, 0, Math.PI * 2);
    stoneHCtx.fill();

    const sg = stoneCtx.createRadialGradient(px, py, 4, px, py, pr);
    sg.addColorStop(0, 'rgba(12, 15, 20, 0.45)');
    sg.addColorStop(1, 'rgba(12, 15, 20, 0)');
    stoneCtx.fillStyle = sg;
    stoneCtx.beginPath();
    stoneCtx.arc(px, py, pr, 0, Math.PI * 2);
    stoneCtx.fill();
  }

  const stoneArena = finalizeTexture(stoneCanvas, maxAnisotropy, true, 12, 12);
  const stoneArenaRoughness = finalizeTexture(roughCanvas, maxAnisotropy, false, 12, 12);
  const stoneArenaNormal = buildNormalMapFromHeight(stoneHCanvas, maxAnisotropy, 3.2, 12, 12);

  // 3. Weathered Gothic Stone Ashlar + Rain Streaks + Normal Relief
  const [gwCanvas, gwCtx] = makeCanvas(512, 512);
  const [gwHCanvas, gwHCtx] = makeCanvas(512, 512);
  gwCtx.fillStyle = '#2c2926';
  gwCtx.fillRect(0, 0, 512, 512);
  gwHCtx.fillStyle = '#2a2a2a';
  gwHCtx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 16; r++) {
    const y = r * 32;
    let x = -(r % 2) * 32;
    while (x < 512) {
      const w = 44 + Math.floor(Math.random() * 34);
      const c = 52 + Math.floor(Math.random() * 32);
      gwCtx.fillStyle = `rgb(${c + 7}, ${c + 2}, ${c - 4})`;
      gwCtx.fillRect(x + 2, y + 2, w - 4, 28);

      const hc = 140 + Math.floor(Math.random() * 75);
      gwHCtx.fillStyle = `rgb(${hc}, ${hc}, ${hc})`;
      gwHCtx.fillRect(x + 3, y + 3, w - 6, 26);
      x += w;
    }
  }
  for (let i = 0; i < 160; i++) {
    const sx = Math.random() * 512;
    const sy = Math.random() * 400;
    const sh = 35 + Math.random() * 120;
    const wg = gwCtx.createLinearGradient(sx, sy, sx, sy + sh);
    wg.addColorStop(0, 'rgba(14, 13, 12, 0.44)');
    wg.addColorStop(1, 'rgba(14, 13, 12, 0)');
    gwCtx.fillStyle = wg;
    gwCtx.fillRect(sx, sy, 3 + Math.random() * 6, sh);
  }
  const gothicWall = finalizeTexture(gwCanvas, maxAnisotropy, true, 6, 3);
  const gothicWallNormal = buildNormalMapFromHeight(gwHCanvas, maxAnisotropy, 2.8, 6, 3);

  // 4. Hogwarts Castle Facade with Warm-Lit Gothic Arched Windows
  const [gcCanvas, gcCtx] = makeCanvas(512, 512);
  gcCtx.fillStyle = '#292c32';
  gcCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 24; r++) {
    const y = r * 22;
    for (let c = 0; c < 12; c++) {
      const x = c * 44 - (r % 2) * 22;
      const v = 38 + Math.floor(Math.random() * 22);
      gcCtx.fillStyle = `rgb(${v + 2}, ${v + 3}, ${v + 8})`;
      gcCtx.fillRect(x + 1, y + 1, 42, 20);
    }
  }
  for (let row = 1; row < 5; row++) {
    for (let col = 0; col < 6; col++) {
      if (Math.random() < 0.28) continue;
      const wx = 36 + col * 82;
      const wy = 48 + row * 98;
      const glow = gcCtx.createRadialGradient(wx + 10, wy + 20, 2, wx + 10, wy + 20, 34);
      glow.addColorStop(0, 'rgba(255, 204, 110, 0.95)');
      glow.addColorStop(0.5, 'rgba(235, 140, 45, 0.48)');
      glow.addColorStop(1, 'rgba(235, 140, 45, 0)');
      gcCtx.fillStyle = glow;
      gcCtx.fillRect(wx - 24, wy - 14, 68, 72);

      gcCtx.fillStyle = '#ffe094';
      gcCtx.beginPath();
      gcCtx.moveTo(wx, wy + 34);
      gcCtx.lineTo(wx, wy + 12);
      gcCtx.quadraticCurveTo(wx + 10, wy - 4, wx + 20, wy + 12);
      gcCtx.lineTo(wx + 20, wy + 34);
      gcCtx.closePath();
      gcCtx.fill();
    }
  }
  const gothicCastle = finalizeTexture(gcCanvas, maxAnisotropy, true, 2, 2);

  // 5. Scottish Highland Heather, Slate & Wet Grass
  const [terrCanvas, terrCtx] = makeCanvas(512, 512);
  terrCtx.fillStyle = '#202820';
  terrCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 3 + Math.random() * 18;
    terrCtx.fillStyle =
      Math.random() < 0.45
        ? `rgba(56, 58, 60, ${0.18 + Math.random() * 0.2})`
        : `rgba(34, 48, 30, ${0.22 + Math.random() * 0.22})`;
    terrCtx.beginPath();
    terrCtx.arc(x, y, r, 0, Math.PI * 2);
    terrCtx.fill();
  }
  const terrainGrassRock = finalizeTexture(terrCanvas, maxAnisotropy, true, 16, 16);

  // 6. Mahogany Wood Grain + Normal & Birch Bristles + Woven Heavy Wool Cloak Bump
  const [woodCanvas, woodCtx] = makeCanvas(256, 256);
  const [woodHCanvas, woodHCtx] = makeCanvas(256, 256);
  woodCtx.fillStyle = '#3b1c0e';
  woodCtx.fillRect(0, 0, 256, 256);
  woodHCtx.fillStyle = '#808080';
  woodHCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = Math.sin(y * 0.16) * 16 + (Math.random() - 0.5) * 10;
    woodCtx.fillStyle = `rgb(${68 + shade}, ${32 + shade * 0.48}, ${16 + shade * 0.28})`;
    woodCtx.fillRect(0, y, 256, 2);
    const hv = Math.round(128 + shade * 3);
    woodHCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    woodHCtx.fillRect(0, y, 256, 2);
  }
  const wood = finalizeTexture(woodCanvas, maxAnisotropy, true, 1, 3);
  const woodNormal = buildNormalMapFromHeight(woodHCanvas, maxAnisotropy, 1.8, 1, 3);

  const [brisCanvas, brisCtx] = makeCanvas(256, 256);
  brisCtx.fillStyle = '#482e16';
  brisCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 2) {
    const v = 48 + Math.floor(Math.random() * 72);
    brisCtx.fillStyle = `rgb(${v + 28}, ${v + 8}, ${Math.max(12, v - 18)})`;
    brisCtx.fillRect(x, 0, 2, 256);
  }
  const bristle = finalizeTexture(brisCanvas, maxAnisotropy, true, 2, 1);

  const [robeCanvas, robeCtx] = makeCanvas(256, 256);
  robeCtx.fillStyle = '#808080';
  robeCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const weave = ((x + y) % 4 === 0 ? 18 : -18) + (Math.random() - 0.5) * 14;
      const v = Math.max(0, Math.min(255, Math.round(128 + weave)));
      robeCtx.fillStyle = `rgb(${v}, ${v}, ${v})`;
      robeCtx.fillRect(x, y, 2, 2);
    }
  }
  const robeFabricBump = finalizeTexture(robeCanvas, maxAnisotropy, false, 6, 8);

  // 7. Photorealistic Reptilian Dragon Osteoderm Scales (Color + Normal + Micro-Roughness)
  const [scaleCanvas, scaleCtx] = makeCanvas(512, 512);
  const [scaleHCanvas, scaleHCtx] = makeCanvas(512, 512);
  const [scaleRCanvas, scaleRCtx] = makeCanvas(512, 512);
  scaleCtx.fillStyle = '#120d0b';
  scaleCtx.fillRect(0, 0, 512, 512);
  scaleHCtx.fillStyle = '#141414';
  scaleHCtx.fillRect(0, 0, 512, 512);
  scaleRCtx.fillStyle = '#d0d0d0'; // rougher in crevices
  scaleRCtx.fillRect(0, 0, 512, 512);

  const rowsS = 26;
  const colsS = 20;
  const sw = 512 / colsS;
  const sh = 512 / rowsS;
  for (let r = -1; r <= rowsS; r++) {
    for (let c = -1; c <= colsS; c++) {
      const jitterX = (Math.random() - 0.5) * 3.5;
      const cx = (c + (r % 2 === 0 ? 0.5 : 0)) * sw + jitterX;
      const cy = r * sh;

      // Diamond/teardrop armored reptile scale
      const grad = scaleCtx.createRadialGradient(cx, cy - sh * 0.18, 1, cx, cy, sw * 0.72);
      grad.addColorStop(0, '#6e5642'); // warm worn bronze ridge highlight
      grad.addColorStop(0.48, '#30231c');
      grad.addColorStop(1, '#0b0807');
      scaleCtx.fillStyle = grad;
      scaleCtx.beginPath();
      scaleCtx.moveTo(cx, cy - sh * 0.58);
      scaleCtx.quadraticCurveTo(cx + sw * 0.62, cy - sh * 0.1, cx, cy + sh * 0.68);
      scaleCtx.quadraticCurveTo(cx - sw * 0.62, cy - sh * 0.1, cx, cy - sh * 0.58);
      scaleCtx.fill();

      // Keeled center ridge height for crisp reptile scale lighting
      const hgrad = scaleHCtx.createRadialGradient(cx, cy - sh * 0.12, 1, cx, cy, sw * 0.65);
      hgrad.addColorStop(0, '#ffffff');
      hgrad.addColorStop(0.55, '#969696');
      hgrad.addColorStop(1, '#181818');
      scaleHCtx.fillStyle = hgrad;
      scaleHCtx.beginPath();
      scaleHCtx.moveTo(cx, cy - sh * 0.54);
      scaleHCtx.quadraticCurveTo(cx + sw * 0.56, cy - sh * 0.1, cx, cy + sh * 0.64);
      scaleHCtx.quadraticCurveTo(cx - sw * 0.56, cy - sh * 0.1, cx, cy - sh * 0.54);
      scaleHCtx.fill();

      // Shinier keratin ridges on scale peaks
      const rgrad = scaleRCtx.createRadialGradient(cx, cy - sh * 0.12, 1, cx, cy, sw * 0.6);
      rgrad.addColorStop(0, '#555555');
      rgrad.addColorStop(1, '#cfcfcf');
      scaleRCtx.fillStyle = rgrad;
      scaleRCtx.beginPath();
      scaleRCtx.arc(cx, cy, sw * 0.45, 0, Math.PI * 2);
      scaleRCtx.fill();
    }
  }
  const dragonScales = finalizeTexture(scaleCanvas, maxAnisotropy, true, 3, 3);
  const dragonScalesNormal = buildNormalMapFromHeight(scaleHCanvas, maxAnisotropy, 3.6, 3, 3);
  const dragonScalesRoughness = finalizeTexture(scaleRCanvas, maxAnisotropy, false, 3, 3);

  // Translucent Leathery Wing Membrane (Color + Normal + Amber-Crimson Subsurface Backlight)
  const [wingCanvas, wingCtx] = makeCanvas(512, 512);
  const [wingHCanvas, wingHCtx] = makeCanvas(512, 512);
  const [wingGCanvas, wingGCtx] = makeCanvas(512, 512);
  const wGrad = wingCtx.createLinearGradient(0, 0, 512, 512);
  wGrad.addColorStop(0, '#4f3321');
  wGrad.addColorStop(0.5, '#734b30');
  wGrad.addColorStop(1, '#241610');
  wingCtx.fillStyle = wGrad;
  wingCtx.fillRect(0, 0, 512, 512);
  wingHCtx.fillStyle = '#7c7c7c';
  wingHCtx.fillRect(0, 0, 512, 512);

  const wgGrad = wingGCtx.createRadialGradient(256, 210, 35, 256, 256, 265);
  wgGrad.addColorStop(0, '#9e5c26');
  wgGrad.addColorStop(0.58, '#542a11');
  wgGrad.addColorStop(1, '#140804');
  wingGCtx.fillStyle = wgGrad;
  wingGCtx.fillRect(0, 0, 512, 512);

  wingCtx.strokeStyle = 'rgba(20, 11, 7, 0.65)';
  wingHCtx.strokeStyle = 'rgba(235, 235, 235, 0.72)';
  wingGCtx.strokeStyle = 'rgba(8, 3, 1, 0.8)';
  for (let v = 0; v < 95; v++) {
    const lw = 1.0 + Math.random() * 2.4;
    wingCtx.lineWidth = lw;
    wingHCtx.lineWidth = lw * 1.1;
    wingGCtx.lineWidth = lw;
    let vx = Math.random() * 512;
    let vy = Math.random() * 512;
    wingCtx.beginPath();
    wingHCtx.beginPath();
    wingGCtx.beginPath();
    wingCtx.moveTo(vx, vy);
    wingHCtx.moveTo(vx, vy);
    wingGCtx.moveTo(vx, vy);
    for (let s = 0; s < 7; s++) {
      vx += (Math.random() - 0.5) * 90;
      vy += (Math.random() - 0.5) * 90;
      wingCtx.lineTo(vx, vy);
      wingHCtx.lineTo(vx, vy);
      wingGCtx.lineTo(vx, vy);
    }
    wingCtx.stroke();
    wingHCtx.stroke();
    wingGCtx.stroke();
  }
  const dragonWingMembrane = finalizeTexture(wingCanvas, maxAnisotropy, true);
  const dragonWingNormal = buildNormalMapFromHeight(wingHCanvas, maxAnisotropy, 2.2);
  const dragonWingGlow = finalizeTexture(wingGCanvas, maxAnisotropy, true);

  // 8. Ornate Engraved Golden Dragon Egg
  const [eggCanvas, eggCtx] = makeCanvas(512, 512);
  const [eggHCanvas, eggHCtx] = makeCanvas(512, 512);
  const eGrad = eggCtx.createLinearGradient(0, 0, 0, 512);
  eGrad.addColorStop(0, '#fff7c8');
  eGrad.addColorStop(0.45, '#f0b83e');
  eGrad.addColorStop(1, '#8c5a0d');
  eggCtx.fillStyle = eGrad;
  eggCtx.fillRect(0, 0, 512, 512);
  eggHCtx.fillStyle = '#686868';
  eggHCtx.fillRect(0, 0, 512, 512);

  eggCtx.strokeStyle = '#fffce2';
  eggHCtx.strokeStyle = '#ffffff';
  for (let band = 28; band < 512; band += 44) {
    eggCtx.lineWidth = 4;
    eggHCtx.lineWidth = 6;
    eggCtx.beginPath();
    eggHCtx.beginPath();
    for (let x = 0; x <= 512; x += 8) {
      const y = band + Math.sin((x / 512) * Math.PI * 10) * 14;
      if (x === 0) {
        eggCtx.moveTo(x, y);
        eggHCtx.moveTo(x, y);
      } else {
        eggCtx.lineTo(x, y);
        eggHCtx.lineTo(x, y);
      }
    }
    eggCtx.stroke();
    eggHCtx.stroke();
  }
  const goldenEgg = finalizeTexture(eggCanvas, maxAnisotropy, true);
  const goldenEggNormal = buildNormalMapFromHeight(eggHCanvas, maxAnisotropy, 2.4);

  // 9. Rich Woven Hogwarts House Tapestries
  const makeBanner = (primary: string, stripe: string, gold: string, crestKind: HouseKey): THREE.CanvasTexture => {
    const [bc, ctx] = makeCanvas(256, 512);
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(0, y, 256, 2);
    }
    ctx.fillStyle = stripe;
    ctx.fillRect(20, 0, 20, 512);
    ctx.fillRect(216, 0, 20, 512);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 480);

    ctx.fillStyle = '#151314';
    ctx.strokeStyle = gold;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(64, 120);
    ctx.lineTo(192, 120);
    ctx.lineTo(192, 240);
    ctx.quadraticCurveTo(128, 308, 64, 240);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = gold;
    ctx.save();
    ctx.translate(128, 200);
    if (crestKind === 'gryffindor') {
      ctx.beginPath();
      ctx.arc(-8, -32, 22, 0, Math.PI * 2);
      ctx.moveTo(-22, -16);
      ctx.quadraticCurveTo(26, -12, 24, 34);
      ctx.lineTo(-14, 48);
      ctx.lineTo(-28, 12);
      ctx.closePath();
      ctx.fill();
    } else if (crestKind === 'slytherin') {
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.strokeStyle = gold;
      ctx.beginPath();
      ctx.moveTo(18, -42);
      ctx.bezierCurveTo(-36, -34, 38, 10, -18, 44);
      ctx.stroke();
    } else if (crestKind === 'ravenclaw') {
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(44, -6);
      ctx.lineTo(16, 12);
      ctx.lineTo(12, 44);
      ctx.lineTo(-12, 44);
      ctx.lineTo(-16, 12);
      ctx.lineTo(-44, -6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(36, 0);
      ctx.lineTo(0, 44);
      ctx.lineTo(-36, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = gold;
    ctx.fillRect(0, 482, 256, 18);
    return finalizeTexture(bc, maxAnisotropy, true);
  };

  const houseBanners: Record<HouseKey, THREE.CanvasTexture> = {
    gryffindor: makeBanner('#6c1515', '#c59226', '#f2ca52', 'gryffindor'),
    slytherin: makeBanner('#124428', '#9ca3af', '#d1d5db', 'slytherin'),
    ravenclaw: makeBanner('#173068', '#b47824', '#eab308', 'ravenclaw'),
    hufflepuff: makeBanner('#b27d14', '#1c1917', '#fde047', 'hufflepuff'),
  };

  // 10. Volumetric Turbulent Fire & Soft Smoke Sprites
  const makeSprite = (stops: [number, string][], turbulent = false): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
    for (const [offset, col] of stops) g.addColorStop(offset, col);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    if (turbulent) {
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const dist = 12 + Math.random() * 24;
        const wx = 64 + Math.cos(ang) * dist;
        const wy = 64 + Math.sin(ang) * dist;
        const wg = ctx.createRadialGradient(wx, wy, 2, wx, wy, 24);
        wg.addColorStop(0, stops[1][1]);
        wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(wx, wy, 24, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return finalizeTexture(c, maxAnisotropy, true);
  };

  const fireParticle = makeSprite(
    [
      [0, 'rgba(255, 254, 232, 1)'],
      [0.24, 'rgba(255, 196, 70, 0.96)'],
      [0.58, 'rgba(232, 72, 14, 0.52)'],
      [1, 'rgba(85, 10, 0, 0)'],
    ],
    true,
  );

  const smokeParticle = makeSprite(
    [
      [0, 'rgba(34, 31, 32, 0.78)'],
      [0.52, 'rgba(24, 22, 24, 0.42)'],
      [1, 'rgba(18, 18, 22, 0)'],
    ],
    true,
  );

  const sparkParticle = makeSprite([
    [0, 'rgba(255, 252, 224, 1)'],
    [0.35, 'rgba(255, 210, 90, 0.9)'],
    [1, 'rgba(255, 140, 0, 0)'],
  ]);

  // 11. Champions' Tent Woven Canvas & Plush Velvet Drawstring Pouch
  const [tentC, tentCtx] = makeCanvas(512, 512);
  tentCtx.fillStyle = '#332b22';
  tentCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    tentCtx.fillStyle = y % 6 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,240,210,0.04)';
    tentCtx.fillRect(0, y, 512, 2);
  }
  for (let x = 0; x < 512; x += 64) {
    tentCtx.fillStyle = 'rgba(20, 15, 11, 0.28)';
    tentCtx.fillRect(x, 0, 6, 512);
  }
  const tentCanvas = finalizeTexture(tentC, maxAnisotropy, true, 4, 2);

  const [velC, velCtx] = makeCanvas(512, 512);
  const [velHC, velHCtx] = makeCanvas(512, 512);
  velCtx.fillStyle = '#3d1538';
  velCtx.fillRect(0, 0, 512, 512);
  velHCtx.fillStyle = '#808080';
  velHCtx.fillRect(0, 0, 512, 512);
  // Subtle pleated fold shading & soft silk-velvet nap
  for (let x = 0; x < 512; x++) {
    const pleat = Math.sin((x / 512) * Math.PI * 16) * 0.5 + 0.5;
    const shade = Math.round(30 + pleat * 42);
    velCtx.fillStyle = `rgba(${shade + 22}, ${Math.round(shade * 0.35)}, ${shade + 18}, 0.45)`;
    velCtx.fillRect(x, 0, 1, 512);
    const hv = Math.round(92 + pleat * 76);
    velHCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    velHCtx.fillRect(x, 0, 1, 512);
  }
  for (let i = 0; i < 3600; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    velCtx.fillStyle = Math.random() < 0.5 ? 'rgba(120, 48, 108, 0.14)' : 'rgba(18, 6, 16, 0.18)';
    velCtx.fillRect(px, py, 2, 2);
  }
  // Ornate gold embroidered band near top cuff
  velCtx.strokeStyle = '#d4a648';
  velCtx.lineWidth = 5;
  velCtx.strokeRect(0, 74, 512, 20);
  velHCtx.strokeStyle = '#e6e6e6';
  velHCtx.lineWidth = 6;
  velHCtx.strokeRect(0, 74, 512, 20);

  const velvetPouch = finalizeTexture(velC, maxAnisotropy, true);
  const velvetPouchNormal = buildNormalMapFromHeight(velHC, maxAnisotropy, 2.2);

  // Hand-Painted Environment Textures & Painterly Animated Film Gradient Ramp
  const loader = new THREE.TextureLoader();
  const loadPainted = (url: string, repeatX = 1, repeatY = 1, clampV = false) => {
    const tex = loader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = clampV ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    if (repeatX !== 1 || repeatY !== 1) {
      tex.repeat.set(repeatX, repeatY);
    }
    return tex;
  };
  const paintedSky = loadPainted(paintedSkyUrl, 1, 1, true);
  const paintedDragonScales = loadPainted(paintedDragonScalesUrl, 3, 3, false);
  const paintedStoneArena = loadPainted(paintedStoneArenaUrl, 16, 16, false);

  // 5-band warm-to-shadow painterly cel gradient map (LinearFilter softens bands like hand-painted brushwork)
  const rampValues = new Uint8Array([
    36, 36, 42, 255,
    78, 76, 82, 255,
    136, 132, 136, 255,
    198, 194, 190, 255,
    255, 250, 244, 255,
  ]);
  const toonGradientMap = new THREE.DataTexture(rampValues, 5, 1, THREE.RGBAFormat);
  toonGradientMap.minFilter = THREE.LinearFilter;
  toonGradientMap.magFilter = THREE.LinearFilter;
  toonGradientMap.needsUpdate = true;

  return {
    stormySky,
    stormEnvEquirect,
    stoneArena,
    stoneArenaRoughness,
    stoneArenaNormal,
    gothicWall,
    gothicWallNormal,
    gothicCastle,
    terrainGrassRock,
    wood,
    woodNormal,
    bristle,
    robeFabricBump,
    dragonScales,
    dragonScalesNormal,
    dragonScalesRoughness,
    dragonWingMembrane,
    dragonWingNormal,
    dragonWingGlow,
    goldenEgg,
    goldenEggNormal,
    fireParticle,
    smokeParticle,
    sparkParticle,
    velvetPouch,
    velvetPouchNormal,
    tentCanvas,
    paintedSky,
    paintedDragonScales,
    paintedStoneArena,
    toonGradientMap,
    houseBanners,
    dispose: () => {
      stormySky.dispose();
      stormEnvEquirect.dispose();
      stoneArena.dispose();
      stoneArenaRoughness.dispose();
      stoneArenaNormal.dispose();
      gothicWall.dispose();
      gothicWallNormal.dispose();
      gothicCastle.dispose();
      terrainGrassRock.dispose();
      wood.dispose();
      woodNormal.dispose();
      bristle.dispose();
      robeFabricBump.dispose();
      dragonScales.dispose();
      dragonScalesNormal.dispose();
      dragonScalesRoughness.dispose();
      dragonWingMembrane.dispose();
      dragonWingNormal.dispose();
      dragonWingGlow.dispose();
      goldenEgg.dispose();
      goldenEggNormal.dispose();
      fireParticle.dispose();
      smokeParticle.dispose();
      sparkParticle.dispose();
      velvetPouch.dispose();
      velvetPouchNormal.dispose();
      tentCanvas.dispose();
      paintedSky.dispose();
      paintedDragonScales.dispose();
      paintedStoneArena.dispose();
      toonGradientMap.dispose();
      Object.values(houseBanners).forEach((t) => t.dispose());
    },
  };
}
