import { Bot, NetworkError, TelegramApiError, TimeoutError, } from 'node-telegram-bot-api';
import { fromPath } from 'node-telegram-bot-api/node';
import { log } from '../logger.js';
import { ErrorDedup } from './dedup.js';
import { classifyPollError, pollRetryDelayMs } from './poll-retry.js';
import { tryC, withRetry } from './retry.js';
const API_BASE = 'https://api.telegram.org';
/** v2 error taxonomy → TransportError. */
export function mapTelegramError(e) {
    if (e instanceof TimeoutError || e instanceof NetworkError) {
        return { kind: 'network', message: e.message };
    }
    if (e instanceof TelegramApiError) {
        if (e.errorCode === 429) {
            return {
                kind: 'rate_limited',
                message: e.message,
                retryAfterMs: (e.retryAfter ?? 1) * 1000,
                code: 429,
            };
        }
        if (e.errorCode >= 500) {
            return { kind: 'network', message: e.message, code: e.errorCode };
        }
        if (e.errorCode === 401) {
            return { kind: 'fatal', message: `unauthorized: ${e.message}`, code: e.errorCode };
        }
        return { kind: 'api', message: e.message, code: e.errorCode };
    }
    // fetch/undici AggregateError and friends — treat as transient.
    const msg = e instanceof Error ? e.message : String(e);
    if (/AggregateError|ECONNRESET|ENOTFOUND|ETIMEDOUT|fetch failed/i.test(msg)) {
        return { kind: 'network', message: msg };
    }
    return { kind: 'api', message: msg };
}
/** Normalize a Bot API Message → InboundMessage. */
export function normalizeMessage(msg) {
    const base = {
        chatId: msg.chat.id,
        chatType: msg.chat.type,
        chatTitle: msg.chat.title,
        messageId: msg.message_id,
        text: msg.text || '',
        caption: msg.caption,
        raw: msg,
    };
    const from = msg.from;
    if (from) {
        const name = [from.first_name, from.last_name].filter(Boolean).join(' ').trim();
        base.sender = { id: from.id, name: name || undefined, username: from.username };
    }
    const reply = msg.reply_to_message;
    if (reply) {
        const quote = (reply.text || reply.caption || '').trim();
        if (quote) {
            base.replyTo = {
                author: reply.from?.username ? `@${reply.from.username}` : undefined,
                text: quote,
            };
        }
    }
    const media = msg.photo?.length
        ? { kind: 'photo', file: msg.photo[msg.photo.length - 1], mime: 'image/jpeg' }
        : msg.document
            ? { kind: 'document', file: msg.document, mime: msg.document.mime_type }
            : msg.sticker
                ? { kind: 'sticker', file: msg.sticker, mime: 'image/webp' }
                : msg.voice
                    ? { kind: 'voice', file: msg.voice, mime: msg.voice.mime_type }
                    : msg.audio
                        ? { kind: 'audio', file: msg.audio, mime: msg.audio.mime_type }
                        : msg.video
                            ? { kind: 'video', file: msg.video, mime: msg.video.mime_type }
                            : null;
    if (media) {
        base.media = {
            kind: media.kind,
            fileId: media.file.file_id,
            fileName: media.file.file_name,
            mimeType: media.mime || 'application/octet-stream',
        };
    }
    return base;
}
export function normalizeCallback(q) {
    return {
        id: q.id,
        chatId: q.message?.chat?.id,
        chatType: q.message?.chat?.type,
        messageId: q.message?.message_id,
        data: q.data || '',
        fromId: q.from?.id,
        raw: q,
    };
}
/** How long without a successful poll before /health reports `error`. */
const POLL_ERROR_AFTER_MS = 5 * 60_000;
export class TelegramTransport {
    bot;
    token;
    platform = 'telegram';
    capabilities = { buttons: true };
    lastError;
    started = false;
    // Polling supervision state.
    pollStartedAt = null;
    lastSuccessfulPollAt = null;
    consecutiveFailures = 0;
    pollError = null;
    fatalLane = false;
    stopping = false;
    /**
     * Messages sent as ephemeral, keyed `${chatId}:${messageId}` → receiver.
     * Ephemeral messages are a separate editing surface per the Bot API spec —
     * they can only be edited via editEphemeralMessage* with the receiver's
     * user id, never with editMessageText. Entries are transient by nature
     * (ephemerals expire), so a small FIFO cap is enough.
     */
    ephemeralReceivers = new Map();
    sleepTimer = null;
    sleepResolve = null;
    now;
    injectedSleep;
    random;
    constructor(bot, token, opts = {}) {
        this.bot = bot;
        this.token = token;
        this.now = opts.now ?? (() => Date.now());
        this.injectedSleep = opts.sleep;
        this.random = opts.random ?? Math.random;
        // Wrap getUpdates to observe individual poll successes — a healthy
        // pump is otherwise invisible (a quiet bot yields no updates for
        // hours, but every long-poll round-trip still completes).
        const api = this.bot.api;
        if (typeof api.getUpdates === 'function') {
            const orig = api.getUpdates.bind(api);
            api.getUpdates = async (p, signal) => {
                const result = await orig(p, signal);
                this._notePollSuccess();
                return result;
            };
        }
    }
    async start(handlers) {
        if (this.started)
            return;
        this.started = true;
        this.bot.on('message', async (ctx) => {
            if (ctx.message)
                await handlers.onMessage(normalizeMessage(ctx.message));
        });
        if (handlers.onGenerationStopped) {
            const gs = handlers.onGenerationStopped;
            this.bot.on('stopped_message_generation', (ctx) => {
                const chat = ctx.update
                    .stopped_message_generation?.chat;
                if (chat?.id != null)
                    gs({ chatId: chat.id });
            });
        }
        if (handlers.onCallback) {
            const cb = handlers.onCallback;
            this.bot.on('callback_query', async (ctx) => {
                if (ctx.callbackQuery)
                    await cb(normalizeCallback(ctx.callbackQuery));
            });
        }
        // Error boundary: handler rejections land here instead of crashing;
        // never rethrow (that would stop the pump).
        this.bot.catch((err) => {
            this._track(mapTelegramError(err));
        });
        this.pollStartedAt = this.now();
        this.stopping = false;
        void this._supervisePolling();
    }
    /**
     * Restart the getUpdates pump forever with classified backoff. A dead
     * pump used to be terminal: the process stayed alive and /health green
     * while the bot was permanently deaf (a 30s restart race once cost 7h
     * of downtime). 409s are almost always transient races — the token
     * frees itself within a minute — so the pump never gives up; it only
     * backs off.
     */
    async _supervisePolling() {
        for (;;) {
            if (this.stopping)
                return;
            try {
                // retry:false — the library's internal 1s silent retry would hide
                // failures from the logs and health probe, and its 409 budget
                // (~10×5s) would layer a second policy under ours. The supervisor
                // is the single owner of retry behavior: every failure surfaces.
                // Drop any updates queued while we were down — replaying stale
                // commands after a restart is never what the user wants. There is
                // no drop flag on getUpdates itself; deleteWebhook clears the
                // backlog even when no webhook was ever set (documented trick).
                if (typeof this.bot.api.deleteWebhook === 'function') {
                    await this.bot.api.deleteWebhook({ drop_pending_updates: true }).catch(() => false);
                }
                await this.bot.startPolling(undefined, { retry: false });
                return; // the pump ends cleanly only when stop() aborts it
            }
            catch (err) {
                if (this.stopping)
                    return;
                const lane = classifyPollError(err);
                this.consecutiveFailures++;
                if (lane === 'fatal')
                    this.fatalLane = true;
                this.pollError = String(err?.message ?? err)
                    .replace(/\s+/g, ' ')
                    .slice(0, 80);
                this.lastError = {
                    kind: lane === 'fatal' ? 'fatal' : 'network',
                    message: this.pollError,
                    at: this.now(),
                };
                const delayMs = pollRetryDelayMs(lane, this.consecutiveFailures, this.random);
                log.warn(`telegram poll failed (${this.pollError}), retry ${this.consecutiveFailures} in ${Math.round(delayMs / 1000)}s`);
                await this._sleep(delayMs);
            }
        }
    }
    _notePollSuccess() {
        this.lastSuccessfulPollAt = this.now();
        this.consecutiveFailures = 0;
        this.fatalLane = false;
        this.pollError = null;
    }
    _sleep(ms) {
        if (this.injectedSleep)
            return this.injectedSleep(ms);
        return new Promise((resolve) => {
            this.sleepResolve = resolve;
            this.sleepTimer = setTimeout(() => {
                this.sleepTimer = null;
                this.sleepResolve = null;
                resolve();
            }, ms);
        });
    }
    stop() {
        this.stopping = true;
        this.bot.stop();
        if (this.sleepTimer !== null) {
            clearTimeout(this.sleepTimer);
            this.sleepTimer = null;
        }
        const resolve = this.sleepResolve;
        this.sleepResolve = null;
        resolve?.();
    }
    dedup = new ErrorDedup();
    _track(e) {
        this.lastError = { kind: e.kind, message: e.message, at: Date.now() };
        const line = this.dedup.track(e.kind, e.message);
        if (line !== null)
            log.warn(`telegram ${e.kind}: ${line}`);
    }
    /** Telegram setMySettings — currently the private-chat topic sidebar. */
    async updateSettings(settings) {
        const [e] = await withRetry(() => tryC(() => this.bot.api.setMySettings({
            ...(settings.hasTopicSidebar !== undefined
                ? { has_topic_sidebar: settings.hasTopicSidebar }
                : {}),
        }), mapTelegramError));
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    health() {
        const now = this.now();
        let polling;
        if (this.pollStartedAt !== null) {
            let state;
            if (this.fatalLane) {
                // 401/404 — the token itself is broken; only an operator recreating
                // it helps, so there is no grace window.
                state = 'error';
            }
            else {
                const anchor = this.lastSuccessfulPollAt ?? this.pollStartedAt;
                if (now - anchor > POLL_ERROR_AFTER_MS) {
                    state = 'error';
                }
                else if (this.consecutiveFailures > 0) {
                    state = 'degraded';
                }
                else {
                    state = 'ok';
                }
            }
            polling = {
                state,
                lastSuccessfulPollAt: this.lastSuccessfulPollAt === null
                    ? null
                    : new Date(this.lastSuccessfulPollAt).toISOString(),
                consecutiveFailures: this.consecutiveFailures,
                lastError: this.pollError,
            };
        }
        return {
            ok: this.lastError === undefined || now - this.lastError.at > 60_000,
            lastError: this.lastError,
            ...(polling ? { polling } : {}),
        };
    }
    _reply(opts) {
        return opts?.replyToId !== undefined
            ? {
                reply_parameters: {
                    message_id: Number(opts.replyToId),
                    allow_sending_without_reply: true,
                },
            }
            : {};
    }
    _markup(opts) {
        // Strip `style` — Discord-only hint the Bot API doesn't know.
        return opts?.keyboard
            ? {
                reply_markup: {
                    inline_keyboard: opts.keyboard.map((row) => row.map(({ text, callback_data }) => ({ text, callback_data }))),
                },
            }
            : {};
    }
    _parse(opts) {
        return opts?.parseMode ? { parse_mode: opts.parseMode } : {};
    }
    async send(chatId, text, opts) {
        const ephemeral = opts?.ephemeral
            ? {
                ephemeral_message_parameters: {
                    ...(opts.ephemeral.receiverUserId
                        ? { receiver_user_id: Number(opts.ephemeral.receiverUserId) }
                        : {}),
                    ...(opts.ephemeral.callbackQueryId
                        ? { callback_query_id: opts.ephemeral.callbackQueryId }
                        : {}),
                },
            }
            : {};
        const r = await withRetry(() => tryC(() => opts?.rich
            ? this.bot.api.sendRichMessage({
                chat_id: chatId,
                rich_message: { markdown: text },
                ...this._reply(opts),
                ...this._markup(opts),
                ...ephemeral,
            })
            : this.bot.api.sendMessage({
                chat_id: chatId,
                text,
                ...this._parse(opts),
                ...this._reply(opts),
                ...this._markup(opts),
                ...ephemeral,
            }), mapTelegramError));
        const [e, msg] = r;
        if (e) {
            this._track(e);
            return [e, null];
        }
        if (opts?.ephemeral?.receiverUserId && msg.message_id != null) {
            const key = `${chatId}:${msg.message_id}`;
            // FIFO eviction — ephemeral messages are short-lived by design.
            if (this.ephemeralReceivers.size >= 200) {
                const oldest = this.ephemeralReceivers.keys().next().value;
                if (oldest !== undefined)
                    this.ephemeralReceivers.delete(oldest);
            }
            this.ephemeralReceivers.set(key, Number(opts.ephemeral.receiverUserId));
        }
        return [null, { messageId: msg.message_id }];
    }
    async edit(chatId, messageId, text, opts) {
        const ephemeralReceiver = this.ephemeralReceivers.get(`${chatId}:${messageId}`);
        const [e] = await withRetry(() => tryC(() => ephemeralReceiver !== undefined
            ? this.bot.api.editEphemeralMessageText({
                chat_id: chatId,
                receiver_user_id: ephemeralReceiver,
                ephemeral_message_id: Number(messageId),
                ...(opts?.rich ? { rich_message: { markdown: text } } : { text }),
                ...this._markup(opts),
            })
            : opts?.rich
                ? this.bot.api.editMessageText({
                    chat_id: chatId,
                    message_id: Number(messageId),
                    rich_message: { markdown: text },
                    ...this._markup(opts),
                })
                : this.bot.api.editMessageText({
                    chat_id: chatId,
                    message_id: Number(messageId),
                    text,
                    ...this._parse(opts),
                    ...this._markup(opts),
                }), mapTelegramError));
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    async react(chatId, messageId, emoji, remove) {
        const [e] = await withRetry(() => tryC(() => this.bot.api.setMessageReaction({
            chat_id: chatId,
            message_id: Number(messageId),
            reaction: remove ? [] : [{ type: 'emoji', emoji }],
        }), mapTelegramError));
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    async answerCallback(callbackId, text, alert) {
        const [e] = await tryC(() => this.bot.api.answerCallbackQuery({
            callback_query_id: callbackId,
            text,
            show_alert: alert,
        }), mapTelegramError);
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    async typing(chatId) {
        // Same retry policy as send/edit: a single 429 or network blip used to
        // kill one refresh silently (debug-level), and typing is the only
        // feedback during long silent tool stretches.
        const [e] = await withRetry(() => tryC(() => this.bot.api.sendChatAction({ chat_id: chatId, action: 'typing' }), mapTelegramError));
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    /** Native streaming draft — private chats only; group/channel attempts
     * come back as api errors and callers fall back to send/edit streaming. */
    async sendDraft(chatId, draftId, text, opts) {
        // dropOnRateLimited: draft frames supersede each other — official guidance
        // is to drop frames on 429 instead of queueing them into a deeper flood.
        const [e] = await withRetry(() => tryC(() => this.bot.api.sendMessageDraft({
            chat_id: Number(chatId),
            draft_id: draftId,
            text,
            ...(opts?.canStop ? { can_stop: true } : {}),
        }), mapTelegramError), { dropOnRateLimited: true });
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    /** Rich-block streaming draft — structured thinking/details sections with
     * a markdown body, animated in place like the plain draft. */
    async sendRichDraft(chatId, draftId, richMessage, opts) {
        // dropOnRateLimited: see sendDraft.
        const [e] = await withRetry(() => tryC(() => this.bot.api.sendRichMessageDraft({
            chat_id: Number(chatId),
            draft_id: draftId,
            rich_message: richMessage,
            ...(opts?.canStop ? { can_stop: true } : {}),
        }), mapTelegramError), { dropOnRateLimited: true });
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    async deleteMessage(chatId, messageId) {
        const [e] = await tryC(() => this.bot.api.deleteMessage({
            chat_id: chatId,
            message_id: Number(messageId),
        }), mapTelegramError);
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    async fileUrl(fileId) {
        const [e, file] = await withRetry(() => tryC(() => this.bot.api.getFile({ file_id: fileId }), mapTelegramError));
        if (e || !file?.file_path) {
            const te = e ?? { kind: 'api', message: 'getFile returned no file_path' };
            this._track(te);
            return [te, null];
        }
        return [null, `${API_BASE}/file/bot${this.token}/${file.file_path}`];
    }
    async sendFile(chatId, filePath, opts) {
        const [e] = await withRetry(() => tryC(async () => {
            const file = await fromPath(filePath);
            const params = {
                chat_id: chatId,
                ...(opts?.caption ? { caption: opts.caption } : {}),
            };
            if (opts?.isImage) {
                await this.bot.api.sendPhoto({ ...params, photo: file });
            }
            else {
                await this.bot.api.sendDocument({ ...params, document: file });
            }
        }, mapTelegramError));
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
    async registerCommands(commands) {
        const [e] = await tryC(() => this.bot.api.setMyCommands({ commands }), mapTelegramError);
        if (e) {
            this._track(e);
            return [e, null];
        }
        return [null, undefined];
    }
}
/** Production constructor: wraps the real v2 Bot. */
export function createTelegramTransport(token) {
    return new TelegramTransport(new Bot(token), token);
}
//# sourceMappingURL=telegram.js.map