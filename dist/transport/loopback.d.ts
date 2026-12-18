import type { ChatId, PlatformTransport, Result, SendOpts, SendResult, TransportEventHandlers, TransportHealth } from './types.js';
/**
 * Reference/headless transport: never touches the network, always
 * succeeds. Useful for tests that exercise transports generically and
 * as the minimal implementation example for future connectors.
 */
export declare class LoopbackTransport implements PlatformTransport {
    readonly platform = "loopback";
    readonly sent: Array<{
        chatId: ChatId;
        text: string;
        opts?: SendOpts;
    }>;
    private handlers;
    private msgId;
    start(handlers: TransportEventHandlers): Promise<void>;
    stop(): void;
    /** Test hook: feed an inbound message through the registered handler. */
    inject(text: string, chatId?: ChatId): Promise<void>;
    send(chatId: ChatId, text: string, opts?: SendOpts): Promise<Result<SendResult>>;
    edit(): Promise<Result<void>>;
    react(): Promise<Result<void>>;
    answerCallback(): Promise<Result<void>>;
    typing(): Promise<Result<void>>;
    sendFile(): Promise<Result<void>>;
    registerCommands(): Promise<Result<void>>;
    health(): TransportHealth;
}
//# sourceMappingURL=loopback.d.ts.map