import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Download, Image as ImageIcon, Upload } from 'lucide-react';
import { agentService } from './agent/agentService';
import { ChatPanel } from './components/ChatPanel';
import { MascotCanvas } from './components/MascotCanvas';
import { ReferenceModal } from './components/ReferenceModal';
import type { MascotScene } from './three/MascotScene';
import type {
  AnimationState,
  ChatMessage,
  ControllerSnapshot,
  EmotionState,
} from './types/mascot';

function formatTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'welcome-1',
    role: 'assistant',
    text: "Hey! I'm Kido — an interactive 3D AI Mascot. Orbit around me in 360°, trigger any animation below, or ask me a question in English or Arabic to watch my expressions react in real time.",
    timestamp: formatTime(),
    emotion: 'happy',
    animation: 'wave',
    intent: 'greeting',
    rawPayload: {
      answer:
        "Hey! I'm Kido — an interactive 3D AI Mascot. Orbit around me in 360°, trigger any animation below, or ask me a question in English or Arabic to watch my expressions react in real time.",
      emotion: 'happy',
      animation: 'wave',
    },
  },
];

export default function App() {
  const sceneRef = useRef<MascotScene | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const speakingTimerRef = useRef<number | null>(null);
  const settleIdleTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [isThinking, setIsThinking] = useState(false);
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<ControllerSnapshot>({
    animation: 'idle',
    emotion: 'neutral',
    speaking: false,
    isCustomModel: false,
    customModelName: null,
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  const clearSpeechTimers = useCallback(() => {
    if (speakingTimerRef.current !== null) {
      window.clearTimeout(speakingTimerRef.current);
      speakingTimerRef.current = null;
    }
    if (settleIdleTimerRef.current !== null) {
      window.clearTimeout(settleIdleTimerRef.current);
      settleIdleTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearSpeechTimers();
      unsubscribeRef.current?.();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearSpeechTimers]);

  const handleSceneReady = useCallback((scene: MascotScene | null) => {
    unsubscribeRef.current?.();
    unsubscribeRef.current = null;
    sceneRef.current = scene;

    if (scene) {
      unsubscribeRef.current = scene.controller.subscribe((next) => {
        setSnapshot(next);
      });
    }
  }, []);

  const handleSelectAnimation = useCallback(
    (state: AnimationState) => {
      const controller = sceneRef.current?.controller;
      if (!controller) return;
      clearSpeechTimers();
      controller.setSpeaking(state === 'explaining');
      controller.setState(state);
    },
    [clearSpeechTimers],
  );

  const handleTypingStateChange = useCallback(
    (typing: boolean) => {
      const controller = sceneRef.current?.controller;
      if (!controller || isThinking) return;
      const current = controller.getState();
      if (current.speaking) return;

      if (typing && current.animation !== 'listening') {
        controller.setState('listening');
      } else if (!typing && current.animation === 'listening') {
        controller.setState('idle');
      }
    },
    [isThinking],
  );

  const handleReplayReaction = useCallback(
    (animation: AnimationState, emotion: EmotionState) => {
      const controller = sceneRef.current?.controller;
      if (!controller) return;
      clearSpeechTimers();
      controller.setState(animation, { emotion });
      controller.setSpeaking(animation === 'explaining');
      speakingTimerRef.current = window.setTimeout(() => {
        controller.setSpeaking(false);
        speakingTimerRef.current = null;
      }, 2800);
      settleIdleTimerRef.current = window.setTimeout(() => {
        controller.setState('idle');
        settleIdleTimerRef.current = null;
      }, 4200);
    },
    [clearSpeechTimers],
  );

  const handleSendMessage = useCallback(
    async (text: string) => {
      const controller = sceneRef.current?.controller;
      clearSpeechTimers();

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text,
        timestamp: formatTime(),
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setIsThinking(true);

      controller?.setSpeaking(false);
      controller?.setState('thinking');

      try {
        const res = await agentService.sendMessage(text, nextHistory);
        const aiMsg: ChatMessage = {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          timestamp: formatTime(),
          emotion: res.emotion,
          animation: res.animation,
          intent: res.intent,
          latencyMs: res.metadata?.latencyMs,
          rawPayload: {
            answer: res.answer,
            emotion: res.emotion,
            animation: res.animation,
          },
        };

        setMessages((prev) => [...prev, aiMsg]);
        setIsThinking(false);

        if (controller) {
          controller.setState(res.animation, { emotion: res.emotion });
          controller.setSpeaking(true);

          // Speak duration proportional to answer length so lip-sync feels organic
          const speakDurationMs = Math.min(5400, Math.max(2200, res.answer.length * 24));
          speakingTimerRef.current = window.setTimeout(() => {
            controller.setSpeaking(false);
            speakingTimerRef.current = null;
          }, speakDurationMs);

          // Gracefully linger in emotion then ease back to idle
          settleIdleTimerRef.current = window.setTimeout(() => {
            if (controller.getState().animation === res.animation) {
              controller.setState('idle');
            }
            settleIdleTimerRef.current = null;
          }, speakDurationMs + 1800);
        }
      } catch (err) {
        setIsThinking(false);
        controller?.setSpeaking(false);
        controller?.setState('sorry', { durationMs: 3600 });
        const errMsg = err instanceof Error ? err.message : 'Unexpected agent error';
        showToast(`Agent error: ${errMsg}`);
      }
    },
    [clearSpeechTimers, messages, showToast],
  );

  const handleExportGLB = async () => {
    const scene = sceneRef.current;
    if (!scene) return;
    try {
      const bytes = await scene.exportGLB();
      const kb = (bytes / 1024).toFixed(1);
      showToast(`Exported convenience-kid-mascot.glb (${kb} KB)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export failed';
      showToast(`GLB export error: ${msg}`);
    }
  };

  const handleImportGLBChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !sceneRef.current) return;

    try {
      const result = await sceneRef.current.importGLB(file);
      showToast(
        `Loaded ${file.name} (${result.meshCount} meshes${
          result.clipCount > 0 ? `, ${result.clipCount} clips` : ''
        })`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid GLB/GLTF file';
      showToast(`GLB import error: ${msg}`);
    }
  };

  return (
    <div className="app-shell">
      {/* Minimal Modern SaaS Top Bar */}
      <header className="top-bar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Box size={16} />
          </div>
          <div className="brand-copy">
            <h1>Kido Studio</h1>
            <span className="brand-badge">3D AI Mascot Demo</span>
          </div>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="header-btn"
            onClick={() => setRefModalOpen(true)}
            title="View Visual Character Reference"
          >
            <ImageIcon size={14} />
            <span>Reference</span>
          </button>

          <button
            type="button"
            className="header-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Import a custom .glb or .gltf character model"
          >
            <Upload size={14} />
            <span>Import GLB</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf"
            className="sr-only"
            onChange={handleImportGLBChange}
          />

          <button
            type="button"
            className="header-btn header-btn-accent"
            onClick={handleExportGLB}
            title="Export procedural 3D character as binary .glb"
          >
            <Download size={14} />
            <span>Export GLB</span>
          </button>
        </div>
      </header>

      {/* Main Split Interactive Workspace */}
      <main className="workspace-grid">
        <MascotCanvas
          onSceneReady={handleSceneReady}
          snapshot={snapshot}
          onSelectAnimation={handleSelectAnimation}
        />

        <ChatPanel
          messages={messages}
          isThinking={isThinking}
          snapshot={snapshot}
          onSendMessage={handleSendMessage}
          onTypingStateChange={handleTypingStateChange}
          onReplayReaction={handleReplayReaction}
        />
      </main>

      {/* Visual Reference Comparison Modal */}
      <ReferenceModal open={refModalOpen} onClose={() => setRefModalOpen(false)} />

      {/* Subtle Floating Toast */}
      {toast && (
        <div className="toast-pill" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
