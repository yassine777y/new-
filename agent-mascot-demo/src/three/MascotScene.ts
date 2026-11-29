import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AnimationState, CameraPreset, EmotionState } from '../types/mascot';
import { EMOTION_META } from '../types/mascot';
import { buildConvenienceKidCharacter, type CharacterRig } from './buildCharacter';
import { CharacterAnimationController } from './animationController';
import { exportObjectToGLB, importGLBFromFile } from './glbIO';
import { createFloorGlowTexture } from './textures';

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 1.06, 2.75], target: [0, 0.92, 0] },
  threeQuarter: { pos: [1.35, 1.18, 2.42], target: [0, 0.92, 0] },
  side: { pos: [2.65, 1.06, 0.15], target: [0, 0.92, 0] },
  back: { pos: [0, 1.08, -2.72], target: [0, 0.92, 0] },
  face: { pos: [0.18, 1.38, 1.05], target: [0, 1.34, 0] },
};

/**
 * Self-contained Three.js Studio Stage managing lighting, shadows, OrbitControls,
 * procedural Convenience Kid character, AnimationController, wireframe mode, and GLB I/O.
 */
export class MascotScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget;

  public readonly rig: CharacterRig;
  public readonly controller: CharacterAnimationController;

  private customModelGroup: THREE.Group | null = null;
  private customMixer: THREE.AnimationMixer | null = null;

  private floorGlowMat: THREE.MeshBasicMaterial;
  private floorRingMat: THREE.MeshBasicMaterial;
  private floorGlowTexture: THREE.CanvasTexture;
  private currentGlowColor = new THREE.Color('#ff6b1a');
  private targetGlowColor = new THREE.Color('#ff6b1a');

  private clock = new THREE.Clock();
  private rafId = 0;
  private resizeObserver: ResizeObserver;
  private cameraGoal: CameraGoal | null = null;
  private wireframeEnabled = false;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || 640, container.clientHeight || 480);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Scene + soft studio environment IBL
    this.scene = new THREE.Scene();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.44;

    // Camera
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;
    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    this.camera.position.set(0.32, 1.08, 2.78);

    // OrbitControls — smooth 360° turnaround inspection
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 0.92, 0);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 4.6;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.515;
    this.controls.addEventListener('start', () => {
      // Immediately cancel preset tween when user orbits manually
      this.cameraGoal = null;
    });

    // Studio three-point + dual rim lighting
    this.setupLighting();

    // Minimalist dark studio floor, contact shadow & emotion-reactive aura
    this.floorGlowTexture = createFloorGlowTexture();
    const { glowMat, ringMat } = this.setupStageFloor();
    this.floorGlowMat = glowMat;
    this.floorRingMat = ringMat;

    // Build stylized procedural Convenience Kid + Animation Controller
    this.rig = buildConvenienceKidCharacter();
    this.scene.add(this.rig.root);

    this.controller = new CharacterAnimationController(this.rig);
    this.controller.subscribe((snap) => {
      const meta = EMOTION_META[snap.emotion];
      this.targetGlowColor.set(meta.color);
    });

    // Expose controller globally for direct JS scripting / inspection
    this.exposeGlobalApi();

    // Subtle pointer gaze tracking
    this.container.addEventListener('pointermove', this.handlePointerMove);
    this.container.addEventListener('pointerleave', this.handlePointerLeave);

    // Responsive sizing
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Start render loop
    this.clock.start();
    this.animate();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#fff5ec', '#1a2033', 0.68);
    this.scene.add(hemi);

    // Soft warm studio key light casting crisp ground shadows
    const keyLight = new THREE.DirectionalLight('#fff4e8', 2.2);
    keyLight.position.set(2.2, 3.6, 3.1);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -1.4;
    keyLight.shadow.camera.right = 1.4;
    keyLight.shadow.camera.top = 2.1;
    keyLight.shadow.camera.bottom = -0.5;
    keyLight.shadow.bias = -0.00035;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 3.2;
    this.scene.add(keyLight);

    // Cool opposite studio fill light for clean volume readability
    const fillLight = new THREE.DirectionalLight('#b4d0ff', 0.68);
    fillLight.position.set(-2.8, 1.9, 2.0);
    this.scene.add(fillLight);

    // Warm orange-tinted rim backlight separating black hair & pants cleanly from dark stage
    const warmRim = new THREE.DirectionalLight('#ff9a52', 1.65);
    warmRim.position.set(-1.7, 2.3, -2.6);
    this.scene.add(warmRim);

    // Subtle cool rim opposite for editorial 3D depth
    const coolRim = new THREE.DirectionalLight('#60a5fa', 1.05);
    coolRim.position.set(1.9, 2.1, -2.5);
    this.scene.add(coolRim);
  }

  private setupStageFloor(): {
    glowMat: THREE.MeshBasicMaterial;
    ringMat: THREE.MeshBasicMaterial;
  } {
    // Ground contact shadow catcher
    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 64),
      new THREE.ShadowMaterial({ opacity: 0.48 }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);

    // Subtle dark matte studio plinth disc
    const plinthGeo = new THREE.CylinderGeometry(0.76, 0.82, 0.026, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#111520',
      roughness: 0.82,
      metalness: 0.15,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.013;
    plinth.receiveShadow = true;
    this.scene.add(plinth);

    // Crisp hairline rim ring around studio pedestal
    const ringGeo = new THREE.RingGeometry(0.755, 0.772, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ff6b1a',
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    this.scene.add(ring);

    // Soft emotion-reactive radial under-glow
    const glowGeo = new THREE.PlaneGeometry(2.15, 2.15);
    const glowMat = new THREE.MeshBasicMaterial({
      map: this.floorGlowTexture,
      color: '#ff6b1a',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glowPlane = new THREE.Mesh(glowGeo, glowMat);
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.y = 0.003;
    this.scene.add(glowPlane);

    return { glowMat, ringMat };
  }

  private exposeGlobalApi(): void {
    const api = {
      setState: (state: AnimationState, durationMs?: number) =>
        this.controller.setState(state, durationMs ? { durationMs } : undefined),
      setEmotion: (emotion: EmotionState) => this.controller.setEmotion(emotion),
      triggerBlink: () => this.controller.triggerBlink(),
      setSpeaking: (active: boolean) => this.controller.setSpeaking(active),
      setCameraPreset: (preset: CameraPreset) => this.setCameraPreset(preset),
      setWireframe: (enabled: boolean) => this.setWireframe(enabled),
      exportGLB: () => this.exportGLB(),
      getState: () => this.controller.getState(),
    };
    (window as unknown as Record<string, unknown>).mascotController = api;
  }

  public setCameraPreset(preset: CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    this.cameraGoal = {
      position: new THREE.Vector3(...cfg.pos),
      target: new THREE.Vector3(...cfg.target),
    };
  }

  public setWireframe(enabled: boolean): void {
    this.wireframeEnabled = enabled;
    const apply = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if ('wireframe' in m) {
              (m as THREE.MeshStandardMaterial).wireframe = enabled;
            }
          });
        }
      });
    };
    apply(this.rig.root);
    if (this.customModelGroup) {
      apply(this.customModelGroup);
    }
  }

  public getWireframe(): boolean {
    return this.wireframeEnabled;
  }

  public async exportGLB(): Promise<number> {
    const targetObj = this.customModelGroup ?? this.rig.root;
    return exportObjectToGLB(targetObj, 'convenience-kid-mascot.glb');
  }

  public async importGLB(file: File): Promise<{ meshCount: number; clipCount: number }> {
    const imported = await importGLBFromFile(file);
    this.clearCustomModel();

    this.rig.root.visible = false;
    this.customModelGroup = imported.scene;
    this.scene.add(this.customModelGroup);
    if (this.wireframeEnabled) {
      this.setWireframe(true);
    }

    if (imported.animations.length > 0) {
      this.customMixer = new THREE.AnimationMixer(this.customModelGroup);
      const action = this.customMixer.clipAction(imported.animations[0]);
      action.play();
    }

    this.controller.setCustomModelStatus(true, file.name);
    this.setCameraPreset('front');

    return {
      meshCount: imported.meshCount,
      clipCount: imported.animations.length,
    };
  }

  public restoreProceduralCharacter(): void {
    this.clearCustomModel();
    this.rig.root.visible = true;
    this.controller.setCustomModelStatus(false, null);
    this.setCameraPreset('front');
  }

  private clearCustomModel(): void {
    if (this.customMixer) {
      this.customMixer.stopAllAction();
      this.customMixer = null;
    }
    if (this.customModelGroup) {
      this.scene.remove(this.customModelGroup);
      this.customModelGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry?.dispose();
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => m.dispose());
        }
      });
      this.customModelGroup = null;
    }
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.controller.setLookTarget(nx, ny);
  };

  private handlePointerLeave = (): void => {
    this.controller.setLookTarget(0, 0);
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);

    // Update procedural mascot animation controller
    this.controller.update(dt);

    // Update imported GLB AnimationMixer if active
    if (this.customMixer) {
      this.customMixer.update(dt);
    }

    // Smoothly transition floor emotion halo color
    this.currentGlowColor.lerp(this.targetGlowColor, Math.min(1, dt * 4.5));
    this.floorGlowMat.color.copy(this.currentGlowColor);
    this.floorRingMat.color.copy(this.currentGlowColor);

    // Smooth camera preset transitions
    if (this.cameraGoal) {
      const alpha = 1 - Math.exp(-6.5 * dt);
      this.camera.position.lerp(this.cameraGoal.position, alpha);
      this.controls.target.lerp(this.cameraGoal.target, alpha);
      if (
        this.camera.position.distanceTo(this.cameraGoal.position) < 0.005 &&
        this.controls.target.distanceTo(this.cameraGoal.target) < 0.005
      ) {
        this.cameraGoal = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.container.removeEventListener('pointermove', this.handlePointerMove);
    this.container.removeEventListener('pointerleave', this.handlePointerLeave);

    this.clearCustomModel();
    this.controller.dispose();
    this.rig.dispose();
    this.floorGlowTexture.dispose();
    this.floorGlowMat.dispose();
    this.floorRingMat.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.controls.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
