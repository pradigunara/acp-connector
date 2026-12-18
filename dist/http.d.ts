import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ContentBlock } from '@agentclientprotocol/sdk';
/**
 * True when `host` is a loopback address (IPv4 127.0.0.0/8, IPv6 `::1`,
 * or the name `localhost`). IPv6 literals may carry brackets.
 */
export declare function isLoopbackHost(host: string): boolean;
/**
 * Health object returned by the `getHealth` callback.
 */
export interface HealthStatus {
    status: string;
    [key: string]: unknown;
}
/**
 * Callback invoked when the agent finishes processing a prompt.
 * @param response - The agent's final response text (empty if error).
 * @param error - Error message if the prompt failed, undefined otherwise.
 */
export type OnCompleteFn = (response: string, error?: string) => void;
/**
 * Enqueue callback signature: `(text, chatId?, blocks?, onComplete?) => void`.
 */
export type EnqueueFn = (text: string, chatId?: number, blocks?: ContentBlock[], onComplete?: OnCompleteFn, onChunk?: (chunk: string) => void) => void;
/**
 * Health callback signature: `() => HealthStatus`.
 */
export type GetHealthFn = () => HealthStatus;
/**
 * Options for constructing an {@link HttpServer}.
 */
export interface HttpServerOptions {
    /** Whether the server is enabled. */
    enabled?: boolean;
    /** Bind address (default 127.0.0.1). */
    host?: string;
    /** Port to listen on. */
    port?: number;
    /** Bearer token for auth. */
    authToken?: string | null;
    /** Forward headers to agent (Authorization always stripped). */
    forwardHeaders?: boolean;
    /** Max body size in bytes. */
    maxBodySize?: number;
    /** Max requests per minute. */
    rateLimit?: number;
    /**
     * Hostnames accepted as `callbackUrl` targets beyond public ones —
     * loopback/private hosts are rejected by default (SSRF guard).
     */
    callbackAllow?: string[];
    /** Injectable DNS resolver for callbackUrl hostnames (tests/offline). */
    callbackLookup?: (hostname: string) => Promise<string[]>;
    /** `(text, chatId?) => void` — enqueue a prompt. */
    enqueue: EnqueueFn;
    /** `() => HealthStatus` — provide health info. */
    getHealth?: GetHealthFn | null;
}
/**
 * Optional HTTP server for external prompt injection and health checks.
 *
 * Security:
 * - Defaults to 127.0.0.1 (localhost only)
 * - Optional bearer token auth
 * - Authorization header is never forwarded to the agent
 * - Body size limit (default 1MB)
 * - Rate limit (default 60 req/min)
 */
export declare class HttpServer {
    enabled: boolean;
    host: string;
    port: number;
    authToken: string | null;
    forwardHeaders: boolean;
    maxBodySize: number;
    rateLimit: number;
    callbackAllow: string[];
    callbackLookup: (hostname: string) => Promise<string[]>;
    enqueue: EnqueueFn;
    getHealth: GetHealthFn;
    private _server;
    private _requestTimes;
    /**
     * @param opts Constructor options. See {@link HttpServerOptions}.
     */
    constructor({ enabled, host, port, authToken, forwardHeaders, maxBodySize, rateLimit, callbackAllow, callbackLookup, enqueue, getHealth, }: HttpServerOptions);
    start(): Promise<void>;
    _handlePrompt(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void>;
    _checkAuth(req: IncomingMessage): boolean;
    _parseCallbackUrl(callbackUrl: string): URL | null;
    _isCallbackAllowlisted(host: string): boolean;
    /**
     * Synchronous SSRF guard for `callbackUrl`: validates scheme/syntax,
     * hostname shape, literal IP ranges and the allowlist. Hostnames that
     * need DNS resolution are checked in `_isCallbackAllowedAsync`.
     */
    _isCallbackAllowed(callbackUrl: string): boolean;
    /**
     * Full SSRF guard: runs the synchronous checks, then resolves hostnames
     * and rejects when any resolved address is loopback/private/reserved or
     * DNS fails. `callbackAllow` entries bypass DNS checks by design.
     */
    _isCallbackAllowedAsync(callbackUrl: string): Promise<boolean>;
    _isRateLimited(): boolean;
    _readBody(req: IncomingMessage): Promise<string>;
    stop(): void;
}
//# sourceMappingURL=http.d.ts.map