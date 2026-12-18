import { GatewayIntentBits, type Message } from 'discord.js';
import type { ChatId, InboundCallback, InboundMessage, PlatformTransport, Result, SendOpts, SendResult, TransportError, TransportEventHandlers, TransportHealth } from './types.js';
/**
 * Minimal structural view of the discord.js Client — the transport only
 * needs this subset, so tests inject a fake.
 */
export interface DiscordLike {
    login(token: string): Promise<unknown>;
    destroy(): void;
    on(event: string, handler: (...args: unknown[]) => void): unknown;
    channels: {
        cache: {
            get(id: string): unknown;
        };
    };
    user?: {
        id?: string;
    } | null;
}
/** discord.js error taxonomy → TransportError. */
export declare function mapDiscordError(e: unknown): TransportError;
/** Normalize a discord.js Message → InboundMessage. */
export declare function normalizeDiscordMessage(msg: Message): InboundMessage;
export declare function normalizeDiscordInteraction(interaction: {
    id: string;
    customId?: string;
    channel?: {
        id?: string;
        type?: number;
    } | null;
    message?: {
        id?: string;
    } | null;
    user?: {
        id?: string;
    };
}): InboundCallback;
/**
 * Thin adapter over discord.js: the library already handles gateway
 * reconnection and REST rate-limit queues internally — the transport adds
 * error classification, bounded retry for send-path transients, and health.
 */
export declare class DiscordTransport implements PlatformTransport {
    private client;
    private token;
    readonly platform = "discord";
    readonly capabilities: {
        buttons: boolean;
    };
    private lastError;
    private started;
    constructor(client: DiscordLike, token: string);
    start(handlers: TransportEventHandlers): Promise<void>;
    stop(): void;
    private readonly dedup;
    private _track;
    health(): TransportHealth;
    private _channel;
    private _components;
    private _reply;
    send(chatId: ChatId, text: string, opts?: SendOpts): Promise<Result<SendResult>>;
    edit(chatId: ChatId, messageId: ChatId, text: string, opts?: SendOpts): Promise<Result<void>>;
    react(chatId: ChatId, messageId: ChatId, emoji: string, remove?: boolean): Promise<Result<void>>;
    typing(chatId: ChatId): Promise<Result<void>>;
    deleteMessage(chatId: ChatId, messageId: ChatId): Promise<Result<void>>;
    sendFile(chatId: ChatId, filePath: string, opts?: {
        caption?: string;
        isImage?: boolean;
    }): Promise<Result<void>>;
}
/**
 * Client options with bounded caches — discord.js caches every guild
 * message by default and a long-running bridge grows without bound.
 * Sweeping cached messages older than 30min does not affect streaming:
 * the bot edits its own messages through held object references, not
 * cache lookups.
 */
export declare const discordClientOptions: {
    intents: GatewayIntentBits[];
    sweepers: {
        messages: {
            interval: number;
            lifetime: number;
        };
    };
};
/** Production constructor: builds the discord.js Client. */
export declare function createDiscordTransport(token: string): DiscordTransport;
//# sourceMappingURL=discord.d.ts.map