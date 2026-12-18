import type { AuditLog, NetworkStore } from './network.js';
export type NotifyFn = (text: string) => Promise<void>;
export type ReplyFn = (chatId: number | string, text: string) => Promise<void>;
export interface JoinRequest {
    id: string;
    cardUrl: string;
    card?: Record<string, unknown>;
}
export interface A2aManagerOptions {
    network: NetworkStore;
    selfId: string;
    /** Notify the owner on all configured channels (first response wins). */
    notify: NotifyFn;
    /** This agent's public card URL, sent to peers during join. */
    selfCardUrl?: string;
    /** This agent's own Agent Card, sent to peers during join. */
    selfCard?: Record<string, unknown>;
    /** Optional audit trail for membership events. */
    audit?: AuditLog;
    /** Called whenever an operator approval changes membership status. */
    onMembershipChanged?: () => Promise<void>;
    /**
     * Signs the raw registry announce body when we hold a pairing secret
     * for the registry; omit the header otherwise (registry-peer semantics
     * stay unchanged). Wired from the bridge using the registry peer record.
     */
    signer?: (body: string) => string | undefined;
}
/**
 * Network membership management: pairing requests, owner approval,
 * and the /a2a command family. Answered by the bridge — commands never
 * reach the agent. This is deployment glue around the A2A protocol:
 * the spec standardizes cards and tasks, not how owners grant trust.
 */
export declare class A2aManager {
    reply: ReplyFn;
    private network;
    private selfId;
    private notify;
    private selfCardUrl?;
    private selfCard?;
    private audit?;
    onMembershipChanged?: () => Promise<void>;
    private signer?;
    constructor(opts: A2aManagerOptions);
    /**
     * Registers an inbound join request as a pending peer and notifies
     * the owner. Already-approved peers are silently acknowledged.
     */
    handleJoinRequest(req: JoinRequest): Promise<void>;
    /**
     * Outbound join: POSTs our card to the peer's /a2a/join endpoint.
     * Completes when the peer's owner approves and it confirms us back.
     */
    joinPeer(id: string): Promise<void>;
    /**
     * Inbound confirmation: the peer's owner approved us and it called back.
     * Informational only — remote confirm input never grants trust (audit
     * SEC-01 / plan 002): the operator's `/a2a approve` is the only path to
     * `approved`, and the goal status here is a peer that is already
     * approved by our operator recording our confirm-back.
     *
     * `peerSecret` is the pairing token the peer issued for us (used when we
     * sign requests to them). It crosses the network exactly once, inside
     * the approve→confirm POST. A first-message MITM on a plain-HTTP LAN
     * could capture it — accepted tradeoff for LAN deployments without TLS
     * (Plan 001 / audit SEC-02); transport hardening is out of scope here.
     */
    handleConfirm(peerId: string, peerSecret?: string): Promise<void>;
    /**
     * Notifies the owner about newly discovered peers (not yet joined).
     */
    notifyDiscovered(peers: Array<{
        id: string;
        cardUrl: string;
    }>): Promise<void>;
    /**
     * Startup reminder: pending join requests survive restarts and must
     * not be silently forgotten.
     */
    remindPending(): Promise<void>;
    /**
     * Fetches a peer's real Agent Card (well-known URI) into its record and
     * updates lastSeen. Failures are silent — a down peer is not an error.
     */
    refreshPeerCard(id: string): Promise<void>;
    /**
     * Announces this agent to a curated registry (discovery-only role).
     * When a signing callback is wired and it returns a signature, the
     * signature header accompanies the announce; without a secret the
     * announce is sent unsigned (registry-peer semantics unchanged).
     */
    announceToRegistry(registryUrl: string): Promise<void>;
    /** Handles the /a2a command family. Returns false for other commands. */
    handleCommand(text: string, chatId: number | string): Promise<boolean>;
    private _status;
    private _list;
    private _setStatus;
    private _join;
    private _card;
}
//# sourceMappingURL=a2a-manager.d.ts.map