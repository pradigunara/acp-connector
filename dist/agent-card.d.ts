import type { A2aConfig } from './config.js';
export declare const A2A_PROTOCOL_VERSION = "0.3";
export interface AgentCard {
    protocolVersion: string;
    name: string;
    description: string;
    url: string;
    version: string;
    preferredTransport: string;
    provider?: {
        organization?: string;
        url?: string;
    };
    capabilities: {
        streaming: boolean;
        pushNotifications: boolean;
    };
    defaultInputModes: string[];
    defaultOutputModes: string[];
    skills?: Array<{
        id: string;
        name: string;
        description: string;
        tags: string[];
        examples: string[];
    }>;
    securitySchemes?: Record<string, unknown>;
    [key: string]: unknown;
}
/**
 * Builds the A2A Agent Card from the `a2a.card` config block.
 * Config is truth: nothing here is inferred from the agent's internals.
 */
export declare function buildAgentCard(config: A2aConfig, baseUrl: string): AgentCard;
//# sourceMappingURL=agent-card.d.ts.map