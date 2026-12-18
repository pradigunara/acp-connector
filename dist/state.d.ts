import { type BridgeConfig } from './config.js';
/**
 * Unified runtime state for the bridge — `.acp-connector/state.json`.
 *
 * The two-file model: `acp-connector.jsonc` is user-owned config (truth),
 * `state.json` is everything the bridge learns/remembers at runtime:
 * active session id, chat aliases, scheduled jobs, A2A network peers.
 * Every feature that needs persistence goes through this store — no new
 * per-feature JSON files.
 *
 * Writes are atomic (tmp + rename), mode 0600. The whole file is small
 * (KBs) so write-through on every mutation is cheap and race-free inside
 * the single bridge process.
 */
export declare const STATE_VERSION = 1;
export interface BridgeState {
    version: number;
    /** Active ACP session id — auto-managed when restoreLastSession is on. */
    sessionId?: string;
    /** Chat alias directory entries (Agent-facing `Platform/Name` → chatId). */
    aliases?: unknown[];
    /** Scheduled/manual jobs (see jobs.ts). */
    jobs?: unknown[];
    /** A2A network state (see network.ts NetworkState). */
    network?: unknown;
    /** ISO timestamp of the last inbound user message (any allowed chat, any
     *  platform) — persisted so /health and /status survive restarts. */
    lastUserMessageAt?: string;
}
export declare class StateStore {
    private data;
    private filePath;
    private constructor();
    /**
     * Load (or create) the state file. A corrupt file is renamed to
     * `.corrupt` and a fresh state is started — runtime state must never
     * kill the bridge (same policy as NetworkStore).
     */
    static load(filePath: string): StateStore;
    get<K extends keyof BridgeState>(key: K): BridgeState[K];
    /** Set a section and persist immediately. */
    set<K extends keyof BridgeState>(key: K, value: BridgeState[K]): void;
    /** Mutate a section via callback, then persist. */
    update<K extends keyof BridgeState>(key: K, fn: (value: NonNullable<BridgeState[K]>) => void): void;
    save(): void;
}
/**
 * One-shot migration from the pre-state.json layout into the unified
 * store. Runs on every boot but is a no-op once done:
 *
 *   aliases.json      → state.aliases
 *   reminders.json    → state.jobs (kind "once")
 *   network.json      → state.network
 *   config.cron[]     → state.jobs (kind "cron")
 *   config.routines[] → state.jobs (kind "manual")
 *   config.sessionId  → state.sessionId
 *
 * Migrated legacy files are renamed `*.migrated`; migrated config fields
 * (cron/routines/sessionId) are stripped from acp-connector.jsonc.
 */
export declare function migrateLegacyState(store: StateStore, stateDir: string, config: BridgeConfig, configPath?: string): void;
//# sourceMappingURL=state.d.ts.map