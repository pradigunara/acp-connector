/**
 * Reference/headless transport: never touches the network, always
 * succeeds. Useful for tests that exercise transports generically and
 * as the minimal implementation example for future connectors.
 */
export class LoopbackTransport {
    platform = 'loopback';
    sent = [];
    handlers = null;
    msgId = 0;
    async start(handlers) {
        this.handlers = handlers;
    }
    stop() {
        this.handlers = null;
    }
    /** Test hook: feed an inbound message through the registered handler. */
    async inject(text, chatId = 1) {
        await this.handlers?.onMessage({
            chatId,
            chatType: 'private',
            messageId: ++this.msgId,
            text,
        });
    }
    async send(chatId, text, opts) {
        this.sent.push({ chatId, text, opts });
        return [null, { messageId: ++this.msgId }];
    }
    async edit() {
        return [null, undefined];
    }
    async react() {
        return [null, undefined];
    }
    async answerCallback() {
        return [null, undefined];
    }
    async typing() {
        return [null, undefined];
    }
    async sendFile() {
        return [null, undefined];
    }
    async registerCommands() {
        return [null, undefined];
    }
    health() {
        return { ok: true };
    }
}
//# sourceMappingURL=loopback.js.map