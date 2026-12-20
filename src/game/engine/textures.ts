import * as THREE from 'three';

const ASPHALT_URL = '/src/assets/images/asphalt_road_tile_1797261458716.jpg';
const SIDEWALK_URL = '/src/assets/images/concrete_sidewalk_tile_1797261461334.jpg';
const FACADE_URL = '/src/assets/images/building_facade_tile_1797261459356.jpg';

export interface ProceduralTexturePack {
  asphaltMap: THREE.Texture;
  asphaltBump: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  sidewalkMap: THREE.Texture;
  sidewalkBump: THREE.CanvasTexture;
  buildingFacadeBase: THREE.Texture;
  storefrontMap: THREE.CanvasTexture;
  distantSkylineMap: THREE.CanvasTexture;
  palmBarkMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  waterNormalBump: THREE.CanvasTexture;
  waterMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeCanvasTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function loadRealisticTile(
  url: string,
  anisotropy: number,
  repeatX: number,
  repeatY: number,
  fallbackHex: string,
  onReady?: (tex: THREE.Texture) => void,
): THREE.Texture {
  const [fbC, fbCtx] = makeCanvas(512, 512);
  fbCtx.fillStyle = fallbackHex;
  fbCtx.fillRect(0, 0, 512, 512);
  const tex: THREE.Texture = new THREE.CanvasTexture(fbC);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0) {
        fbCtx.drawImage(img, 0, 0, 512, 512);
        tex.needsUpdate = true;
        onReady?.(tex);
      }
    };
    img.src = url;
  }
  return tex;
}

const pendingFacadeClones = new WeakMap<THREE.Texture, THREE.Texture[]>();

