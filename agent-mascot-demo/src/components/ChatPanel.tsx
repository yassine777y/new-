import { useEffect, useRef, useState } from 'react';
import { Bot, Code2, Send, Sparkles, User } from 'lucide-react';
import {
  ANIMATION_META,
  EMOTION_META,
  type AnimationState,
  type ChatMessage,
  type ControllerSnapshot,
  type EmotionState,
} from '../types/mascot';

interface ChatPanelProps {
  messages: ChatMessage[];
  isThinking: boolean;
  snapshot: ControllerSnapshot;
  onSendMessage: (text: string) => void;
  onTypingStateChange: (typing: boolean) => void;
  onReplayReaction: (animation: AnimationState, emotion: EmotionState) => void;
}

const QUICK_PROMPTS = [
  'How can I build a website?',
  'Thank you!',
  'Can you do something impossible?',
  'Hi there!',
  'What makes a great 3D AI mascot?',
  'كيف أبني موقع ويب؟',
];

export function ChatPanel({
  messages,
  isThinking,
  snapshot,
  onSendMessage,
  onTypingStateChange,
  onReplayReaction,
}: ChatPanelProps) {
  const [input, setInput] = useState('');
  const [showJson, setShowJson] = useState(false);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isThinking]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current !== null) {
        window.clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  const handleInputChange = (value: string) => {
    setInput(value);
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    if (value.trim().length > 0) {
      onTypingStateChange(true);
      typingTimeoutRef.current = window.setTimeout(() => {
        onTypingStateChange(false);
      }, 3200);
    } else {
      onTypingStateChange(false);
    }
  };

  const submitPrompt = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned || isThinking) return;
    if (typingTimeoutRef.current !== null) {
      window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    onTypingStateChange(false);
    setInput('');
    onSendMessage(cleaned);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitPrompt(input);
  };

  const activeAnimMeta = ANIMATION_META[snapshot.animation];

  return (
    <aside className="chat-panel" aria-label="AI Agent Conversation">
      {/* Chat Header */}
      <div className="chat-header">
        <div className="chat-identity">
          <div className="agent-avatar-badge">
            <Bot size={16} />
          </div>
          <div>
            <div className="chat-title-row">
              <h2>Kido AI Agent</h2>
              <span className="provider-tag">Mock · Extensible</span>
            </div>
            <p className="chat-subtitle">
              Synced state:{' '}
              <span style={{ color: activeAnimMeta.accent, fontWeight: 600 }}>
                {isThinking ? 'Thinking...' : activeAnimMeta.label}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          className={`json-toggle-btn ${showJson ? 'is-active' : ''}`}
          onClick={() => setShowJson((v) => !v)}
          title="Inspect structured { answer, emotion, animation } payload"
          aria-pressed={showJson}
        >
          <Code2 size={14} />
          <span>JSON</span>
        </button>
      </div>

      {/* Messages Feed */}
      <div className="chat-messages" role="log" aria-live="polite">
        {messages.map((msg) => {
          const isAssistant = msg.role === 'assistant';
          const emotionInfo = msg.emotion ? EMOTION_META[msg.emotion] : null;
          const animInfo = msg.animation ? ANIMATION_META[msg.animation] : null;
          const isRtl = /[\u0600-\u06FF]/.test(msg.text);

          return (
            <div
              key={msg.id}
              className={`msg-row ${isAssistant ? 'msg-row-ai' : 'msg-row-user'}`}
            >
              <div className={`msg-avatar ${isAssistant ? 'is-ai' : 'is-user'}`}>
                {isAssistant ? <Sparkles size={13} /> : <User size={13} />}
              </div>

              <div className={`msg-bubble ${isAssistant ? 'is-ai' : 'is-user'}`}>
                <div className="msg-text" dir={isRtl ? 'rtl' : 'ltr'}>
                  {msg.text}
                </div>

                {isAssistant && emotionInfo && animInfo && msg.animation && msg.emotion && (
                  <div className="msg-meta-row">
                    <button
                      type="button"
                      className="reaction-chip"
                      onClick={() => onReplayReaction(msg.animation!, msg.emotion!)}
                      title="Click to replay this animation on the 3D mascot"
                    >
                      <span
                        className="reaction-dot"
                        style={{ backgroundColor: animInfo.accent }}
                      />
                      <span>{msg.animation}</span>
                      <span className="reaction-sep">/</span>
                      <span style={{ color: emotionInfo.color }}>{msg.emotion}</span>
                    </button>
                    <span className="msg-time">{msg.timestamp}</span>
                  </div>
                )}

                {!isAssistant && (
                  <div className="msg-meta-row msg-meta-user">
                    <span className="msg-time">{msg.timestamp}</span>
                  </div>
                )}

                {isAssistant && showJson && msg.rawPayload && (
                  <pre className="msg-json-block">
                    {JSON.stringify(msg.rawPayload, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          );
        })}

        {isThinking && (
          <div className="msg-row msg-row-ai">
            <div className="msg-avatar is-ai">
              <Sparkles size={13} />
            </div>
            <div className="msg-bubble is-ai thinking-bubble">
              <span className="thinking-label">Thinking</span>
              <span className="typing-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            </div>
          </div>
        )}

        <div ref={feedEndRef} />
      </div>

      {/* Quick Prompt Starters */}
      <div className="quick-prompts-bar" aria-label="Example prompts">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="quick-chip"
            disabled={isThinking}
            onClick={() => submitPrompt(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form className="chat-composer" onSubmit={handleFormSubmit}>
        <input
          type="text"
          className="chat-input"
          placeholder="Ask Kido anything (EN or العربية)..."
          value={input}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (!isThinking && input.trim().length > 0) {
              onTypingStateChange(true);
            }
          }}
          onBlur={() => onTypingStateChange(false)}
          disabled={isThinking}
          aria-label="Message input"
        />
        <button
          type="submit"
          className="send-btn"
          disabled={isThinking || input.trim().length === 0}
          aria-label="Send message"
        >
          <Send size={15} />
          <span>Send</span>
        </button>
      </form>
    </aside>
  );
}
