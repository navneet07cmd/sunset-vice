import * as THREE from 'three';

const ASPHALT_URL = '/src/assets/images/asphalt_road_tile_1797261458716.jpg';
const SIDEWALK_URL = '/src/assets/images/concrete_sidewalk_tile_1797261461334.jpg';
const FACADE_URL = '/src/assets/images/building_facade_tile_1797261459356.jpg';

export interface ProceduralTexturePack {
  asphaltMap: THREE.Texture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.Texture;
  sidewalkBump: THREE.CanvasTexture;
  buildingFacadeBase: THREE.Texture;
  palmBarkMap: THREE.CanvasTexture;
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
  loader: THREE.TextureLoader,
  url: string,
  anisotropy: number,
  repeatX: number,
  repeatY: number,
  onReady?: (tex: THREE.Texture) => void,
): THREE.Texture {
  const tex = loader.load(url, (loadedTex) => {
    loadedTex.needsUpdate = true;
    onReady?.(loadedTex);
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

const pendingFacadeClones = new WeakMap<THREE.Texture, THREE.Texture[]>();

export function createProceduralTexturePack(
  maxAnisotropy: number,
  onTextureLoaded?: () => void,
): ProceduralTexturePack {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 16));
  const loader = new THREE.TextureLoader();

  // 1. Photorealistic Seamless Asphalt Albedo + Procedural Micro-Aggregate Bump
  const asphaltMap = loadRealisticTile(loader, ASPHALT_URL, aniso, 34, 30, onTextureLoaded);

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

  // 2. Photorealistic Seamless Poured Concrete Sidewalk Albedo + Expansion Joint Bump
  const sidewalkMap = loadRealisticTile(loader, SIDEWALK_URL, aniso, 8, 8, onTextureLoaded);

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
  const buildingFacadeBase = loadRealisticTile(loader, FACADE_URL, aniso, 1, 1, (loadedTex) => {
    for (const clone of facadeClones) {
      clone.image = loadedTex.image;
      clone.needsUpdate = true;
    }
    facadeClones.length = 0;
    onTextureLoaded?.();
  });
  pendingFacadeClones.set(buildingFacadeBase, facadeClones);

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

  // 5. Natural Realistic Coastal Ocean Water Albedo + Ripple Bump
  const [waterC, wCtx] = makeCanvas(256, 256);
  const wGrad = wCtx.createLinearGradient(0, 0, 0, 256);
  wGrad.addColorStop(0, '#164d63');
  wGrad.addColorStop(0.5, '#1b6078');
  wGrad.addColorStop(1, '#14475c');
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    const x = (i * 53) % 256;
    const y = (i * 29) % 256;
    wCtx.fillStyle =
      i % 4 === 0 ? 'rgba(220, 240, 248, 0.14)' : 'rgba(10, 38, 52, 0.18)';
    wCtx.fillRect(x, y, 22 + (i % 28), 3);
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
    sidewalkMap,
    sidewalkBump,
    buildingFacadeBase,
    palmBarkMap,
    waterNormalBump,
    waterMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      sidewalkMap.dispose();
      sidewalkBump.dispose();
      buildingFacadeBase.dispose();
      palmBarkMap.dispose();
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
  if (base.image) {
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
