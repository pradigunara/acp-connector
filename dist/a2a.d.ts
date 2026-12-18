import type { AddressInfo } from 'node:net';
import type { A2aConfig } from './config.js';
import type { EnqueueFn } from './http.js';
import type { AuditLog, NetworkStore } from './network.js';
/** Peer identity header. Phase-1 trust model: the id must be an approved peer. */
export declare const PEER_ID_HEADER = "x-a2a-peer-id";
/**
 * HMAC-SHA256 signature over the raw request body, keyed with the
 * pairing secret the receiver issued at approve time. Pairs with
 * `PEER_ID_HEADER`: the id says who is calling, the signature proves it.
 */
export declare const PEER_SIGNATURE_HEADER = "x-a2a-peer-signature";
export interface A2aServerOptions {
    config: A2aConfig;
    network: NetworkStore;
    selfId: string;
    enqueue: EnqueueFn;
    /** Called when a peer POSTs /a2a/join — deployment glue, not part of A2A. */
    onJoin?: (req: {
        id: string;
        cardUrl: string;
        card?: Record<string, unknown>;
    }) => Promise<void>;
    /** Called when an approved peer confirms us back (double opt-in completes). */
    onConfirm?: (peerId: string, peerSecret?: string) => Promise<void>;
    /** Optional audit trail for inbound/outbound tasks. */
    audit?: AuditLog;
}
/**
 * A2A endpoint: serves the Agent Card and the JSON-RPC binding
 * (`message/send`). Inbound A2A messages become queued prompts; the
 * agent's reply is returned as an agent Message. Only approved peers
 * may send tasks — anything else is rejected before parsing intent.
 */
export declare class A2aServer {
    private opts;
    enqueue: EnqueueFn;
    private _server;
    private _card;
    /** Peers that sent an unsigned request while `secure` is off (warn once per process). */
    private _legacyPeerWarned;
    /** taskId → delegation chain seen inbound, so agent-initiated outbound
     * delegations keep the chain instead of resetting it to [selfId]. */
    private _taskChains;
    constructor(opts: A2aServerOptions);
    start(): Promise<void>;
    stop(): Promise<void>;
    /** Public URL of this agent's card (set after start() resolves the port). */
    cardUrl(): string;
    address(): AddressInfo | string | null;
    /**
     * Registry-mode endpoints (ADR-004): a discovery-only directory that
     * stores approved peers' Agent Cards and answers capability queries.
     * It never sees task content. Deliberately unstandardized glue — the
     * A2A spec does not define registry APIs. Active only when
     * `network.role === 'registry'`; otherwise 404.
     */
    private _handleRegistry;
    private _handleRpc;
    /**
     * Outbound delegation on behalf of the local agent: sends a
     * `message/send` to an approved peer and resolves with its reply.
     */
    private _handleDelegate;
    /**
     * message/stream: SSE stream of A2A events —
     * Task(working) → TaskStatusUpdateEvent per chunk → completed(final).
     * Event ids are monotonically increasing within the request so clients
     * can resume via Last-Event-ID if needed.
     */
    private _handleStream;
    private _enqueueAndWait;
}
/** HMAC-SHA256 (hex) of a raw body, keyed with a pairing secret. */
export declare function signBody(secret: string, body: string): string;
//# sourceMappingURL=a2a.d.ts.map