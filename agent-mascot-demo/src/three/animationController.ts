import * as THREE from 'three';
import type { AnimationState, ControllerSnapshot, EmotionState } from '../types/mascot';
import type { CharacterRig } from './buildCharacter';

export interface SetStateOptions {
  /** Automatically return to idle after durationMs (optional). */
  durationMs?: number;
  /** Override emotion associated with the animation state. */
  emotion?: EmotionState;
}

type StateListener = (snapshot: ControllerSnapshot) => void;

interface PoseTargets {
  hipsPosY: number;
  hipsPosX: number;
  hipsRotY: number;
  hipsRotZ: number;
  spineRotX: number;
  spineRotY: number;
  spineRotZ: number;
  spineScaleY: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  lShoulderX: number;
  lShoulderY: number;
  lShoulderZ: number;
  lElbowX: number;
  lElbowZ: number;
  lWristX: number;
  lWristZ: number;
  rShoulderX: number;
  rShoulderY: number;
  rShoulderZ: number;
  rElbowX: number;
  rElbowZ: number;
  rWristX: number;
  rWristZ: number;
  lHipX: number;
  lKneeX: number;
  rHipX: number;
  rKneeX: number;
  // Face
  smile: number;
  mouthOpen: number;
  mouthWidth: number;
  mouthShiftX: number;
  lBrowY: number;
  rBrowY: number;
  lBrowZ: number;
  rBrowZ: number;
  eyeSquint: number;
  eyeLookX: number;
  eyeLookY: number;
}

const DEFAULT_EMOTION_BY_ANIMATION: Record<AnimationState, EmotionState> = {
  idle: 'neutral',
  blink: 'neutral',
  happy: 'happy',
  thinking: 'thinking',
  explaining: 'explaining',
  sorry: 'sorry',
  wave: 'happy',
  listening: 'neutral',
};

function createRestPose(): PoseTargets {
  return {
    hipsPosY: 0.67,
    hipsPosX: 0,
    hipsRotY: 0,
    hipsRotZ: 0,
    spineRotX: 0,
    spineRotY: 0,
    spineRotZ: 0,
    spineScaleY: 1,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    lShoulderX: 0.03,
    lShoulderY: 0,
    lShoulderZ: -0.1,
    lElbowX: -0.08,
    lElbowZ: 0,
    lWristX: 0,
    lWristZ: 0,
    rShoulderX: 0.03,
    rShoulderY: 0,
    rShoulderZ: 0.1,
    rElbowX: -0.08,
    rElbowZ: 0,
    rWristX: 0,
    rWristZ: 0,
    lHipX: 0,
    lKneeX: 0,
    rHipX: 0,
    rKneeX: 0,
    smile: 0,
    mouthOpen: 0,
    mouthWidth: 1,
    mouthShiftX: 0,
    lBrowY: 0.003,
    rBrowY: 0.003,
    lBrowZ: 0,
    rBrowZ: 0,
    eyeSquint: 0,
    eyeLookX: 0,
    eyeLookY: 0,
  };
}

/**
 * Pure JavaScript/TypeScript Animation Controller for the 3D AI Mascot.
 * Drives all 8 animation states with frame-rate-independent exponential damping,
 * procedural facial expressions, automatic blinking, gaze tracking, and talking lip-sync.
 * Can be controlled programmatically from React or plain JS (`window.mascotController`).
 */
export class CharacterAnimationController {
  private rig: CharacterRig;
  private currentAnimation: AnimationState = 'idle';
  private baseAnimationBeforeBlink: AnimationState = 'idle';
  private currentEmotion: EmotionState = 'neutral';
  private speaking = false;
  private isCustomModel = false;
  private customModelName: string | null = null;

  private elapsed = 0;
  private stateElapsed = 0;
  private returnTimerId: number | null = null;

  // Natural automatic + explicit blink system
  private blinkProgress = 0; // 0 = open, 1 = closed
  private blinkActive = false;
  private blinkClock = 0;
  private nextAutoBlinkIn = 3.2;
  private pendingDoubleBlink = false;

