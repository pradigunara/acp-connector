import { StateStore } from './state.js';
export declare const NETWORK_SCHEMA_VERSION = 1;
export declare const DEFAULT_MAX_DELEGATION_DEPTH = 3;
export type PeerStatus = 'pending' | 'approved' | 'rejected' | 'ignored' | 'revoked';
export type PeerSource = 'declared' | 'discovered';
export type NetworkRole = 'peer' | 'registry';
export interface Peer {
    id: string;
    cardUrl: string;
    status: PeerStatus;
    source: PeerSource;
    card?: Record<string, unknown>;
    joinedAt?: string;
    lastSeen?: string;
    /** Secret this bridge expects FROM this peer when it signs requests to us. */
    auth?: {
        secret: string;
        issuedAt: string;
    };
}
export interface NetworkState {
    schemaVersion: number;
    role: NetworkRole;
    peers: Peer[];
    seenTaskIds: string[];
}
/**
 * Runtime network state for the A2A layer: known peers, their trust
 * status, and already-processed task ids. Persisted inside
 * `.acp-connector/state.json` via StateStore — never edited by hand,
 * never committed.
 */
export declare class NetworkStore {
    private state;
    private store;
    constructor(store?: StateStore | string | null);
    save(): void;
    get role(): NetworkRole;
    set role(role: NetworkRole);
    getPeer(id: string): Peer | undefined;
    listPeers(status?: PeerStatus): Peer[];
    upsertPeer(peer: Peer): void;
    setStatus(id: string, next: PeerStatus): void;
    isApproved(id: string): boolean;
    /**
     * Issues (or returns the already-issued) pairing secret for a peer.
     * Idempotent by design: secrets are never rotated silently — rotation
     * requires explicit operator action (future secret-rotation flow).
     */
    issuePeerAuth(id: string): string;
    /**
     * Timing-safe verification of a peer's HMAC-SHA256 signature over the
     * raw request body. Returns false when the peer has no secret yet
     * (legacy pairing) or inputs are missing / length-mismatched.
     */
    verifyPeerSignature(id: string, body: string, signatureHex: string): boolean;
    hasSeenTask(taskId: string): boolean;
    markTaskSeen(taskId: string): void;
    /**
     * Guards against delegation loops (A -> B -> A) and runaway chains.
     * The chain lists agent ids that already touched this task.
     */
    checkDelegationChain(chain: string[], selfId: string, maxDepth?: number): void;
}
export interface AuditEntry {
    event: string;
    peer?: string;
    taskId?: string;
    detail?: string;
    [key: string]: unknown;
}
/**
 * Append-only audit trail for network events: joins, approvals,
 * delegations, revocations. Separate from network.json — that file is
 * current state, this log is history.
 */
export declare class AuditLog {
    private filePath;
    constructor(filePath: string);
    write(entry: AuditEntry): void;
}
//# sourceMappingURL=network.d.ts.map