export function createProceduralTexturePack(
  maxAnisotropy: number,
  onTextureLoaded?: () => void,
): ProceduralTexturePack {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));

  // 1. Photorealistic Seamless Asphalt Albedo + Micro-Aggregate Bump + Tire-Track Roughness
  const asphaltMap = loadRealisticTile(ASPHALT_URL, aniso, 34, 30, '#3b4048', onTextureLoaded);

  const [asphaltBumpC, abCtx] = makeCanvas(256, 256);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const x = (i * 97 + (i >> 3) * 13) % 256;
    const y = (i * 137 + ((i * 31) % 256)) % 256;
    const v = 70 + (i % 110);
    abCtx.fillStyle = `rgb(${v},${v},${v})`;
    abCtx.fillRect(x, y, 2, 2);
  }
  const asphaltBump = finalizeCanvasTexture(asphaltBumpC, false, aniso, 34, 30);

  const [asphaltRoughC, arCtx] = makeCanvas(256, 256);
  arCtx.fillStyle = '#dcdcdc';
  arCtx.fillRect(0, 0, 256, 256);
  // Subtle realistic weathered tar patches & slightly smoother polished traffic lanes
  for (let i = 0; i < 48; i++) {
    const px = (i * 73) % 256;
    const py = (i * 119) % 256;
    const r = 18 + (i % 34);
    const grad = arCtx.createRadialGradient(px, py, 2, px, py, r);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(155,155,155,0.45)' : 'rgba(235,235,235,0.35)');
    grad.addColorStop(1, 'rgba(215,215,215,0)');
    arCtx.fillStyle = grad;
    arCtx.fillRect(px - r, py - r, r * 2, r * 2);
  }
  const asphaltRoughness = finalizeCanvasTexture(asphaltRoughC, false, aniso, 16, 14);

  // 2. Photorealistic Seamless Poured Concrete Sidewalk Albedo + Expansion Joint Bump
  const sidewalkMap = loadRealisticTile(SIDEWALK_URL, aniso, 8, 8, '#a6a09a', onTextureLoaded);

  const [swBumpC, swbCtx] = makeCanvas(256, 256);
  swbCtx.fillStyle = '#a0a0a0';
  swbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = (i * 61) % 256;
    const y = (i * 149) % 256;
    const v = 140 + (i % 38);
    swbCtx.fillStyle = `rgb(${v},${v},${v})`;
    swbCtx.fillRect(x, y, 2, 2);
  }
  swbCtx.strokeStyle = '#303030';
  swbCtx.lineWidth = 5;
  swbCtx.beginPath();
  swbCtx.moveTo(128, 0);
  swbCtx.lineTo(128, 256);
  swbCtx.moveTo(0, 128);
  swbCtx.lineTo(256, 128);
  swbCtx.stroke();
  const sidewalkBump = finalizeCanvasTexture(swBumpC, false, aniso, 8, 8);

  // 3. Photorealistic Modern Limestone & Glass Skyscraper Facade
  const facadeClones: THREE.Texture[] = [];
  const buildingFacadeBase = loadRealisticTile(FACADE_URL, aniso, 1, 1, '#94a3b8', () => {
    for (const clone of facadeClones) {
      clone.needsUpdate = true;
    }
    facadeClones.length = 0;
    onTextureLoaded?.();
  });
  pendingFacadeClones.set(buildingFacadeBase, facadeClones);

  // 3b. Street-Level Architectural Retail Storefront Glazing (warm recessed interior + dark bronze mullions + sky reflections)
  const [sfC, sfCtx] = makeCanvas(512, 256);
  // Granite plinth base & upper lintel fascia
  sfCtx.fillStyle = '#3a3e46';
  sfCtx.fillRect(0, 0, 512, 256);
  sfCtx.fillStyle = '#2b2e35';
  sfCtx.fillRect(0, 224, 512, 32); // granite kickplate
  sfCtx.fillRect(0, 0, 512, 26); // top transom frame

  // 4 glazed retail bays with subtle interior ceiling lights & diagonal sky reflection sheen
  for (let bay = 0; bay < 4; bay++) {
    const bx = 14 + bay * 124;
    const bw = 110;
    const by = 28;
    const bh = 194;

    // Deep recessed interior gradient (warm sunlit lobby / cafe interior)
    const intGrad = sfCtx.createLinearGradient(bx, by, bx, by + bh);
    intGrad.addColorStop(0, '#363b45');
    intGrad.addColorStop(0.28, '#262b34');
    intGrad.addColorStop(0.65, '#3b3733');
    intGrad.addColorStop(1, '#1f232b');
    sfCtx.fillStyle = intGrad;
    sfCtx.fillRect(bx, by, bw, bh);

    // Soft recessed interior architectural pendant / cove lights
    const glow = sfCtx.createRadialGradient(bx + bw * 0.5, by + 34, 4, bx + bw * 0.5, by + 48, 56);
    glow.addColorStop(0, 'rgba(255, 228, 185, 0.58)');
    glow.addColorStop(0.55, 'rgba(235, 198, 148, 0.16)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sfCtx.fillStyle = glow;
    sfCtx.fillRect(bx, by, bw, bh);

    // Subtle interior shelving / silhouette hints for real-world parallax depth
    sfCtx.fillStyle = 'rgba(18, 20, 26, 0.45)';
    sfCtx.fillRect(bx + 10, by + 112, bw - 20, 82);
    sfCtx.fillStyle = 'rgba(220, 205, 185, 0.18)';
    sfCtx.fillRect(bx + 16, by + 124, bw - 32, 10);
    sfCtx.fillRect(bx + 16, by + 148, bw - 44, 12);

    // Subtle diagonal outdoor sky reflection band on the glass pane
    const refl = sfCtx.createLinearGradient(bx, by, bx + bw, by + bh * 0.75);
    refl.addColorStop(0, 'rgba(165, 205, 240, 0.24)');
    refl.addColorStop(0.45, 'rgba(195, 222, 245, 0.08)');
    refl.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
    refl.addColorStop(0.7, 'rgba(130, 175, 215, 0.05)');
    refl.addColorStop(1, 'rgba(120, 160, 200, 0.12)');
    sfCtx.fillStyle = refl;
    sfCtx.fillRect(bx, by, bw, bh);

    // Crisp aluminum mullion & transom bar
    sfCtx.strokeStyle = '#1b1f26';
    sfCtx.lineWidth = 5;
    sfCtx.strokeRect(bx, by, bw, bh);
    sfCtx.fillStyle = '#20242c';
    sfCtx.fillRect(bx, by + 48, bw, 5);
    // Double glass entry doors on bay 1
    if (bay === 1) {
      sfCtx.fillRect(bx + bw * 0.5 - 2, by + 48, 4, bh - 48);
      sfCtx.fillStyle = '#cfd6de';
      sfCtx.fillRect(bx + bw * 0.5 - 10, by + 120, 3, 28);
      sfCtx.fillRect(bx + bw * 0.5 + 7, by + 120, 3, 28);
    }
  }
  const storefrontMap = finalizeCanvasTexture(sfC, true, aniso, 2, 1);

  // 3c. Atmospheric Distant Skyline Facade Texture (cool glazed bands in coastal haze)
  const [dsC, dsCtx] = makeCanvas(256, 256);
  dsCtx.fillStyle = '#8b99a8';
  dsCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const y = row * 16;
    dsCtx.fillStyle = row % 2 === 0 ? '#69798b' : '#748496';
    dsCtx.fillRect(0, y + 3, 256, 9);
    for (let col = 0; col < 16; col++) {
      const x = col * 16;
      const lit = ((row * 13 + col * 7) % 11) === 0;
      dsCtx.fillStyle = lit ? 'rgba(218, 228, 238, 0.45)' : 'rgba(62, 76, 92, 0.42)';
      dsCtx.fillRect(x + 2, y + 4, 11, 7);
    }
  }
  const distantSkylineMap = finalizeCanvasTexture(dsC, true, aniso, 2, 4);

  // 4. Ringed Palm Bark Texture
  const [barkC, bCtx] = makeCanvas(128, 256);
  bCtx.fillStyle = '#6f5c4a';
  bCtx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 10) {
    bCtx.fillStyle = y % 20 === 0 ? 'rgba(48, 37, 28, 0.55)' : 'rgba(136, 118, 98, 0.35)';
    bCtx.fillRect(0, y, 128, 4);
  }
  for (let i = 0; i < 900; i++) {
    const x = (i * 47) % 128;
    const y = (i * 89) % 256;
    bCtx.fillStyle = i % 2 === 0 ? 'rgba(35,28,20,0.3)' : 'rgba(165,148,128,0.25)';
    bCtx.fillRect(x, y, 3, 2);
  }
  const palmBarkMap = finalizeCanvasTexture(barkC, true, aniso, 1, 3);

  // 4b. Realistic Feathered Coastal Palm Frond Alpha-Cutout Texture (serrated leaflets + rachis stem)
  const [frondC, fCtx] = makeCanvas(256, 512);
  fCtx.clearRect(0, 0, 256, 512);
  // Central stem (rachis) from base (y=512) to tip (y=12)
  const stemGrad = fCtx.createLinearGradient(128, 512, 128, 12);
  stemGrad.addColorStop(0, '#5a6b35');
  stemGrad.addColorStop(0.5, '#6b823c');
  stemGrad.addColorStop(1, '#7c9646');
  fCtx.strokeStyle = stemGrad;
  fCtx.lineWidth = 8;
  fCtx.lineCap = 'round';
  fCtx.beginPath();
  fCtx.moveTo(128, 508);
  fCtx.lineTo(128, 18);
  fCtx.stroke();

  // 26 pairs of slender tapering palm leaflets with organic sunlit olive/emerald shading
  for (let i = 0; i < 28; i++) {
    const t = i / 27; // 0 = base, 1 = tip
    const y = 472 - t * 448;
    // Envelope width peaks in the middle of the frond and tapers cleanly at base and tip
    const span = Math.sin(Math.pow(t, 0.72) * Math.PI) * 112 + 12;
    const droop = 18 + (1 - t) * 26;
    const leafW = 7 + (1 - t) * 5;

    for (const side of [-1, 1]) {
      const tipX = 128 + side * span;
      const tipY = y - droop;
      const ctrlX = 128 + side * span * 0.55;
      const ctrlY = y - droop * 0.35;

      const grad = fCtx.createLinearGradient(128, y, tipX, tipY);
      const shadeShift = ((i * 19 + (side > 0 ? 7 : 0)) % 14) - 7;
      grad.addColorStop(0, `rgb(${48 + shadeShift}, ${88 + shadeShift}, ${38})`);
      grad.addColorStop(0.55, `rgb(${68 + shadeShift}, ${114 + shadeShift}, ${46})`);
      grad.addColorStop(1, `rgb(${94 + shadeShift}, ${134 + shadeShift}, ${56})`);

      fCtx.fillStyle = grad;
      fCtx.beginPath();
      fCtx.moveTo(128, y + leafW * 0.5);
      fCtx.quadraticCurveTo(ctrlX, ctrlY + leafW * 0.4, tipX, tipY);
      fCtx.quadraticCurveTo(ctrlX, ctrlY - leafW * 0.55, 128, y - leafW * 0.45);
      fCtx.closePath();
      fCtx.fill();
    }
  }
  const palmFrondMap = new THREE.CanvasTexture(frondC);
  palmFrondMap.colorSpace = THREE.SRGBColorSpace;
  palmFrondMap.anisotropy = aniso;
  palmFrondMap.needsUpdate = true;

  // 5. Vibrant Flowing Ganga River Water Albedo + Ripple Bump
  const [waterC, wCtx] = makeCanvas(256, 256);
  const wGrad = wCtx.createLinearGradient(0, 0, 0, 256);
  wGrad.addColorStop(0, '#0f7eb0');
  wGrad.addColorStop(0.5, '#1997cc');
  wGrad.addColorStop(1, '#0e74a3');
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    const x = (i * 53) % 256;
    const y = (i * 29) % 256;
    wCtx.fillStyle =
      i % 3 === 0 ? 'rgba(186, 238, 255, 0.28)' : 'rgba(6, 74, 108, 0.22)';
    wCtx.fillRect(x, y, 24 + (i % 30), 3);
  }
  const waterMap = finalizeCanvasTexture(waterC, true, aniso, 18, 12);

  const [wbC, wbCtx] = makeCanvas(256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    for (let x = 0; x < 256; x += 24) {
      const shade = 95 + Math.round(Math.sin(x * 0.08 + y * 0.15) * 45 + Math.cos(y * 0.22) * 20);
      wbCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      wbCtx.fillRect(x, y, 24, 5);
    }
  }
  const waterNormalBump = finalizeCanvasTexture(wbC, false, aniso, 22, 16);

  // 6. Soft Radial Contact Shadow Disc (grounded ambient occlusion under tires & shoes)
  const [csC, csCtx] = makeCanvas(128, 128);
  const radGrad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  radGrad.addColorStop(0, 'rgba(8, 10, 14, 0.78)');
  radGrad.addColorStop(0.55, 'rgba(8, 10, 14, 0.42)');
  radGrad.addColorStop(1, 'rgba(8, 10, 14, 0.0)');
  csCtx.fillStyle = radGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csC);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  contactShadowMap.needsUpdate = true;

  return {
    asphaltMap,
    asphaltBump,
    asphaltRoughness,
    sidewalkMap,
    sidewalkBump,
    buildingFacadeBase,
    storefrontMap,
    distantSkylineMap,
    palmBarkMap,
    palmFrondMap,
    waterNormalBump,
    waterMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      asphaltRoughness.dispose();
      sidewalkMap.dispose();
      sidewalkBump.dispose();
      buildingFacadeBase.dispose();
      storefrontMap.dispose();
      distantSkylineMap.dispose();
      palmBarkMap.dispose();
      palmFrondMap.dispose();
      waterNormalBump.dispose();
      waterMap.dispose();
      contactShadowMap.dispose();
    },
  };
}