  // Subtle pointer gaze tracking (-1..1)
  private lookTargetX = 0;
  private lookTargetY = 0;
  private smoothLookX = 0;
  private smoothLookY = 0;

  // Current smoothed pose values for seamless blending between any states
  private current: PoseTargets = createRestPose();
  private listeners = new Set<StateListener>();

  // Base eye/brow positions captured from rig at init
  private readonly leftEyeBasePos: THREE.Vector3;
  private readonly rightEyeBasePos: THREE.Vector3;

  constructor(rig: CharacterRig) {
    this.rig = rig;
    this.leftEyeBasePos = rig.face.leftEyePivot.position.clone();
    this.rightEyeBasePos = rig.face.rightEyePivot.position.clone();
  }

  public getState(): ControllerSnapshot {
    return {
      animation: this.currentAnimation,
      emotion: this.currentEmotion,
      speaking: this.speaking,
      isCustomModel: this.isCustomModel,
      customModelName: this.customModelName,
    };
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getState();
    this.listeners.forEach((fn) => fn(snap));
  }

  public setCustomModelStatus(isCustom: boolean, name: string | null = null): void {
    this.isCustomModel = isCustom;
    this.customModelName = name;
    this.emit();
  }

  /**
   * Transitions the character smoothly into one of the 8 supported animation states.
   */
  public setState(state: AnimationState, options?: SetStateOptions): void {
    if (this.returnTimerId !== null) {
      window.clearTimeout(this.returnTimerId);
      this.returnTimerId = null;
    }

    if (state === 'blink') {
      this.baseAnimationBeforeBlink =
        this.currentAnimation === 'blink' ? this.baseAnimationBeforeBlink : this.currentAnimation;
      this.currentAnimation = 'blink';
      this.triggerBlink();
      this.emit();
      this.returnTimerId = window.setTimeout(() => {
        if (this.currentAnimation === 'blink') {
          this.currentAnimation = this.baseAnimationBeforeBlink;
          this.emit();
        }
        this.returnTimerId = null;
      }, 360);
      return;
    }

    this.currentAnimation = state;
    this.baseAnimationBeforeBlink = state;
    this.stateElapsed = 0;
    this.currentEmotion = options?.emotion ?? DEFAULT_EMOTION_BY_ANIMATION[state];
    this.emit();

    if (options?.durationMs && options.durationMs > 0) {
      this.returnTimerId = window.setTimeout(() => {
        this.returnTimerId = null;
        if (this.currentAnimation === state && !this.speaking) {
          this.setState('idle');
        }
      }, options.durationMs);
    }
  }

  public setEmotion(emotion: EmotionState): void {
    this.currentEmotion = emotion;
    this.emit();
  }

  public setSpeaking(active: boolean): void {
    if (this.speaking !== active) {
      this.speaking = active;
      this.emit();
    }
  }

  public triggerBlink(): void {
    this.blinkActive = true;
    this.blinkClock = 0;
  }

