import type { A2aConfig } from './config.js';
import type { NetworkStore } from './network.js';
export declare const DEFAULT_INSTANCES_FILE: string;
export declare const MDNS_SERVICE_TYPE = "_a2a._tcp";
/**
 * A peer found by a discovery strategy, before any trust decision.
 */
export interface DiscoveredPeer {
    id: string;
    cardUrl: string;
    source: 'shared-file' | 'mdns' | 'static';
}
/**
 * One entry in the shared instances registry file.
 */
export interface InstanceRecord {
    id: string;
    cardUrl: string;
    pid: number;
    startedAt: string;
    role?: 'peer' | 'registry';
}
/**
 * Injectable mDNS advertiser/browser. The real implementation is a lazy
 * dynamic import of `bonjour-service`; tests inject a fake.
 */
export interface MdnsAdvertiser {
    announce(service: {
        name: string;
        port: number;
        txt: Record<string, string>;
    }): void;
    browse(serviceType: string): AsyncIterable<{
        name: string;
        host: string;
        port: number;
        txt: Record<string, string>;
    }>;
    stop(): void;
}
/**
 * Options for constructing a {@link DiscoveryService}.
 */
export interface DiscoveryServiceOptions {
    /** The `a2a` section of the bridge config. */
    config: A2aConfig;
    /** Network state store — discovered peers are upserted into it. */
    network: NetworkStore;
    /** This instance's stable agent id. */
    selfId: string;
    /** This instance's agent-card base URL. */
    selfCardUrl: string;
    /** Override for the instances registry file (tests). */
    instancesFile?: string;
    /** Injected mDNS implementation (tests). When omitted, a lazy import of `bonjour-service` is attempted. */
    mdns?: MdnsAdvertiser;
}
/**
 * True when `pid` refers to a live process. `EPERM` means the process exists
 * but is owned by another user — still alive for our purposes.
 */
export declare function isPidAlive(pid: number): boolean;
/**
 * Pluggable peer discovery for the A2A agent network. Three strategies,
 * all resolving to peer card URLs:
 *
 * - **shared-file**: a local instances registry (`~/.acp-connector/instances.json`)
 *   for same-host discovery; stale entries (dead pids) are skipped.
 * - **mdns**: LAN announce/browse via an injectable {@link MdnsAdvertiser};
 *   the `bonjour-service` backend is optional and non-fatal when missing.
 * - **static**: `config.registry` and `config.trustedPeers` from config.
 */
export declare class DiscoveryService {
    private opts;
    private readonly instancesFile;
    private mdns;
    private readonly mdnsInjected;
    constructor(opts: DiscoveryServiceOptions);
    /**
     * Register this instance in the shared file and start mDNS announce.
     */
    start(): Promise<void>;
    /**
     * Deregister this instance and stop mDNS.
     */
    stop(): Promise<void>;
    /**
     * Run all strategies and return the union of discovered peers.
     * Never returns this instance. Results are upserted into the
     * {@link NetworkStore} as `pending` peers.
     */
    discover(): Promise<DiscoveredPeer[]>;
    /**
     * Returns the cardUrl of a discovered peer that advertises the registry
     * role, or `null`. Used for first-wins registry collision handling.
     */
    findExistingRegistry(): Promise<string | null>;
    private readInstances;
    private writeInstances;
    private registerSelf;
    private deregisterSelf;
    /**
     * When no advertiser was injected, try to load `bonjour-service`.
     * The dependency is optional — a failed import just disables mDNS.
     */
    private ensureMdns;
    private browseIterable;
}
//# sourceMappingURL=discovery.d.ts.map