export function createBuildingFacadeTexture(
  base: THREE.Texture,
  widthMeters: number,
  heightMeters: number,
): THREE.Texture {
  const cloned = base.clone();
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  // Real-world architectural scale: 1 tile (~3 bays x 4 floors) spans ~10.5m wide x 13.5m tall
  cloned.repeat.set(Math.max(1, Math.round(widthMeters / 10.5)), Math.max(1, Math.round(heightMeters / 13.5)));
  cloned.colorSpace = THREE.SRGBColorSpace;
  const img = base.image as HTMLImageElement | HTMLCanvasElement | null | undefined;
  const isReady =
    Boolean(img) &&
    (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement
      ? img.complete && img.naturalWidth > 0
      : true);
  if (isReady) {
    cloned.needsUpdate = true;
  } else {
    const queue = pendingFacadeClones.get(base);
    if (queue) {
      queue.push(cloned);
    }
  }
  return cloned;
}

export function createStorefrontSignTexture(text: string, accentColor: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 112);
  // Real-world brushed dark architectural signage fascia
  const bg = ctx.createLinearGradient(0, 0, 0, 112);
  bg.addColorStop(0, '#1e222a');
  bg.addColorStop(1, '#12151b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 112);

  // Subtle architectural brushed trim line
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 5);
  ctx.fillRect(0, 107, 512, 5);

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 12, 492, 88);

  // Backlit architectural channel lettering
  ctx.font = 'bold 54px "Bebas Neue", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = accentColor;
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#f8f9fa';
  ctx.fillText(text, 256, 58);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