  public setLookTarget(nx: number, ny: number): void {
    this.lookTargetX = THREE.MathUtils.clamp(nx, -1, 1);
    this.lookTargetY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  /**
   * Advances procedural body, facial, blinking, and speech animation smoothly by `dt` seconds.
   */
  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;
    this.stateElapsed += clampedDt;

    // Smooth pointer gaze
    this.smoothLookX = THREE.MathUtils.damp(this.smoothLookX, this.lookTargetX, 5.5, clampedDt);
    this.smoothLookY = THREE.MathUtils.damp(this.smoothLookY, this.lookTargetY, 5.5, clampedDt);

    // Update blink envelope (automatic + explicit)
    this.updateBlink(clampedDt);

    // Evaluate target pose for the active animation state
    const activeAnim =
      this.currentAnimation === 'blink' ? this.baseAnimationBeforeBlink : this.currentAnimation;
    const target = this.evaluateTargetPose(activeAnim, this.elapsed, this.stateElapsed);

    // Overlay emotion facial refinement if explicitly set differently from state default
    this.applyEmotionOverlay(target, this.currentEmotion);

    // Overlay rhythmic natural talking lip-sync whenever speaking is active
    if (this.speaking) {
      const t = this.elapsed;
      const syllable =
        Math.max(
          0,
          Math.sin(t * 13.5) * 0.45 +
            Math.sin(t * 21.0 + 0.9) * 0.35 +
            Math.sin(t * 6.5 + 1.8) * 0.25 +
            0.22,
        );
      target.mouthOpen = Math.max(target.mouthOpen, Math.min(0.85, syllable * 0.72));
    }

    // Exponentially damp every channel for silky-smooth non-snapping transitions
    const bodyLambda = 7.2;
    const armLambda = 8.4;
    const faceLambda = 11.5;

    const c = this.current;
    c.hipsPosY = THREE.MathUtils.damp(c.hipsPosY, target.hipsPosY, bodyLambda, clampedDt);
    c.hipsPosX = THREE.MathUtils.damp(c.hipsPosX, target.hipsPosX, bodyLambda, clampedDt);
    c.hipsRotY = THREE.MathUtils.damp(c.hipsRotY, target.hipsRotY, bodyLambda, clampedDt);
    c.hipsRotZ = THREE.MathUtils.damp(c.hipsRotZ, target.hipsRotZ, bodyLambda, clampedDt);
    c.spineRotX = THREE.MathUtils.damp(c.spineRotX, target.spineRotX, bodyLambda, clampedDt);
    c.spineRotY = THREE.MathUtils.damp(c.spineRotY, target.spineRotY, bodyLambda, clampedDt);
    c.spineRotZ = THREE.MathUtils.damp(c.spineRotZ, target.spineRotZ, bodyLambda, clampedDt);
    c.spineScaleY = THREE.MathUtils.damp(c.spineScaleY, target.spineScaleY, bodyLambda, clampedDt);

    c.headRotX = THREE.MathUtils.damp(c.headRotX, target.headRotX, 8.5, clampedDt);
    c.headRotY = THREE.MathUtils.damp(c.headRotY, target.headRotY, 8.5, clampedDt);
    c.headRotZ = THREE.MathUtils.damp(c.headRotZ, target.headRotZ, 8.5, clampedDt);

    c.lShoulderX = THREE.MathUtils.damp(c.lShoulderX, target.lShoulderX, armLambda, clampedDt);
    c.lShoulderY = THREE.MathUtils.damp(c.lShoulderY, target.lShoulderY, armLambda, clampedDt);
    c.lShoulderZ = THREE.MathUtils.damp(c.lShoulderZ, target.lShoulderZ, armLambda, clampedDt);
    c.lElbowX = THREE.MathUtils.damp(c.lElbowX, target.lElbowX, armLambda, clampedDt);
    c.lElbowZ = THREE.MathUtils.damp(c.lElbowZ, target.lElbowZ, armLambda, clampedDt);
    c.lWristX = THREE.MathUtils.damp(c.lWristX, target.lWristX, armLambda, clampedDt);
    c.lWristZ = THREE.MathUtils.damp(c.lWristZ, target.lWristZ, armLambda, clampedDt);

    c.rShoulderX = THREE.MathUtils.damp(c.rShoulderX, target.rShoulderX, armLambda, clampedDt);
    c.rShoulderY = THREE.MathUtils.damp(c.rShoulderY, target.rShoulderY, armLambda, clampedDt);
    c.rShoulderZ = THREE.MathUtils.damp(c.rShoulderZ, target.rShoulderZ, armLambda, clampedDt);
    c.rElbowX = THREE.MathUtils.damp(c.rElbowX, target.rElbowX, armLambda, clampedDt);
    c.rElbowZ = THREE.MathUtils.damp(c.rElbowZ, target.rElbowZ, armLambda, clampedDt);
    c.rWristX = THREE.MathUtils.damp(c.rWristX, target.rWristX, armLambda, clampedDt);
    c.rWristZ = THREE.MathUtils.damp(c.rWristZ, target.rWristZ, armLambda, clampedDt);

    c.lHipX = THREE.MathUtils.damp(c.lHipX, target.lHipX, bodyLambda, clampedDt);
    c.lKneeX = THREE.MathUtils.damp(c.lKneeX, target.lKneeX, bodyLambda, clampedDt);
    c.rHipX = THREE.MathUtils.damp(c.rHipX, target.rHipX, bodyLambda, clampedDt);
    c.rKneeX = THREE.MathUtils.damp(c.rKneeX, target.rKneeX, bodyLambda, clampedDt);

    c.smile = THREE.MathUtils.damp(c.smile, target.smile, faceLambda, clampedDt);
    c.mouthOpen = THREE.MathUtils.damp(c.mouthOpen, target.mouthOpen, 18.0, clampedDt);
    c.mouthWidth = THREE.MathUtils.damp(c.mouthWidth, target.mouthWidth, faceLambda, clampedDt);
    c.mouthShiftX = THREE.MathUtils.damp(c.mouthShiftX, target.mouthShiftX, faceLambda, clampedDt);
    c.lBrowY = THREE.MathUtils.damp(c.lBrowY, target.lBrowY, faceLambda, clampedDt);
    c.rBrowY = THREE.MathUtils.damp(c.rBrowY, target.rBrowY, faceLambda, clampedDt);
    c.lBrowZ = THREE.MathUtils.damp(c.lBrowZ, target.lBrowZ, faceLambda, clampedDt);
    c.rBrowZ = THREE.MathUtils.damp(c.rBrowZ, target.rBrowZ, faceLambda, clampedDt);
    c.eyeSquint = THREE.MathUtils.damp(c.eyeSquint, target.eyeSquint, faceLambda, clampedDt);
    c.eyeLookX = THREE.MathUtils.damp(c.eyeLookX, target.eyeLookX, 9.0, clampedDt);
    c.eyeLookY = THREE.MathUtils.damp(c.eyeLookY, target.eyeLookY, 9.0, clampedDt);

    // Apply smoothed transforms to the 3D rig
    this.applyToRig(c);
  }

