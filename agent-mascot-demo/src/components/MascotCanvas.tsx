import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  Grid3X3,
  Hand,
  Headphones,
  Heart,
  Lightbulb,
  MessageSquareText,
  RotateCcw,
  Smile,
  Sparkles,
} from 'lucide-react';
import { MascotScene } from '../three/MascotScene';
import {
  ANIMATION_META,
  EMOTION_META,
  type AnimationState,
  type CameraPreset,
  type ControllerSnapshot,
} from '../types/mascot';

interface MascotCanvasProps {
  onSceneReady: (scene: MascotScene | null) => void;
  snapshot: ControllerSnapshot;
  onSelectAnimation: (state: AnimationState) => void;
}

const ANIMATION_BUTTONS: {
  id: AnimationState;
  label: string;
  icon: typeof Sparkles;
}[] = [
  { id: 'idle', label: 'Idle', icon: Sparkles },
  { id: 'wave', label: 'Wave', icon: Hand },
  { id: 'listening', label: 'Listening', icon: Headphones },
  { id: 'thinking', label: 'Thinking', icon: Lightbulb },
  { id: 'explaining', label: 'Explaining', icon: MessageSquareText },
  { id: 'happy', label: 'Happy', icon: Smile },
  { id: 'sorry', label: 'Sorry', icon: Heart },
  { id: 'blink', label: 'Blink', icon: Eye },
];

const CAMERA_BUTTONS: { id: CameraPreset; label: string }[] = [
  { id: 'front', label: 'Front' },
  { id: 'threeQuarter', label: '3/4' },
  { id: 'side', label: 'Side' },
  { id: 'back', label: 'Back' },
  { id: 'face', label: 'Face' },
];

export function MascotCanvas({
  onSceneReady,
  snapshot,
  onSelectAnimation,
}: MascotCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<MascotScene | null>(null);
  const [activeCamera, setActiveCamera] = useState<CameraPreset>('front');
  const [wireframe, setWireframe] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new MascotScene(el);
    sceneRef.current = scene;
    onSceneReady(scene);

    // Friendly welcome wave shortly after mount
    const welcomeTimer = window.setTimeout(() => {
      scene.controller.setState('wave', { durationMs: 2600 });
    }, 450);

    return () => {
      window.clearTimeout(welcomeTimer);
      scene.dispose();
      sceneRef.current = null;
      onSceneReady(null);
    };
  }, [onSceneReady]);

  const handleCameraPreset = (preset: CameraPreset) => {
    setActiveCamera(preset);
    sceneRef.current?.setCameraPreset(preset);
  };

  const handleToggleWireframe = () => {
    const next = !wireframe;
    setWireframe(next);
    sceneRef.current?.setWireframe(next);
  };

  const handleRestoreProcedural = () => {
    sceneRef.current?.restoreProceduralCharacter();
  };

  const animMeta = ANIMATION_META[snapshot.animation];
  const emotionMeta = EMOTION_META[snapshot.emotion];

  return (
    <section className="stage-panel" aria-label="Interactive 3D Character Stage">
      {/* Subtle studio backdrop radial glow synced with active emotion */}
      <div
        className="stage-ambient-glow"
        style={{
          background: `radial-gradient(circle at 50% 48%, ${emotionMeta.glow} 0%, rgba(12, 15, 24, 0) 64%)`,
        }}
      />

      {/* WebGL Canvas mount */}
      <div ref={containerRef} className="stage-canvas-host" />

      {/* Top-Left Live Character Status HUD */}
      <div className="stage-hud-top-left">
        <div className="status-pill">
          <span
            className="status-dot"
            style={{
              backgroundColor: animMeta.accent,
              boxShadow: `0 0 12px ${animMeta.accent}`,
            }}
          />
          <div className="status-copy">
            <span className="status-primary">{animMeta.label}</span>
            <span className="status-divider">·</span>
            <span className="status-secondary">
              {snapshot.speaking ? 'Speaking' : emotionMeta.label}
            </span>
          </div>
          {snapshot.speaking && (
            <span className="voice-bars" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          )}
        </div>

        {snapshot.isCustomModel && (
          <button
            type="button"
            className="restore-model-pill"
            onClick={handleRestoreProcedural}
            title="Switch back to built-in Convenience Kid character"
          >
            <RotateCcw size={13} />
            <span>Custom GLB: {snapshot.customModelName} · Restore Kido</span>
          </button>
        )}
      </div>

      {/* Top-Right Camera Angle Presets & Wireframe Toggle */}
      <div className="stage-hud-top-right">
        <div className="camera-bar" role="group" aria-label="Camera angles">
          <Camera size={13} className="camera-bar-icon" aria-hidden="true" />
          {CAMERA_BUTTONS.map((btn) => (
            <button
              key={btn.id}
              type="button"
              className={`camera-btn ${activeCamera === btn.id ? 'is-active' : ''}`}
              onClick={() => handleCameraPreset(btn.id)}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`icon-pill-btn ${wireframe ? 'is-active' : ''}`}
          onClick={handleToggleWireframe}
          title="Toggle 3D Mesh Wireframe"
          aria-pressed={wireframe}
        >
          <Grid3X3 size={14} />
          <span>Wire</span>
        </button>
      </div>

      {/* Bottom Interactive Animation Controller Dock */}
      <div className="stage-hud-bottom">
        <div className="stage-orbit-hint">Drag to orbit 360° · Scroll to zoom</div>
        <div className="animation-dock" role="group" aria-label="Character Animation Controls">
          {ANIMATION_BUTTONS.map(({ id, label, icon: Icon }) => {
            const isActive = snapshot.animation === id;
            const meta = ANIMATION_META[id];
            return (
              <button
                key={id}
                type="button"
                className={`anim-btn ${isActive ? 'is-active' : ''}`}
                style={
                  isActive
                    ? ({
                        '--anim-accent': meta.accent,
                      } as React.CSSProperties)
                    : undefined
                }
                onClick={() => onSelectAnimation(id)}
                title={`${meta.label} (${meta.arLabel}) — ${meta.description}`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
