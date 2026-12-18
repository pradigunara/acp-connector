import type { AcpClient } from './acp-client.js';
import type { AliasDirectory } from './aliases.js';
import { BaseBot } from './base-bot.js';
import { type MediaHandler } from './media.js';
import type { PlatformTransport } from './transport/types.js';
interface DiscordBotOpts {
    acp: AcpClient;
    transport: PlatformTransport;
    allowedChannelIds: string[];
    allowedUserIds?: string[];
    agentCmd: string;
    showThoughts?: boolean;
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
export declare class DiscordBot extends BaseBot {
    private allowedChannelIds;
    private allowedUserIds;
    private transport;
    private currentMessage;
    protected readonly maxLen = 2000;
    constructor({ acp, transport, allowedChannelIds, allowedUserIds, agentCmd, showThoughts, showTools, showPlan, streaming, echoInjectedPrompts, logPreviewLength, mediaHandler, onCommand, onPrompt, aliases, timezone, jobs, jobsSummary, networkSummary, transportsSummary, onUserMessageAt, lastUserMessageAtMs, permissionTimeoutMs, cancelTimeoutMs, }: DiscordBotOpts);
    transportHealth(): import("./transport/types.js").TransportHealth;
    private _must;
    start(): Promise<void>;
    stop(): void;
    private _isAllowed;
    /** Platform routing: true when this chatId belongs to this bot's allowlist. */
    ownsChat(chatId: string | number): boolean;
    protected _currentChannel(): string | number | null;
    protected _sendNewMessage(text: string): Promise<{
        messageId: number | string;
    }>;
    protected _editMessage(_messageId: number | string, text: string): Promise<void>;
    protected _sendOverflowChunk(chunk: string): Promise<void>;
    protected _sendPlain(text: string, chatId?: string | number): Promise<void>;
    protected _addQueuedReaction(channelId: string | number, messageId: string | number): Promise<void>;
    protected _clearQueuedReaction(channelId: string | number, messageId: string | number): Promise<void>;
    protected _addTranscribingReaction(channelId: string | number, messageId: string | number): Promise<void>;
    protected _clearTranscribingReaction(channelId: string | number, messageId: string | number): Promise<void>;
    private _onMessage;
    /**
     * Sender/chat identity for the prompt prefix and alias directory.
     * DMs: author display name doubles as chat name; guild channels: the
     * channel name is the destination, sender is who spoke.
     */
    private _senderInfo;
    private _replyContext;
    private _handleDiscordMedia;
    private _handleDiscordVoiceNote;
    protected _handleBuiltinCommand(text: string, channelId: string | number): Promise<boolean>;
    protected _supportsButtons(): boolean;
    protected _sendButtons(channelId: number | string, text: string, keyboard?: import('./transport/types.js').Keyboard): Promise<{
        messageId?: number | string;
    } | undefined>;
    protected _editButtons(channelId: number | string, messageId: number | string, text: string, keyboard?: import('./transport/types.js').Keyboard): Promise<void>;
    _handlePermission(params: any): Promise<any>;
    /**
     * Sensitive interactions (permission decisions, reconnect) require an
     * operator: DMs are always allowed; guild channels require `user.id` in
     * `allowedUserIds`.
     */
    private _isOperatorInteraction;
    private _onInteraction;
    protected _deleteMessage(messageId: string | number): Promise<void>;
    protected _sendTypingTo(channelId: string | number): void;
    notifyAgentExit(code: number | null): Promise<void>;
    protected _sendPlatformFile(channelId: string | number, filePath: string, caption?: string): Promise<void>;
    protected _sendPlatformMessage(channelId: number | string, text: string, replyToId?: number | string): Promise<{
        messageId?: number | string;
    }>;
}
export {};
//# sourceMappingURL=discord.d.ts.map