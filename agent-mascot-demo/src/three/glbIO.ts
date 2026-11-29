import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Exports a Three.js Object3D (e.g., the procedural 3D character) as a binary .glb file
 * and triggers a clean browser download.
 */
export async function exportObjectToGLB(
  object: THREE.Object3D,
  filename = 'convenience-kid-mascot.glb',
): Promise<number> {
  const exporter = new GLTFExporter();

  const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          const json = JSON.stringify(result);
          resolve(new TextEncoder().encode(json).buffer);
        }
      },
      (error) => reject(error),
      { binary: true },
    );
  });

  const blob = new Blob([buffer], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);

  return buffer.byteLength;
}

export interface ImportedGLBResult {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  meshCount: number;
}

/**
 * Loads a user-provided .glb or .gltf file, enables shadows, and auto-normalizes scale
 * so the imported character stands neatly at 1.65m centered at world origin (y = 0).
 */
export async function importGLBFromFile(file: File): Promise<ImportedGLBResult> {
  const loader = new GLTFLoader();
  const arrayBuffer = await file.arrayBuffer();

  const gltf = await new Promise<GLTF>((resolve, reject) => {
    loader.parse(arrayBuffer, '', resolve, reject);
  });

  const model = gltf.scene;
  let meshCount = 0;
  model.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      meshCount++;
    }
  });

  // Normalize bounding box to match studio stage height (~1.65m) standing on y = 0
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.y, size.x, size.z, 0.001);
  const targetHeight = 1.65;
  const scale = targetHeight / maxDim;

  const wrapper = new THREE.Group();
  wrapper.name = `ImportedGLB_${file.name}`;
  model.scale.setScalar(scale);
  model.position.set(
    -center.x * scale,
    -box.min.y * scale,
    -center.z * scale,
  );
  wrapper.add(model);

  return {
    scene: wrapper,
    animations: gltf.animations ?? [],
    meshCount,
  };
}
