import type { AvailableCommand, ContentBlock } from '@agentclientprotocol/sdk';
import type { AcpClient } from './acp-client.js';
import type { AliasDirectory } from './aliases.js';
import { BaseBot } from './base-bot.js';
import { type MediaHandler } from './media.js';
import type { PlatformTransport } from './transport/types.js';
import type { WebhookEmitter } from './webhooks.js';
/**
 * Merge the bridge commands with the commands the agent advertises. Agent
 * commands are namespaced (`acp_compact`) so they can never shadow a bridge
 * command, and names Telegram cannot express (hyphens, other punctuation)
 * are dropped — typing them still works, they just cannot appear in the menu.
 */
export declare function buildCommandMenu(agentCommands: AvailableCommand[] | null): Array<{
    command: string;
    description: string;
    is_ephemeral?: boolean;
}>;
/**
 * Prompt provenance. 'job'/'agent-job' come from the unified job
 * scheduler (operator vs agent-managed — agent jobs are remote content);
 * 'http' is POST /prompt; 'a2a' is a remote peer. User messages have no
 * source.
 */
export type PromptSource = 'job' | 'agent-job' | 'http' | 'a2a';
export interface PlatformBot {
    start(): Promise<void>;
    stop(): void;
    enqueuePrompt(text: string, chatId?: number | string, blocks?: ContentBlock[], onComplete?: (response: string, error?: string) => void, source?: PromptSource, onChunk?: (chunk: string) => void): Promise<void>;
    sendMessage(chatId: number | string, text: string, keyboard?: import('./transport/types.js').Keyboard): Promise<void>;
    /** Send a local file — used by the acp-tools send_file tool. */
    sendFile?(chatId: number | string, filePath: string, caption?: string): Promise<void>;
    /** Chat the agent is currently talking to (busy prompt, else last user chat). */
    defaultChatTarget?(): {
        platform: string;
        chatId: string | number;
    } | null;
    /** Platform label ('telegram', 'discord') for alias routing. */
    readonly platform?: string;
    /** True when this chatId belongs to this bot's own allowlist — delivery routing. */
    ownsChat?(chatId: string | number): boolean;
    /** Health snapshot for /health aggregation. */
    getHealthInfo?(): {
        platform: string;
        busy: boolean;
        busySince: string | null;
        queueLen: number;
        lastTurnEndAt: string | null;
        lastUserMessageAt: string | null;
        cancelPending: boolean;
        /** Polling supervision state — present on platforms with a poll pump (Telegram). */
        pollingState?: 'ok' | 'degraded' | 'error';
        lastSuccessfulPollAt?: string | null;
        consecutiveFailures?: number;
        lastError?: string | null;
    };
    notifyAgentExit(code: number | null): Promise<void>;
    hasActivePrompt(): boolean;
    setMediaHandler(handler: MediaHandler): void;
    setCommandHandler(fn: ((text: string, chatId: number | string) => Promise<boolean>) | null): void;
    /** Outbound event webhooks — optional, no-op when unset. */
    setWebhooks?(emitter: WebhookEmitter | null): void;
    /** Transport health for /status — absent when the bot has no transport. */
    transportHealth?(): {
        ok: boolean;
        lastError?: {
            kind: string;
            message: string;
            at: number;
        };
    };
}
interface BridgeBotOpts {
    acp: AcpClient;
    transport: PlatformTransport;
    allowedChatIds: number[];
    allowedUserIds?: number[];
    agentCmd: string;
    showThoughts?: boolean;
    nativeDrafts?: boolean;
    nativeStopButton?: boolean;
    /** Enable Telegram's topic sidebar in private chats (Bot API 10.5). */
    privateTopics?: boolean;
    showTools?: boolean;
    showPlan?: boolean;
    streaming?: boolean;
    echoInjectedPrompts?: boolean;
    logPreviewLength?: number;
    mediaHandler?: MediaHandler | null;
    onCommand?: ((text: string, chatId: number | string) => Promise<boolean>) | null;
    onPrompt?: ((text: string, chatId: number | string) => void) | null;
    aliases?: AliasDirectory | null;
    timezone?: string;
    jobs?: import('./jobs.js').JobManager;
    jobsSummary?: () => string | null;
    networkSummary?: () => string | null;
    transportsSummary?: () => string | null;
    onUserMessageAt?: (ms: number) => void;
    lastUserMessageAtMs?: number | null;
    /** Auto-cancel unanswered permission requests after this many ms (0 = never). */
    permissionTimeoutMs?: number;
    /** Ms before an ignored cancellation escalates to an agent restart. */
    cancelTimeoutMs?: number;
}
export declare class BridgeBot extends BaseBot {
    private allowedChatIds;
    private allowedUserIds;
    private transport;
    private privateTopics;
    /** Last known sender per chat — target for ephemeral command output. */
    private lastUserByChat;
    /** Chat type per chat ('private' | 'group' | 'supergroup' | …). */
    private chatTypeByChat;
    protected readonly maxLen = 4096;
    constructor({ acp, transport, allowedChatIds, allowedUserIds, agentCmd, showThoughts, nativeDrafts, nativeStopButton, privateTopics, showTools, showPlan, streaming, echoInjectedPrompts, logPreviewLength, mediaHandler, onCommand, onPrompt, aliases, timezone, jobs, jobsSummary, networkSummary, transportsSummary, onUserMessageAt, lastUserMessageAtMs, permissionTimeoutMs, cancelTimeoutMs, }: BridgeBotOpts);
    transportHealth(): import("./transport/types.js").TransportHealth;
    /** Throw the transport error — keeps BaseBot's try/catch semantics. */
    private _must;
    start(): Promise<void>;
    stop(): void;
    /** Last menu pushed to Telegram — no-op re-registrations are skipped. */
    private _commandMenuKey;
    /** Agent advertised or changed its commands: refresh the "/" menu. */
    protected _onAgentCommands(commands: AvailableCommand[]): void;
    private _registerCommandMenu;
    private _isAllowed;
    /** Platform routing: true when this chatId belongs to this bot's allowlist. */
    ownsChat(chatId: string | number): boolean;
    protected _currentChannel(): string | number | null;
    protected _sendNewMessage(text: string): Promise<{
        messageId: number | string;
    }>;
    protected _editMessage(messageId: number | string, text: string): Promise<void>;
    protected _sendOverflowChunk(chunk: string): Promise<void>;
    protected _sendPlain(text: string, chatId?: string | number): Promise<void>;
    protected _addQueuedReaction(channelId: string | number, messageId: string | number): Promise<void>;
    protected _clearQueuedReaction(channelId: string | number, messageId: string | number): Promise<void>;
    protected _addTranscribingReaction(channelId: string | number, messageId: string | number): Promise<void>;
    protected _clearTranscribingReaction(channelId: string | number, messageId: string | number): Promise<void>;
    private _onMessage;
    /**
     * Sender/chat identity for the prompt prefix and alias directory.
     * DMs: sender name doubles as chat name; groups: chatTitle is the
     * destination, sender is who spoke.
     */
    private _senderInfo;
    private _replyContext;
    private _mediaExt;
    private _handleMedia;
    private _handleVoiceNote;
    protected _handleBuiltinCommand(text: string, chatId: string | number): Promise<boolean>;
    _handlePermission(params: any): Promise<any>;
    /**
     * Sensitive callbacks (permission decisions, reconnect) require an operator:
     * private chats are always allowed (single human member); group chats require
     * `from.id` in `allowedUserIds`.
     */
    private _isOperatorCallback;
    private _answer;
    private _onCallback;
    protected _deleteMessage(messageId: string | number): Promise<void>;
    protected _supportsDrafts(): boolean;
    protected _supportsRichDrafts(): boolean;
    protected _sendRichDraftToPlatform(draftId: number, rich: {
        blocks?: unknown[];
        markdown?: string;
    }, opts?: {
        canStop?: boolean;
    }): Promise<void>;
    protected _sendDraftToPlatform(draftId: number, text: string, opts?: {
        canStop?: boolean;
    }): Promise<void>;
    protected _sendTypingTo(chatId: string | number): void;
    notifyAgentExit(code: number | null): Promise<void>;
    protected _sendPlatformFile(chatId: string | number, filePath: string, caption?: string): Promise<void>;
    protected _supportsButtons(): boolean;
    protected _sendButtons(channelId: number | string, text: string, keyboard?: import('./transport/types.js').Keyboard): Promise<{
        messageId?: number | string;
    } | undefined>;
    protected _editButtons(channelId: number | string, messageId: number | string, text: string, keyboard?: import('./transport/types.js').Keyboard): Promise<void>;
    protected _answerCallback(callbackId: string, text?: string): Promise<void>;
    protected _sendPlatformMessage(chatId: number | string, text: string, replyToId?: number | string): Promise<{
        messageId?: number | string;
    }>;
}
export {};
//# sourceMappingURL=bot.d.ts.map