import type { AgentResponse, AnimationState, ChatMessage, EmotionState } from '../types/mascot';
import type { AgentProvider, ApiAgentConfig } from './types';

const VALID_EMOTIONS: ReadonlySet<EmotionState> = new Set([
  'happy',
  'thinking',
  'explaining',
  'sorry',
  'neutral',
]);

const VALID_ANIMATIONS: ReadonlySet<AnimationState> = new Set([
  'idle',
  'blink',
  'happy',
  'thinking',
  'explaining',
  'sorry',
  'wave',
  'listening',
]);

/**
 * Extensible HTTP / LLM API adapter ready for plugging in a real backend later.
 * Expects JSON response shaped as `{ answer: string, emotion: EmotionState, animation: AnimationState }`.
 */
export class HttpAgentProvider implements AgentProvider {
  public readonly id = 'http-llm-api';
  public readonly name = 'External LLM API';
  private config: ApiAgentConfig;

  constructor(config: ApiAgentConfig) {
    this.config = config;
  }

  public async respond(input: string, history: ChatMessage[]): Promise<AgentResponse> {
    const started = performance.now();

    const response = await fetch(this.config.endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.apiKey ? { Authorization: `Bearer ${this.config.apiKey}` } : {}),
        ...(this.config.headers ?? {}),
      },
      body: JSON.stringify({
        message: input,
        history: history.slice(-10).map((m) => ({ role: m.role, content: m.text })),
        responseContract: {
          answer: 'string',
          emotion: ['happy', 'thinking', 'explaining', 'sorry', 'neutral'],
          animation: ['idle', 'blink', 'happy', 'thinking', 'explaining', 'sorry', 'wave', 'listening'],
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Agent API error: HTTP ${response.status}`);
    }

    const data = (await response.json()) as Partial<AgentResponse>;
    const emotion: EmotionState =
      data.emotion && VALID_EMOTIONS.has(data.emotion) ? data.emotion : 'neutral';
    const animation: AnimationState =
      data.animation && VALID_ANIMATIONS.has(data.animation) ? data.animation : 'explaining';

    return {
      answer: typeof data.answer === 'string' && data.answer.trim() ? data.answer : 'Response received.',
      emotion,
      animation,
      intent: data.intent ?? 'api_response',
      metadata: {
        provider: this.id,
        latencyMs: Math.round(performance.now() - started),
      },
    };
  }
}