  private updateBlink(dt: number): void {
    if (!this.blinkActive) {
      this.nextAutoBlinkIn -= dt;
      if (this.nextAutoBlinkIn <= 0) {
        this.blinkActive = true;
        this.blinkClock = 0;
        // Occasional natural double-blink (~22% chance)
        this.pendingDoubleBlink = Math.random() < 0.22;
        this.nextAutoBlinkIn = 2.8 + Math.random() * 2.8;
      }
      this.blinkProgress = THREE.MathUtils.damp(this.blinkProgress, 0, 24, dt);
      return;
    }

    this.blinkClock += dt;
    const closeTime = 0.068;
    const holdTime = 0.032;
    const openTime = 0.11;
    const total = closeTime + holdTime + openTime;

    if (this.blinkClock < closeTime) {
      this.blinkProgress = this.blinkClock / closeTime;
    } else if (this.blinkClock < closeTime + holdTime) {
      this.blinkProgress = 1;
    } else if (this.blinkClock < total) {
      this.blinkProgress = 1 - (this.blinkClock - closeTime - holdTime) / openTime;
    } else {
      this.blinkProgress = 0;
      this.blinkActive = false;
      if (this.pendingDoubleBlink) {
        this.pendingDoubleBlink = false;
        this.nextAutoBlinkIn = 0.14;
      }
    }
  }

