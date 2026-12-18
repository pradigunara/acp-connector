import { type CallbackQuery, type Context, type Message } from 'node-telegram-bot-api';
import type { ChatId, InboundCallback, InboundMessage, PlatformTransport, Result, SendOpts, SendResult, TransportError, TransportEventHandlers, TransportHealth } from './types.js';
/**
 * Minimal structural view of the v2 `Bot` — the transport only needs this
 * subset, so tests inject a fake instead of the real client.
 */
export interface TelegramLike {
    api: {
        sendMessage(p: Record<string, unknown>): Promise<Message>;
        editMessageText(p: Record<string, unknown>): Promise<unknown>;
        editEphemeralMessageText(p: Record<string, unknown>): Promise<unknown>;
        setMessageReaction(p: Record<string, unknown>): Promise<unknown>;
        answerCallbackQuery(p: Record<string, unknown>): Promise<unknown>;
        sendChatAction(p: Record<string, unknown>): Promise<unknown>;
        setMyCommands(p: Record<string, unknown>): Promise<unknown>;
        getFile(p: {
            file_id: string;
        }): Promise<{
            file_path?: string;
        }>;
        sendPhoto(p: Record<string, unknown>): Promise<Message>;
        sendDocument(p: Record<string, unknown>): Promise<Message>;
        /** Present on the real client; wrapped by the transport to observe poll success. */
        getUpdates?(p: Record<string, unknown>, signal?: AbortSignal): Promise<unknown>;
        deleteMessage(p: Record<string, unknown>): Promise<unknown>;
        deleteWebhook(p: Record<string, unknown>): Promise<unknown>;
        sendMessageDraft(p: Record<string, unknown>): Promise<unknown>;
        sendRichMessageDraft(p: Record<string, unknown>): Promise<unknown>;
        sendRichMessage(p: Record<string, unknown>): Promise<Message>;
        setMySettings(p: Record<string, unknown>): Promise<unknown>;
    };
    on(kind: string | string[], handler: (ctx: Context) => unknown): unknown;
    catch(handler: (err: unknown, ctx: Context) => unknown): unknown;
    startPolling(source?: unknown, options?: unknown): Promise<void>;
    stop(): void;
}
/** v2 error taxonomy → TransportError. */
export declare function mapTelegramError(e: unknown): TransportError;
/** Normalize a Bot API Message → InboundMessage. */
export declare function normalizeMessage(msg: Message): InboundMessage;
export declare function normalizeCallback(q: CallbackQuery): InboundCallback;
export interface TelegramTransportOpts {
    /** Clock override for tests. */
    now?: () => number;
    /** Sleep override for tests (production uses a cancellable timer). */
    sleep?: (ms: number) => Promise<void>;
    /** Jitter source override for tests. */
    random?: () => number;
}
export declare class TelegramTransport implements PlatformTransport {
    private bot;
    private token;
    readonly platform = "telegram";
    readonly capabilities: {
        buttons: boolean;
    };
    private lastError;
    private started;
    private pollStartedAt;
    private lastSuccessfulPollAt;
    private consecutiveFailures;
    private pollError;
    private fatalLane;
    private stopping;
    /**
     * Messages sent as ephemeral, keyed `${chatId}:${messageId}` → receiver.
     * Ephemeral messages are a separate editing surface per the Bot API spec —
     * they can only be edited via editEphemeralMessage* with the receiver's
     * user id, never with editMessageText. Entries are transient by nature
     * (ephemerals expire), so a small FIFO cap is enough.
     */
    private ephemeralReceivers;
    private sleepTimer;
    private sleepResolve;
    private readonly now;
    private readonly injectedSleep?;
    private readonly random;
    constructor(bot: TelegramLike, token: string, opts?: TelegramTransportOpts);
    start(handlers: TransportEventHandlers): Promise<void>;
    /**
     * Restart the getUpdates pump forever with classified backoff. A dead
     * pump used to be terminal: the process stayed alive and /health green
     * while the bot was permanently deaf (a 30s restart race once cost 7h
     * of downtime). 409s are almost always transient races — the token
     * frees itself within a minute — so the pump never gives up; it only
     * backs off.
     */
    private _supervisePolling;
    private _notePollSuccess;
    private _sleep;
    stop(): void;
    private readonly dedup;
    private _track;
    /** Telegram setMySettings — currently the private-chat topic sidebar. */
    updateSettings(settings: {
        hasTopicSidebar?: boolean;
    }): Promise<Result<void>>;
    health(): TransportHealth;
    private _reply;
    private _markup;
    private _parse;
    send(chatId: ChatId, text: string, opts?: SendOpts): Promise<Result<SendResult>>;
    edit(chatId: ChatId, messageId: ChatId, text: string, opts?: SendOpts): Promise<Result<void>>;
    react(chatId: ChatId, messageId: ChatId, emoji: string, remove?: boolean): Promise<Result<void>>;
    answerCallback(callbackId: string, text?: string, alert?: boolean): Promise<Result<void>>;
    typing(chatId: ChatId): Promise<Result<void>>;
    /** Native streaming draft — private chats only; group/channel attempts
     * come back as api errors and callers fall back to send/edit streaming. */
    sendDraft(chatId: ChatId, draftId: number, text: string, opts?: {
        canStop?: boolean;
    }): Promise<Result<void>>;
    /** Rich-block streaming draft — structured thinking/details sections with
     * a markdown body, animated in place like the plain draft. */
    sendRichDraft(chatId: ChatId, draftId: number, richMessage: {
        blocks?: unknown[];
        markdown?: string;
    }, opts?: {
        canStop?: boolean;
    }): Promise<Result<void>>;
    deleteMessage(chatId: ChatId, messageId: ChatId): Promise<Result<void>>;
    fileUrl(fileId: string): Promise<Result<string>>;
    sendFile(chatId: ChatId, filePath: string, opts?: {
        caption?: string;
        isImage?: boolean;
    }): Promise<Result<void>>;
    registerCommands(commands: Array<{
        command: string;
        description: string;
        is_ephemeral?: boolean;
    }>): Promise<Result<void>>;
}
/** Production constructor: wraps the real v2 Bot. */
export declare function createTelegramTransport(token: string): TelegramTransport;
//# sourceMappingURL=telegram.d.ts.map