import type { ContentBlock } from '@agentclientprotocol/sdk';
import type { AcpClient } from './acp-client.js';
import type { PlatformBot, PromptSource } from './bot.js';
import type { MediaHandler } from './media.js';
import type { WebhookEmitter } from './webhooks.js';
/**
 * Headless PlatformBot: processes the prompt queue against the ACP
 * session without any messaging platform. This is what makes the bridge
 * runnable in containers, tests, or any deployment without Telegram or
 * Discord — prompts come from HTTP /prompt or A2A tasks, responses are
 * delivered through the onComplete callback instead of a chat.
 */
export declare class LoopbackBot implements PlatformBot {
    private acp;
    private queue;
    private busy;
    /** True while the queue loop owns (or is waiting for) the shared turn. */
    private _queueActive;
    private webhooks;
    private onCommand;
    constructor(acp: AcpClient);
    start(): Promise<void>;
    stop(): void;
    enqueuePrompt(text: string, _chatId?: number | string, blocks?: ContentBlock[], onComplete?: (response: string, error?: string) => void, source?: PromptSource, onChunk?: (chunk: string) => void): Promise<void>;
    sendMessage(_chatId: number | string, text: string): Promise<void>;
    notifyAgentExit(code: number | null): Promise<void>;
    hasActivePrompt(): boolean;
    /**
     * Permission routing compatibility: headless mode has no human to ask,
     * so the first 'allow*' option is auto-selected (mirrors the fallback in
     * AcpClient._handlePermission).
     */
    _handlePermission(params: any): unknown;
    setMediaHandler(_handler: MediaHandler): void;
    setWebhooks(emitter: WebhookEmitter | null): void;
    setCommandHandler(fn: ((text: string, chatId: number | string) => Promise<boolean>) | null): void;
    private _process;
}
//# sourceMappingURL=loopback.d.ts.map