  private evaluateTargetPose(state: AnimationState, t: number, st: number): PoseTargets {
    const p = createRestPose();

    // Organic universal breathing layer
    const breath = Math.sin(t * 2.15);
    p.spineScaleY = 1 + breath * 0.009;
    p.hipsPosY = 0.67 + breath * 0.005;

    // Subtle pointer gaze bias (damped back on states that look specifically elsewhere)
    const gazeWeight = state === 'thinking' || state === 'sorry' ? 0.25 : 0.75;
    p.headRotY += this.smoothLookX * 0.18 * gazeWeight;
    p.headRotX += -this.smoothLookY * 0.11 * gazeWeight;
    p.eyeLookX += this.smoothLookX * 0.0065 * gazeWeight;
    p.eyeLookY += this.smoothLookY * 0.0045 * gazeWeight;

    switch (state) {
      case 'idle': {
        const sway = Math.sin(t * 0.85);
        p.hipsPosX = sway * 0.014;
        p.hipsRotZ = -sway * 0.015;
        p.hipsRotY = Math.sin(t * 0.55) * 0.04;
        p.spineRotZ = sway * 0.018;
        p.spineRotX = breath * 0.015;
        p.headRotZ = Math.sin(t * 0.7 + 0.8) * 0.032;
        p.headRotX += Math.sin(t * 1.1) * 0.018;
        p.lShoulderZ = -0.105 - breath * 0.016;
        p.rShoulderZ = 0.105 + breath * 0.016;
        p.lShoulderX = 0.03 + Math.sin(t * 0.9) * 0.025;
        p.rShoulderX = 0.03 - Math.sin(t * 0.9) * 0.025;
        p.lElbowX = -0.1 + breath * 0.02;
        p.rElbowX = -0.1 + breath * 0.02;
        // Authentic cool neutral reference expression
        p.smile = 0.02;
        p.lBrowY = 0.003;
        p.rBrowY = 0.003;
        break;
      }

      case 'happy': {
        const bounce = Math.abs(Math.sin(t * 4.8));
        const swing = Math.sin(t * 4.8);
        const flex = 1 - bounce;
        p.lHipX = -0.14 * flex;
        p.lKneeX = 0.28 * flex;
        p.rHipX = -0.14 * flex;
        p.rKneeX = 0.28 * flex;
        p.hipsPosY = 0.67 + bounce * 0.028;

        p.spineRotX = -0.05 + bounce * 0.03;
        p.spineRotZ = swing * 0.045;
        p.headRotZ = -swing * 0.085;
        p.headRotX += -0.06 + bounce * 0.04;

        // Joyful buoyant raised forearms
        p.lShoulderX = -0.45 - bounce * 0.12;
        p.lShoulderZ = -0.34 - bounce * 0.12;
        p.lElbowX = -1.25 - bounce * 0.18;
        p.lElbowZ = -0.15;
        p.lWristZ = swing * 0.15;

        p.rShoulderX = -0.45 - bounce * 0.12;
        p.rShoulderZ = 0.34 + bounce * 0.12;
        p.rElbowX = -1.25 - bounce * 0.18;
        p.rElbowZ = 0.15;
        p.rWristZ = -swing * 0.15;

        // Big warm smile + cheerful lifted brows + slight happy eye squint
        p.smile = 0.98;
        p.mouthOpen = 0.24 + bounce * 0.14;
        p.mouthWidth = 1.15;
        p.lBrowY = 0.022;
        p.rBrowY = 0.022;
        p.lBrowZ = -0.06;
        p.rBrowZ = 0.06;
        p.eyeSquint = 0.24;
        break;
      }

      case 'thinking': {
        const drift = Math.sin(t * 1.35);
        p.hipsPosX = -0.018;
        p.hipsRotY = -0.12;
        p.spineRotX = 0.04;
        p.spineRotZ = 0.04 + drift * 0.015;

        // Thoughtful tilted head glancing subtly upward-right
        p.headRotZ = 0.14 + drift * 0.03;
        p.headRotX = -0.07 + Math.sin(t * 0.9) * 0.025;
        p.headRotY = 0.16 + Math.sin(t * 0.7) * 0.05;

        // Character's right hand (-X, viewer's left) raised cleanly up to rest near chin
        p.lShoulderX = -1.2;
        p.lShoulderY = 0.22;
        p.lShoulderZ = -0.06;
        p.lElbowX = -1.78 + Math.sin(t * 2.2) * 0.04;
        p.lElbowZ = 0.56;
        p.lWristX = -0.16;
        p.lWristZ = 0.14;

        // Other arm comfortably folded near waist
        p.rShoulderX = -0.44;
        p.rShoulderY = -0.35;
        p.rShoulderZ = 0.12;
        p.rElbowX = -1.18;
        p.rElbowZ = -0.42;

        // Asymmetric inquisitive eyebrows + compact offset "hmm" mouth + glancing eyes
        p.lBrowY = 0.024;
        p.lBrowZ = -0.14;
        p.rBrowY = 0.002;
        p.rBrowZ = -0.12;
        p.smile = -0.12;
        p.mouthWidth = 0.66;
        p.mouthShiftX = 0.014;
        p.eyeLookX = 0.006;
        p.eyeLookY = 0.0055;
        break;
      }

      case 'explaining': {
        const g1 = Math.sin(t * 3.1);
        const g2 = Math.sin(t * 2.3 + 1.25);
        const accent = Math.sin(t * 4.2);

        p.hipsRotY = g2 * 0.06;
        p.spineRotX = 0.06 + Math.abs(g1) * 0.02;
        p.spineRotY = g1 * 0.07;
        p.spineRotZ = g2 * 0.03;

        // Engaging head nods & lively attention
        p.headRotX += 0.03 + Math.sin(t * 3.6) * 0.055;
        p.headRotY += g2 * 0.09;
        p.headRotZ = -g1 * 0.055;

        // Expressive alternating presenter hand gestures
        p.lShoulderX = -0.58 - g1 * 0.18;
        p.lShoulderY = 0.15 + g1 * 0.1;
        p.lShoulderZ = -0.24 - Math.max(0, g1) * 0.16;
        p.lElbowX = -1.18 - g1 * 0.22;
        p.lElbowZ = 0.06 - g1 * 0.16;
        p.lWristX = g1 * 0.18;
        p.lWristZ = -0.12 - g1 * 0.12;

        p.rShoulderX = -0.54 - g2 * 0.18;
        p.rShoulderY = -0.15 + g2 * 0.1;
        p.rShoulderZ = 0.24 + Math.max(0, g2) * 0.16;
        p.rElbowX = -1.12 - g2 * 0.22;
        p.rElbowZ = -0.06 - g2 * 0.16;
        p.rWristX = g2 * 0.18;
        p.rWristZ = 0.12 - g2 * 0.12;

        // Animated warm presenter face + rhythmic talking cadence
        p.smile = 0.42;
        p.mouthWidth = 0.98;
        p.mouthOpen = Math.max(0.05, (Math.sin(t * 11.5) * 0.5 + 0.5) * 0.44 * (0.65 + 0.35 * Math.sin(t * 3.8)));
        p.lBrowY = 0.015 + Math.max(0, accent) * 0.008;
        p.rBrowY = 0.015 + Math.max(0, accent) * 0.008;
        p.lBrowZ = -0.03;
        p.rBrowZ = 0.03;
        break;
      }

      case 'sorry': {
        const shake = Math.sin(t * 2.4);
        p.hipsPosY = 0.67;
        p.lHipX = -0.09;
        p.lKneeX = 0.18;
        p.rHipX = -0.09;
        p.rKneeX = 0.18;

        // Slightly slumped, humble apologetic posture
        p.spineRotX = 0.11;
        p.spineRotZ = shake * 0.02;

        // Bowed head with slow empathetic side-to-side shake
        p.headRotX = 0.21;
        p.headRotY = shake * 0.17;
        p.headRotZ = 0.06 + shake * 0.04;

        // Hands drawn softly inward in a gentle apologetic gesture
        p.lShoulderX = -0.34;
        p.lShoulderY = 0.22;
        p.lShoulderZ = -0.06;
        p.lElbowX = -0.96;
        p.lElbowZ = 0.26;
        p.lWristX = -0.15;

        p.rShoulderX = -0.34;
        p.rShoulderY = -0.22;
        p.rShoulderZ = 0.06;
        p.rElbowX = -0.96;
        p.rElbowZ = -0.26;
        p.rWristX = -0.15;

        // Sympathetic angled inner eyebrows + soft downward curve mouth
        p.smile = -0.78;
        p.mouthWidth = 0.84;
        p.mouthOpen = 0.04;
        p.lBrowY = 0.015;
        p.rBrowY = 0.015;
        p.lBrowZ = 0.26; // Inner end up for viewer's left brow
        p.rBrowZ = -0.26; // Inner end up for viewer's right brow
        p.eyeLookY = -0.003;
        break;
      }

      case 'wave': {
        const waveOsc = Math.sin(st * 7.8);
        const waveFollow = Math.sin(st * 7.8 - 0.55);

        p.hipsPosY = 0.67 + Math.abs(Math.sin(st * 3.9)) * 0.012;
        p.spineRotZ = 0.065;
        p.spineRotY = -0.07;
        p.headRotZ = -0.095;
        p.headRotX += -0.04;

        // Raised welcoming waving arm clearly forward (+Z) beside the smiling face
        p.lShoulderX = 0.14;
        p.lShoulderY = 0.42;
        p.lShoulderZ = -1.96 + waveOsc * 0.08;
        p.lElbowX = -0.14;
        p.lElbowZ = -0.95 + waveOsc * 0.36;
        p.lWristZ = waveFollow * 0.28;

        // Relaxed friendly opposite arm
        p.rShoulderX = -0.06;
        p.rShoulderZ = 0.16;
        p.rElbowX = -0.22;

        // Bright warm greeting smile
        p.smile = 0.92;
        p.mouthOpen = 0.16;
        p.mouthWidth = 1.12;
        p.lBrowY = 0.022;
        p.rBrowY = 0.022;
        p.lBrowZ = -0.05;
        p.rBrowZ = 0.05;
        p.eyeSquint = 0.14;
        break;
      }

      case 'listening': {
        // Periodic attentive micro-nod every ~2.6s
        const cycle = t % 2.6;
        const nod = cycle < 0.65 ? Math.sin((cycle / 0.65) * Math.PI * 2) * 0.075 : 0;

        p.spineRotX = 0.085;
        p.spineRotZ = -0.025;
        p.headRotZ = -0.11;
        p.headRotX += 0.02 + nod;
        p.headRotY += 0.03;

        // Calm attentive ready posture (hands subtly poised forward)
        p.lShoulderX = -0.22;
        p.lShoulderY = 0.14;
        p.lShoulderZ = -0.12;
        p.lElbowX = -0.58;
        p.lElbowZ = 0.12;

        p.rShoulderX = -0.22;
        p.rShoulderY = -0.14;
        p.rShoulderZ = 0.12;
        p.rElbowX = -0.58;
        p.rElbowZ = -0.12;

        // Focused attentive face: slightly raised brows, gentle welcoming half-smile
        p.smile = 0.26;
        p.mouthWidth = 0.92;
        p.lBrowY = 0.017;
        p.rBrowY = 0.017;
        p.lBrowZ = -0.03;
        p.rBrowZ = 0.03;
        break;
      }
    }

    return p;
  }

