import * as THREE from 'three';

export interface DeckTextures {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates crisp 2048px architectural orbital deck textures:
 * albedo (sRGB), roughnessMap (linear), and bumpMap (linear).
 */
export function createFloorDeckTextures(): DeckTextures {
  const size = 1024;
  const c = size / 2;

  // 1. Albedo / Emissive-subtle surface
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const baseGrad = ctx.createRadialGradient(c, c, 24, c, c, c);
  baseGrad.addColorStop(0, '#171d26');
  baseGrad.addColorStop(0.32, '#131820');
  baseGrad.addColorStop(0.66, '#0f131a');
  baseGrad.addColorStop(0.9, '#0b0e14');
  baseGrad.addColorStop(1, '#080a0f');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric machined lathe grooves
  for (let r = 24; r < c; r += 6) {
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 18 === 0 ? 'rgba(148, 163, 184, 0.05)' : 'rgba(255, 255, 255, 0.014)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Etched architectural brass & slate orbit rings (precision drafting dial)
  const ringSpecs: { ratio: number; color: string; width: number; dash?: number[] }[] = [
    { ratio: 0.145, color: 'rgba(204, 166, 94, 0.34)', width: 1.8 },
    { ratio: 0.22, color: 'rgba(100, 148, 152, 0.18)', width: 1.1, dash: [6, 10] },
    { ratio: 0.42, color: 'rgba(148, 163, 184, 0.10)', width: 1.0 },
    { ratio: 0.555, color: 'rgba(204, 166, 94, 0.38)', width: 2.0 },
    { ratio: 0.585, color: 'rgba(100, 148, 152, 0.16)', width: 1.0, dash: [10, 8] },
    { ratio: 0.775, color: 'rgba(116, 146, 178, 0.20)', width: 1.3 },
    { ratio: 0.92, color: 'rgba(204, 166, 94, 0.30)', width: 1.8 },
    { ratio: 0.955, color: 'rgba(148, 163, 184, 0.14)', width: 1.2 },
  ];
  for (const rs of ringSpecs) {
    ctx.beginPath();
    ctx.arc(c, c, c * rs.ratio, 0, Math.PI * 2);
    ctx.strokeStyle = rs.color;
    ctx.lineWidth = rs.width;
    ctx.setLineDash(rs.dash ?? []);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 7 Heptafederation precision sector dividers
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * c * 0.145, c + Math.sin(a) * c * 0.145);
    ctx.lineTo(c + Math.cos(a) * c * 0.92, c + Math.sin(a) * c * 0.92);
    ctx.strokeStyle = 'rgba(204, 166, 94, 0.14)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Subtle mid-sector hairline
    const ma = a + Math.PI / 7;
    ctx.beginPath();
    ctx.setLineDash([4, 10]);
    ctx.moveTo(c + Math.cos(ma) * c * 0.22, c + Math.sin(ma) * c * 0.22);
    ctx.lineTo(c + Math.cos(ma) * c * 0.92, c + Math.sin(ma) * c * 0.92);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Crisp compass/astrolabe degree ticks
  for (let d = 0; d < 140; d++) {
    const a = (d / 140) * Math.PI * 2;
    const major = d % 20 === 0;
    const mid = d % 5 === 0;
    const r0 = c * (major ? 0.875 : mid ? 0.895 : 0.908);
    const r1 = c * 0.92;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.strokeStyle = major
      ? 'rgba(204, 166, 94, 0.42)'
      : mid
      ? 'rgba(100, 148, 152, 0.20)'
      : 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = major ? 1.8 : 0.9;
    ctx.stroke();
  }

  // 2. Roughness map (linear — smooth specular rings, satin deck)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#5c5c5c';
  rctx.fillRect(0, 0, 512, 512);
  for (let r = 12; r < 256; r += 4) {
    rctx.beginPath();
    rctx.arc(256, 256, r, 0, Math.PI * 2);
    rctx.strokeStyle = r % 20 === 0 ? '#2b2b2b' : '#6c6c6c';
    rctx.lineWidth = 1.5;
    rctx.stroke();
  }

  // 3. Bump map (linear — crisp engraved ring channels)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);
  for (const rs of ringSpecs) {
    bctx.beginPath();
    bctx.arc(256, 256, 256 * rs.ratio, 0, Math.PI * 2);
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = rs.width * 1.1;
    bctx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.needsUpdate = true;

  return { map, roughnessMap, bumpMap };
}

/**
 * Smooth additive radial glow sprite for crisp optical halos on both GPU and software WebGL.
 */
export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 255, 255, 0.72)');
  grad.addColorStop(0.38, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft vertical gradient beam texture for the central sovereign energy pillar.
 */
export function createBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.25)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.55)');
  grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.18)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle brushed-metal linear roughness map for precision machined towers & rings.
 */
export function createBrushedRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#525252';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    const shade = 65 + Math.floor(Math.sin(y * 0.7) * 18 + ((y * 37) % 24));
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}
