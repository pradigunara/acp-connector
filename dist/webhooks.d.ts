/**
 * One configured webhook target. `events` is an allowlist:
 *   "*"          → every event
 *   "prefix.*"   → every event in that namespace (e.g. "prompt.*")
 *   "literal"    → exactly that event
 * `secret` enables an HMAC-SHA256 signature of the raw body in
 * `x-acp-signature` (format "sha256=<hex>", same scheme as GitHub).
 */
export interface WebhookEndpointConfig {
    url: string;
    events: string[];
    secret?: string;
    headers?: Record<string, string>;
}
export interface WebhookPayload {
    /** Delivery id — unique per (endpoint, event) attempt. */
    id: string;
    /** Event name, namespaced: "prompt.completed", "agent.exited", … */
    event: string;
    /** ISO-8601 emission time. */
    at: string;
    bridge: {
        name: 'acp-connector';
        version: string;
    };
    sessionId?: string | null;
    platform?: string;
    chatId?: string | number;
    /** Prompt source when the event comes from the prompt pipeline. */
    source?: string;
    /** Event-specific fields. */
    data: Record<string, unknown>;
}
export type WebhookContext = Partial<Pick<WebhookPayload, 'sessionId' | 'platform' | 'chatId' | 'source'>>;
/**
 * Fire-and-forget event fan-out to user-configured HTTP endpoints.
 * `emit()` never throws and never blocks the prompt queue — delivery
 * failures are logged and dropped (no retry: these are notifications,
 * not a delivery guarantee).
 */
export declare class WebhookEmitter {
    private endpoints;
    private timeoutMs;
    private inFlight;
    constructor(endpoints: WebhookEndpointConfig[] | undefined, timeoutMs?: number);
    get enabled(): boolean;
    /** Allowlist matching: "*" → all, "prefix.*" → namespace, literal → exact. */
    static matches(patterns: string[], event: string): boolean;
    /**
     * Emit one event to every subscribed endpoint. `context` carries
     * routing metadata (sessionId/platform/chatId/source); `data` is the
     * event-specific payload.
     */
    emit(event: string, data?: Record<string, unknown>, context?: WebhookContext): void;
    /**
     * Wait for in-flight deliveries (bounded by each delivery's timeout).
     * Used on shutdown so final events like `bridge.stopping` reach the wire.
     */
    drain(): Promise<void>;
    private _deliver;
}
//# sourceMappingURL=webhooks.d.ts.map