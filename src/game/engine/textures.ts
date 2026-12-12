import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  facadeCentralMap: THREE.CanvasTexture;
  facadeOldQuarterMap: THREE.CanvasTexture;
  facadeIndustrialMap: THREE.CanvasTexture;
  facadeResidentialMap: THREE.CanvasTexture;
  facadeResearchMap: THREE.CanvasTexture;
  terrainMap: THREE.CanvasTexture;
  terrainBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTex(tex: THREE.CanvasTexture, maxAniso: number, repeatX = 1, repeatY = 1) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTex(tex: THREE.CanvasTexture, maxAniso: number, repeatX = 1, repeatY = 1) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function makeAsphalt(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1d222c';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wet aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 7)) % 512;
    const v = 26 + ((i * 31) % 18);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Side curb bands
  ctx.fillStyle = '#333c4b';
  ctx.fillRect(0, 0, 26, 512);
  ctx.fillRect(486, 0, 26, 512);

  // Center dashed lane guide (subtle cool silver-blue)
  ctx.fillStyle = '#7ea3c4';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(252, y, 8, 34);
  }

  // Edge lines
  ctx.fillStyle = 'rgba(200, 215, 232, 0.35)';
  ctx.fillRect(36, 0, 4, 512);
  ctx.fillRect(472, 0, 4, 512);

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = (i * 53) % 256;
    const y = (i * 139) % 256;
    const g = 95 + ((i * 29) % 65);
    bctx.fillStyle = `rgb(${g},${g},${g})`;
    bctx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureColorTex(new THREE.CanvasTexture(c), maxAniso, 1, 14),
    bump: configureDataTex(new THREE.CanvasTexture(b), maxAniso, 1, 14),
  };
}

function makeBuildingFacade(
  maxAniso: number,
  wallHex: string,
  frameHex: string,
  litColors: string[],
  windowCols: number,
  windowRows: number,
  seed: number
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 512, 512);

  // Architectural floor slabs & vertical mullions
  const cellW = 512 / windowCols;
  const cellH = 512 / windowRows;

  ctx.fillStyle = frameHex;
  for (let r = 0; r < windowRows; r++) {
    ctx.fillRect(0, r * cellH, 512, 5);
  }
  for (let col = 0; col < windowCols; col++) {
    ctx.fillRect(col * cellW, 0, 4, 512);
  }

  // Deterministic lit/unlit window pattern
  for (let r = 0; r < windowRows; r++) {
    for (let col = 0; col < windowCols; col++) {
      const h = ((r * 37 + col * 17 + seed * 13) * 2654435761) >>> 0;
      const litChance = (h % 100) / 100;
      const wx = col * cellW + 9;
      const wy = r * cellH + 10;
      const ww = cellW - 18;
      const wh = cellH - 18;

      if (litChance < 0.42) {
        ctx.fillStyle = litColors[h % litColors.length];
        ctx.fillRect(wx, wy, ww, wh);
        // Subtle window sill reflection
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(wx, wy, ww, 3);
      } else {
        ctx.fillStyle = '#0d1118';
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(130, 165, 210, 0.08)';
        ctx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.45);
      }
    }
  }

  return configureColorTex(new THREE.CanvasTexture(c), maxAniso, 1, 2);
}

function makeTerrain(maxAniso: number): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#242b33';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle urban stone tile & ground variation
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  for (let i = 0; i < 5000; i++) {
    const x = (i * 89) % 512;
    const y = (i * 211) % 512;
    const v = 30 + ((i * 19) % 16);
    ctx.fillStyle = `rgb(${v},${v + 6},${v + 8})`;
    ctx.fillRect(x, y, 3, 3);
  }

  const b = document.createElement('canvas');
  b.width = 256;
  b.height = 256;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#7f7f7f';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = (i * 47) % 256;
    const y = (i * 113) % 256;
    const v = 100 + ((i * 23) % 55);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(x, y, 2, 2);
  }

  return {
    map: configureColorTex(new THREE.CanvasTexture(c), maxAniso, 36, 36),
    bump: configureDataTex(new THREE.CanvasTexture(b), maxAniso, 36, 36),
  };
}

function makeContactShadow(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const asphalt = makeAsphalt(maxAniso);
  const terrain = makeTerrain(maxAniso);

  const facadeCentralMap = makeBuildingFacade(
    maxAniso,
    '#1c2432',
    '#2c374b',
    ['#68c3f5', '#a9d8f5', '#d7e6f5', '#38bdf8'],
    6,
    8,
    1
  );
  const facadeOldQuarterMap = makeBuildingFacade(
    maxAniso,
    '#3d332c',
    '#2b221c',
    ['#f5b971', '#e8a256', '#c98842'],
    4,
    6,
    2
  );
  const facadeIndustrialMap = makeBuildingFacade(
    maxAniso,
    '#272b32',
    '#3c424d',
    ['#f59e0b', '#fbbf24', '#94a3b8'],
    5,
    5,
    3
  );
  const facadeResidentialMap = makeBuildingFacade(
    maxAniso,
    '#2a333c',
    '#3d4854',
    ['#fde68a', '#fbbf24', '#93c5fd', '#6ee7b7'],
    5,
    7,
    4
  );
  const facadeResearchMap = makeBuildingFacade(
    maxAniso,
    '#262e3f',
    '#475569',
    ['#818cf8', '#38bdf8', '#e0f2fe'],
    6,
    7,
    5
  );
  const contactShadowMap = makeContactShadow();

  const all = [
    asphalt.map,
    asphalt.bump,
    terrain.map,
    terrain.bump,
    facadeCentralMap,
    facadeOldQuarterMap,
    facadeIndustrialMap,
    facadeResidentialMap,
    facadeResearchMap,
    contactShadowMap,
  ];

  return {
    asphaltMap: asphalt.map,
    asphaltBump: asphalt.bump,
    facadeCentralMap,
    facadeOldQuarterMap,
    facadeIndustrialMap,
    facadeResidentialMap,
    facadeResearchMap,
    terrainMap: terrain.map,
    terrainBump: terrain.bump,
    contactShadowMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
