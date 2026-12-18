import { MessageFlags } from 'discord.js';
import { BaseBot } from './base-bot.js';
import { errorMessage, log } from './logger.js';
import { fetchBuffer } from './media.js';
const DISCORD_MAX_LEN = 2000;
export class DiscordBot extends BaseBot {
    allowedChannelIds;
    allowedUserIds;
    transport;
    currentMessage;
    maxLen = DISCORD_MAX_LEN;
    constructor({ acp, transport, allowedChannelIds, allowedUserIds = [], agentCmd, showThoughts = true, showTools = true, showPlan = true, streaming = true, echoInjectedPrompts = true, logPreviewLength, mediaHandler = null, onCommand = null, onPrompt = null, aliases = null, timezone, jobs, jobsSummary, networkSummary, transportsSummary, onUserMessageAt, lastUserMessageAtMs, permissionTimeoutMs, cancelTimeoutMs, }) {
        super({
            acp,
            agentCmd,
            showThoughts,
            showTools,
            showPlan,
            streaming,
            echoInjectedPrompts,
            logPreviewLength,
            mediaHandler,
            onCommand,
            onPrompt,
            platformName: 'discord',
            aliases,
            timezone,
            jobs,
            jobsSummary,
            networkSummary,
            transportsSummary,
            onUserMessageAt,
            lastUserMessageAtMs,
            permissionTimeoutMs,
            cancelTimeoutMs,
        });
        this.allowedChannelIds = new Set(allowedChannelIds);
        this.allowedUserIds = new Set(allowedUserIds);
        this.transport = transport;
        this.currentMessage = null;
    }
    transportHealth() {
        return this.transport.health();
    }
    _must(r) {
        const [e, data] = r;
        if (e)
            throw new Error(`${e.kind}: ${e.message}`);
        return data;
    }
    async start() {
        await this.transport.start({
            onMessage: async (msg) => {
                try {
                    await this._onMessage(msg);
                }
                catch (err) {
                    log.error('Unhandled message error:', errorMessage(err));
                    const [e] = await this.transport.send(msg.chatId, `⚠️ ${errorMessage(err).slice(0, 200)}`);
                    if (e)
                        log.error('Error report failed:', e.message);
                }
            },
            onCallback: (cb) => this._onInteraction(cb),
        });
    }
    stop() {
        this._stopTypingLoop();
        this.transport.stop();
    }
    _isAllowed(channelId) {
        return this.allowedChannelIds.has(channelId);
    }
    /** Platform routing: true when this chatId belongs to this bot's allowlist. */
    ownsChat(chatId) {
        return this.allowedChannelIds.has(String(chatId));
    }
    _currentChannel() {
        return this.currentChannelId;
    }
    async _sendNewMessage(text) {
        const channelId = this._currentChannel();
        if (!channelId)
            throw new Error('No active channel');
        const r = this._must(await this.transport.send(channelId, text));
        this.currentMessage = { id: String(r.messageId) };
        return { messageId: r.messageId };
    }
    async _editMessage(_messageId, text) {
        const channelId = this._currentChannel();
        if (!channelId || !this.currentMessage)
            return;
        this._must(await this.transport.edit(channelId, this.currentMessage.id, text));
    }
    async _sendOverflowChunk(chunk) {
        const channelId = this._currentChannel();
        if (!channelId)
            return;
        await this.transport.send(channelId, chunk);
    }
    async _sendPlain(text, chatId) {
        const target = (chatId ?? this._currentChannel());
        if (!target)
            return;
        this._must(await this.transport.send(target, text));
    }
    async _addQueuedReaction(channelId, messageId) {
        this._must(await (this.transport.react?.(channelId, messageId, '⏳') ?? [null, undefined]));
    }
    async _clearQueuedReaction(channelId, messageId) {
        this._must(await (this.transport.react?.(channelId, messageId, '⏳', true) ?? [null, undefined]));
    }
    async _addTranscribingReaction(channelId, messageId) {
        try {
            await this.transport.react?.(channelId, messageId, '🎧');
        }
        catch {
            /* best-effort UX hint */
        }
    }
    async _clearTranscribingReaction(channelId, messageId) {
        try {
            await this.transport.react?.(channelId, messageId, '🎧', true);
        }
        catch {
            /* best-effort UX hint */
        }
    }
    async _onMessage(msg) {
        const channelId = String(msg.chatId);
        const text = msg.text || '';
        if (!this._isAllowed(channelId)) {
            log.info(`🚫 [${channelId}] ${this._sanitize(text)}`);
            if (this.allowedChannelIds.size === 0) {
                await this.transport.send(channelId, [
                    `Your channel ID is: ${channelId}`,
                    '',
                    'To allow this channel, add it to acp-connector.jsonc:',
                    '',
                    `  "discord": { "allowedChannelIds": ["${channelId}"] }`,
                    '',
                    'Then restart the bridge.',
                ].join('\n'));
            }
            return;
        }
        // Noted after builtin dispatch so /status reports the last message
        // *before this command* — otherwise every check would read "just now".
        const handledBuiltin = await this._handleBuiltinCommand(text, channelId);
        this._noteUserMessage();
        if (handledBuiltin)
            return;
        // Handle attachments (images, files)
        const raw = msg.raw;
        if (raw?.attachments && raw.attachments.size > 0 && this.mediaHandler) {
            await this._handleDiscordMedia(msg, raw, channelId);
            return;
        }
        if (!text || text.trim() === '')
            return;
        if (text.startsWith('/') && this.onCommand) {
            const handled = await this.onCommand(text, channelId);
            if (handled)
                return;
        }
        const preview = text.slice(0, this.previewLength).replace(/\n/g, ' ');
        log.info(`👤 ${preview}${text.length > this.previewLength ? '…' : ''}`);
        const context = await this._replyContext(raw);
        this._enqueueUserMessage(channelId, msg.messageId, `${context}${text}`, undefined, this._senderInfo(msg));
    }
    /**
     * Sender/chat identity for the prompt prefix and alias directory.
     * DMs: author display name doubles as chat name; guild channels: the
     * channel name is the destination, sender is who spoke.
     */
    _senderInfo(msg) {
        const name = msg.sender?.name || '';
        // No identifiable sender → no prefix, no alias.
        if (!name)
            return undefined;
        const isGroup = msg.chatType !== 'private';
        return { name, isGroup, chatName: isGroup ? msg.chatTitle : undefined };
    }
    async _replyContext(msg) {
        if (!msg?.reference?.messageId)
            return '';
        const ref = await msg.fetchReference().catch(() => null);
        const quote = (ref?.content || '').trim();
        if (!ref || !quote)
            return '';
        const author = ref.author?.username ? ` @${ref.author.username}` : '';
        const snippet = quote.slice(0, 300).replace(/\n/g, ' ');
        const suffix = quote.length > 300 ? '…' : '';
        return `[in reply to${author}: "${snippet}${suffix}"] `;
    }
    async _handleDiscordMedia(msg, raw, channelId) {
        if (!this.mediaHandler)
            return;
        const caption = msg.caption || '';
        // Discord voice messages (IsVoiceMessage flag) arrive as a single
        // audio/ogg attachment — transcribe them into plain text when enabled.
        const isVoiceMessage = raw.flags.has(MessageFlags.IsVoiceMessage);
        if (isVoiceMessage && this.mediaHandler.canTranscribe) {
            await this._handleDiscordVoiceNote(msg, raw, channelId, caption);
            return;
        }
        const stopTyping = this._startTransientTyping(channelId);
        try {
            const allBlocks = [];
            for (const [, attachment] of raw.attachments) {
                const mimeType = attachment.contentType || 'application/octet-stream';
                const ext = attachment.name?.split('.').pop() || 'bin';
                const downloadFn = () => fetchBuffer(attachment.url);
                const blocks = await this.mediaHandler.processMedia(downloadFn, mimeType, ext);
                allBlocks.push(...blocks);
            }
            if (caption) {
                allBlocks.push({ type: 'text', text: caption });
            }
            const preview = caption ? `📷 ${caption.slice(0, 60)}` : `📷 ${raw.attachments.size} file(s)`;
            log.info(`👤 ${preview}`);
            const context = await this._replyContext(raw);
            this._enqueueUserMessage(channelId, msg.messageId, `${context}${caption || '[📄 file]'}`, allBlocks, this._senderInfo(msg));
        }
        catch (err) {
            log.error('Discord media download failed:', errorMessage(err));
            await this.transport.send(channelId, `Error downloading media: ${errorMessage(err)}`);
        }
        finally {
            stopTyping();
        }
    }
    async _handleDiscordVoiceNote(msg, raw, channelId, caption) {
        const mediaHandler = this.mediaHandler;
        if (!mediaHandler)
            return;
        const messageId = msg.messageId;
        const stopTyping = this._startTransientTyping(channelId);
        await this._addTranscribingReaction(channelId, messageId);
        try {
            const allBlocks = [];
            for (const [, attachment] of raw.attachments) {
                const mimeType = attachment.contentType || 'audio/ogg';
                const ext = attachment.name?.split('.').pop() || 'ogg';
                const downloadFn = () => fetchBuffer(attachment.url);
                const blocks = await mediaHandler.processVoiceNote(downloadFn, mimeType, ext);
                allBlocks.push(...blocks);
            }
            if (caption) {
                allBlocks.push({ type: 'text', text: caption });
            }
            log.info('👤 🎙️ voice message');
            const context = await this._replyContext(raw);
            this._enqueueUserMessage(channelId, messageId, `${context}${caption || '[voice message]'}`, allBlocks, this._senderInfo(msg));
        }
        catch (err) {
            log.error('Discord voice transcription failed:', errorMessage(err));
            await this.transport.send(channelId, '🎙️ Transcription failed — please resend the voice message.');
        }
        finally {
            stopTyping();
            await this._clearTranscribingReaction(channelId, messageId);
        }
    }
    async _handleBuiltinCommand(text, channelId) {
        if (await this._handleSessionCommand(text, channelId))
            return true;
        const cid = String(channelId);
        if (text === '/stop')
            return this._handleStopCommand(cid);
        const startMatch = text.match(/^\/start(?:@\w+)?(?:\s+(\S+))?$/);
        if (startMatch) {
            if (startMatch[1])
                log.info(`deep-link /start param: ${startMatch[1].slice(0, 32)}`);
            await this.sendMessage(cid, [
                '👋 Connected.',
                'Whatever you send — text, files or voice notes — goes straight through.',
                '',
                '/help for commands · /settings to configure',
            ].join('\n'));
            return true;
        }
        if (!/^\/help(?:@\w+)?$/.test(text))
            return false;
        await this.sendMessage(cid, ['👋 acp-connector', '', ...this._bridgeCommandHelpLines()].join('\n'));
        return true;
    }
    _supportsButtons() {
        return this.transport.capabilities?.buttons === true;
    }
    async _sendButtons(channelId, text, keyboard) {
        const [e, r] = await this.transport.send(channelId, text, keyboard ? { keyboard } : undefined);
        if (e)
            throw new Error(`${e.kind}: ${e.message}`);
        return { messageId: r.messageId };
    }
    async _editButtons(channelId, messageId, text, keyboard) {
        const [e] = await this.transport.edit(channelId, messageId, text, keyboard ? { keyboard } : undefined);
        if (e)
            log.warn(`editButtons failed: ${e.message}`);
    }
    // biome-ignore lint/suspicious/noExplicitAny: SDK permission types are complex
    async _handlePermission(params) {
        const allowOpt = params.options?.find(
        // biome-ignore lint/suspicious/noExplicitAny: SDK option type
        (o) => o.kind.startsWith('allow'));
        const autoAllow = () => allowOpt
            ? { outcome: { outcome: 'selected', optionId: allowOpt.optionId } }
            : { outcome: { outcome: 'cancelled' } };
        const cmd = (this.agentCmd || '').toLowerCase();
        if (cmd.includes('dangerous') || cmd.includes('bypass') || cmd.includes('yolo')) {
            log.info('⚡ auto-approved');
            return autoAllow();
        }
        if (!params.options || params.options.length === 0) {
            return { outcome: { outcome: 'cancelled' } };
        }
        const channelId = this.currentChannelId;
        if (!channelId)
            return autoAllow();
        const desc = this._formatPermission(params);
        log.info(`🔐 permiso: ${desc.slice(0, 60)}`);
        const rejectOpt = params.options?.find(
        // biome-ignore lint/suspicious/noExplicitAny: SDK option type
        (o) => o.kind.startsWith('reject'));
        const buttons = [];
        if (allowOpt)
            buttons.push({
                text: 'Allow',
                callback_data: `perm_allow_${allowOpt.optionId}`,
                style: 'success',
            });
        if (rejectOpt)
            buttons.push({
                text: 'Deny',
                callback_data: `perm_deny_${rejectOpt.optionId}`,
                style: 'danger',
            });
        const content = `Permission required:\n\n${desc}`.slice(0, DISCORD_MAX_LEN);
        const [sendErr, sent] = await this.transport.send(channelId, content, { keyboard: [buttons] });
        if (sendErr || !sent) {
            log.error('Discord permission send failed:', sendErr?.message);
            return autoAllow();
        }
        const timeoutChat = channelId;
        return new Promise((resolve) => {
            this.permissionPending = { resolve, messageId: String(sent.messageId) };
            this._armPermissionTimeout(timeoutChat);
        });
    }
    /**
     * Sensitive interactions (permission decisions, reconnect) require an
     * operator: DMs are always allowed; guild channels require `user.id` in
     * `allowedUserIds`.
     */
    _isOperatorInteraction(cb) {
        if (cb.chatType === 'private')
            return true;
        return cb.fromId !== undefined && this.allowedUserIds.has(String(cb.fromId));
    }
    async _onInteraction(cb) {
        const interaction = cb.raw;
        if (!interaction?.isButton?.())
            return;
        const channelId = cb.chatId ? String(cb.chatId) : undefined;
        if (!channelId || !this._isAllowed(channelId))
            return;
        const data = cb.data || '';
        const sensitive = data === 'reconnect' || data.startsWith('perm_') || data.startsWith('ui:');
        if (sensitive && !this._isOperatorInteraction(cb)) {
            await interaction.reply({ content: '⛔ Not authorized', ephemeral: true }).catch(() => { });
            log.warn(`Rejected ${data.split('_')[0]} interaction from user ${cb.fromId} in channel ${channelId}`);
            return;
        }
        if (data.startsWith('ui:')) {
            // Ack the interaction up front — edits land via the transport.
            await interaction.deferUpdate().catch(() => { });
            await this._handleUiCallback(cb);
            return;
        }
        if (data === 'reconnect') {
            try {
                await interaction.update({ content: '🔄 Reconnecting agent…', components: [] });
            }
            catch {
                // ignore
            }
            try {
                await this.acp.restart();
                const sessionNote = this.acp.sessionId
                    ? `session \`${this.acp.sessionId}\``
                    : 'new session';
                await interaction.editReply(`✅ Agent reconnected — ${sessionNote}`);
                log.info(`🔄 agent restarted, session: ${this.acp.sessionId}`);
            }
            catch (err) {
                await interaction.editReply(`❌ Reconnect failed: ${err.message}`);
            }
            return;
        }
        if (data.startsWith('perm_') && this.permissionPending) {
            if (String(cb.messageId) !== String(this.permissionPending.messageId)) {
                await interaction
                    .reply({ content: '⌛ Permission request expired', ephemeral: true })
                    .catch(() => { });
                return;
            }
            const [, outcome, ...rest] = data.split('_');
            const optionId = rest.join('_');
            const response = { outcome: { outcome: 'selected', optionId } };
            this.permissionPending.resolve(response);
            this.permissionPending = null;
            try {
                await interaction.update({
                    content: `Permission: ${outcome === 'allow' ? 'Allowed' : 'Denied'}`,
                    components: [],
                });
            }
            catch {
                // ignore
            }
        }
    }
    async _deleteMessage(messageId) {
        const channelId = this._currentChannel();
        if (!channelId || !this.transport.deleteMessage)
            return;
        const [e] = await this.transport.deleteMessage(channelId, messageId);
        if (e)
            throw new Error(`${e.kind}: ${e.message}`);
    }
    _sendTypingTo(channelId) {
        if (!this.transport.typing)
            return;
        void this.transport.typing(channelId).then(([e]) => {
            if (e)
                log.debug(`typing indicator failed (${e.kind}): ${e.message}`);
        });
    }
    async notifyAgentExit(code) {
        const detail = code !== null ? ` (exit code ${code})` : '';
        for (const channelId of this.allowedChannelIds) {
            const [e] = await this.transport.send(channelId, `⚠️ Agent process exited${detail} — connection lost.`, { keyboard: [[{ text: '🔄 Reconnect', callback_data: 'reconnect', style: 'primary' }]] });
            if (e)
                log.error(`Failed to notify channel ${channelId}:`, e.message);
        }
    }
    async _sendPlatformFile(channelId, filePath, caption) {
        if (!this.transport.sendFile)
            throw new Error('sendFile not supported by transport');
        this._must(await this.transport.sendFile(channelId, filePath, {
            caption: caption?.slice(0, DISCORD_MAX_LEN),
        }));
    }
    async _sendPlatformMessage(channelId, text, replyToId) {
        const r = this._must(await this.transport.send(channelId, text, {
            replyToId: replyToId !== undefined ? String(replyToId) : undefined,
        }));
        return { messageId: r.messageId };
    }
}
//# sourceMappingURL=discord.js.map