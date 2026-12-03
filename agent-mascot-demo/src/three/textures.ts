import * as THREE from 'three';

function createDeterministicRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a fine procedural matte cotton weave bump texture for clothing.
 */
export function createFabricBumpTexture(
  seed = 101,
  repeat = 6,
  weaveScale = 4,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const rng = createDeterministicRng(seed);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const warp = Math.sin((x / weaveScale) * Math.PI * 2) * 0.5 + 0.5;
        const weft = Math.sin((y / weaveScale) * Math.PI * 2) * 0.5 + 0.5;
        const weave = (x + y) % (weaveScale * 2) < weaveScale ? warp * 0.65 + weft * 0.35 : weft * 0.65 + warp * 0.35;
        const micro = (rng() - 0.5) * 0.22;
        const val = Math.max(0, Math.min(255, Math.round((0.5 + (weave - 0.5) * 0.55 + micro) * 255)));
        const idx = (y * size + x) * 4;
        img.data[idx] = val;
        img.data[idx + 1] = val;
        img.data[idx + 2] = val;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle organic buzz-cut stipple bump texture for short matte hair.
 */
export function createHairBuzzBumpTexture(seed = 202): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#787878';
    ctx.fillRect(0, 0, size, size);
    const rng = createDeterministicRng(seed);
    for (let i = 0; i < 4800; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 0.8 + rng() * 1.9;
      const shade = Math.round(90 + rng() * 130);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 5);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft micro-velvet skin roughness/bump map for stylized matte vinyl/clay warmth.
 */
export function createSkinMicroTexture(seed = 303): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    const rng = createDeterministicRng(seed);
    for (let i = 0; i < size * size; i++) {
      const n = 122 + Math.round((rng() - 0.5) * 28);
      const idx = i * 4;
      img.data[idx] = n;
      img.data[idx + 1] = n;
      img.data[idx + 2] = n;
      img.data[idx + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft radial glow texture for the dark studio floor contact/accent halo.
 */
export function createFloorGlowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.5,
    );
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.18)');
    grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.04)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
