export type EmotionState = 'happy' | 'thinking' | 'explaining' | 'sorry' | 'neutral';

export type AnimationState =
  | 'idle'
  | 'blink'
  | 'happy'
  | 'thinking'
  | 'explaining'
  | 'sorry'
  | 'wave'
  | 'listening';

export type CameraPreset = 'front' | 'threeQuarter' | 'side' | 'back' | 'face';

export interface AgentResponse {
  answer: string;
  emotion: EmotionState;
  animation: AnimationState;
  intent?: string;
  confidence?: number;
  suggestedFollowUps?: string[];
  metadata?: {
    provider: string;
    latencyMs: number;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  emotion?: EmotionState;
  animation?: AnimationState;
  intent?: string;
  latencyMs?: number;
  rawPayload?: {
    answer: string;
    emotion: EmotionState;
    animation: AnimationState;
  };
}

export interface ControllerSnapshot {
  animation: AnimationState;
  emotion: EmotionState;
  speaking: boolean;
  isCustomModel: boolean;
  customModelName: string | null;
}

export const ANIMATION_META: Record<
  AnimationState,
  { label: string; arLabel: string; accent: string; description: string }
> = {
  idle: {
    label: 'Idle',
    arLabel: 'سكون طبيعي',
    accent: '#94a3b8',
    description: 'Relaxed breathing and subtle natural weight shift',
  },
  blink: {
    label: 'Blink',
    arLabel: 'رمش',
    accent: '#cbd5e1',
    description: 'Natural eye blink reflex',
  },
  happy: {
    label: 'Happy',
    arLabel: 'سعيد',
    accent: '#22c55e',
    description: 'Warm smile with buoyant joyful bounce',
  },
  thinking: {
    label: 'Thinking',
    arLabel: 'يفكر',
    accent: '#8b5cf6',
    description: 'Hand-to-chin pose with thoughtful head tilt',
  },
  explaining: {
    label: 'Explaining',
    arLabel: 'يشرح',
    accent: '#ff6b1a',
    description: 'Expressive hand gestures with animated talking',
  },
  sorry: {
    label: 'Sorry',
    arLabel: 'اعتذار',
    accent: '#f43f5e',
    description: 'Empathetic apologetic expression and gentle head shake',
  },
  wave: {
    label: 'Wave',
    arLabel: 'ترحيب',
    accent: '#38bdf8',
    description: 'Friendly welcoming hand wave and warm smile',
  },
  listening: {
    label: 'Listening',
    arLabel: 'يستمع',
    accent: '#14b8a6',
    description: 'Attentive forward lean and subtle focus nods',
  },
};

export const EMOTION_META: Record<
  EmotionState,
  { label: string; color: string; glow: string }
> = {
  neutral: { label: 'Neutral', color: '#94a3b8', glow: 'rgba(148, 163, 184, 0.25)' },
  happy: { label: 'Happy', color: '#22c55e', glow: 'rgba(34, 197, 94, 0.35)' },
  thinking: { label: 'Thinking', color: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.35)' },
  explaining: { label: 'Explaining', color: '#ff6b1a', glow: 'rgba(255, 107, 26, 0.38)' },
  sorry: { label: 'Sorry', color: '#f43f5e', glow: 'rgba(244, 63, 94, 0.35)' },
};
