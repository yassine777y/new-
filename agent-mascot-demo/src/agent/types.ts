import type { AgentResponse, ChatMessage } from '../types/mascot';

export interface AgentProvider {
  readonly id: string;
  readonly name: string;
  respond(input: string, history: ChatMessage[]): Promise<AgentResponse>;
}

export interface ApiAgentConfig {
  endpointUrl: string;
  apiKey?: string;
  headers?: Record<string, string>;
}