  private applyEmotionOverlay(target: PoseTargets, emotion: EmotionState): void {
    // Allow explicit emotion overrides while preserving state nuance
    if (emotion === 'happy' && target.smile < 0.6) {
      target.smile = 0.82;
      target.lBrowY = Math.max(target.lBrowY, 0.019);
      target.rBrowY = Math.max(target.rBrowY, 0.019);
    } else if (emotion === 'sorry' && target.smile > -0.4) {
      target.smile = -0.68;
      target.lBrowZ = 0.22;
      target.rBrowZ = -0.22;
    } else if (emotion === 'thinking' && this.currentAnimation === 'idle') {
      target.lBrowY = 0.022;
      target.rBrowY = 0.002;
      target.mouthShiftX = 0.011;
      target.mouthWidth = 0.72;
    }
  }

  private applyToRig(c: PoseTargets): void {
    const r = this.rig;

    // Exact kinematic vertical hip compensation so sneakers stay glued to y >= 0 when knees bend
    const thighLen = 0.24;
    const shinLen = 0.34;
    const lLegShorten =
      thighLen * (1 - Math.cos(c.lHipX)) + shinLen * (1 - Math.cos(c.lHipX + c.lKneeX));
    const rLegShorten =
      thighLen * (1 - Math.cos(c.rHipX)) + shinLen * (1 - Math.cos(c.rHipX + c.rKneeX));
    const legDrop = Math.max(lLegShorten, rLegShorten);
    const groundedHipsY = Math.max(0.67 - legDrop, c.hipsPosY - legDrop);

    r.hipsPivot.position.set(c.hipsPosX, groundedHipsY, 0);
    r.hipsPivot.rotation.set(0, c.hipsRotY, c.hipsRotZ);

    r.spinePivot.rotation.set(c.spineRotX, c.spineRotY, c.spineRotZ);
    r.spinePivot.scale.set(1, c.spineScaleY, 1 + (c.spineScaleY - 1) * 0.8);

    r.headPivot.rotation.set(c.headRotX, c.headRotY, c.headRotZ);

    r.leftShoulderPivot.rotation.set(c.lShoulderX, c.lShoulderY, c.lShoulderZ);
    r.leftElbowPivot.rotation.set(c.lElbowX, 0, c.lElbowZ);
    r.leftWristPivot.rotation.set(c.lWristX, 0, c.lWristZ);

    r.rightShoulderPivot.rotation.set(c.rShoulderX, c.rShoulderY, c.rShoulderZ);
    r.rightElbowPivot.rotation.set(c.rElbowX, 0, c.rElbowZ);
    r.rightWristPivot.rotation.set(c.rWristX, 0, c.rWristZ);

    // Legs & counter-rotated ankles so sneakers stay planted flat on studio floor during bounce
    r.leftHipPivot.rotation.x = c.lHipX;
    r.leftKneePivot.rotation.x = c.lKneeX;
    r.leftAnklePivot.rotation.x = -(c.lHipX + c.lKneeX);

    r.rightHipPivot.rotation.x = c.rHipX;
    r.rightKneePivot.rotation.x = c.rKneeX;
    r.rightAnklePivot.rotation.x = -(c.rHipX + c.rKneeX);

    // Eyes: blink + happy squint + subtle gaze offset
    const eyeScaleY = Math.max(0.08, (1 - this.blinkProgress * 0.92) * (1 - c.eyeSquint * 0.35));
    const eyeScaleX = 1 + this.blinkProgress * 0.14 + c.eyeSquint * 0.12;

    r.face.leftEyePivot.scale.set(eyeScaleX, eyeScaleY, 1);
    r.face.rightEyePivot.scale.set(eyeScaleX, eyeScaleY, 1);

    r.face.leftEyePivot.position.set(
      this.leftEyeBasePos.x + c.eyeLookX,
      this.leftEyeBasePos.y + c.eyeLookY,
      this.leftEyeBasePos.z,
    );
    r.face.rightEyePivot.position.set(
      this.rightEyeBasePos.x + c.eyeLookX,
      this.rightEyeBasePos.y + c.eyeLookY,
      this.rightEyeBasePos.z,
    );

    // Eyebrows
    r.face.leftBrow.position.y = c.lBrowY;
    r.face.leftBrow.rotation.z = c.lBrowZ;
    r.face.rightBrow.position.y = c.rBrowY;
    r.face.rightBrow.rotation.z = c.rBrowZ;

    // Morphable 3D mouth
    r.face.updateMouth(c.smile, c.mouthOpen, c.mouthWidth, c.mouthShiftX);
  }

  public dispose(): void {
    if (this.returnTimerId !== null) {
      window.clearTimeout(this.returnTimerId);
      this.returnTimerId = null;
    }
    this.listeners.clear();
  }
}
