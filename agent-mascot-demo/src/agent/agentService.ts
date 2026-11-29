import type { AgentResponse, ChatMessage } from '../types/mascot';
import { MockAgentProvider } from './mockAgent';
import type { AgentProvider } from './types';

/**
 * Facade decoupling UI & 3D animation orchestration from the concrete AI provider.
 * Swap providers cleanly at runtime via `agentService.setProvider(new HttpAgentProvider(...))`.
 */
export class AgentService {
  private provider: AgentProvider;

  constructor(initialProvider: AgentProvider = new MockAgentProvider()) {
    this.provider = initialProvider;
  }

  public getProvider(): AgentProvider {
    return this.provider;
  }

  public setProvider(provider: AgentProvider): void {
    this.provider = provider;
  }

  public async sendMessage(input: string, history: ChatMessage[]): Promise<AgentResponse> {
    return this.provider.respond(input, history);
  }
}

export const agentService = new AgentService();
