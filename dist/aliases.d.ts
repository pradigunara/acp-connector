import type { SenderInfo } from './identity.js';
import type { StateStore } from './state.js';
/**
 * Maps agent-facing chat aliases (`Telegram/Familia`,
 * `Discord/Germán Aliprandi`) to real platform chat ids.
 *
 * Fed by every inbound user message — self-healing on renames. Persisted
 * in `.acp-connector/state.json` via StateStore so aliases survive
 * restarts; the in-memory map is the runtime source of truth.
 *
 * Raw platform ids are never exposed through the API — only aliases,
 * platform, kind and display name.
 */
export interface AliasEntry {
    /** Agent-facing alias, e.g. `Telegram/Familia`. */
    alias: string;
    platform: string;
    chatId: string;
    kind: 'dm' | 'group';
    /** Display name the alias was derived from. */
    name: string;
    lastSeen: number;
}
export type ResolveResult = {
    ok: true;
    entry: AliasEntry;
} | {
    ok: false;
    error: string;
};
export declare class AliasDirectory {
    /** chatId → entry (one entry per chat; re-register updates it). */
    private byChat;
    /** normalized alias → chatIds (multiple chats can share a display name). */
    private byAlias;
    private store;
    constructor(store?: StateStore | null);
    /**
     * Register (or refresh) the alias for a chat. `sender` comes from the
     * inbound message; for DMs the sender name doubles as chat name.
     */
    register(platform: string, chatId: string | number, sender: SenderInfo): void;
    private _upsert;
    /**
     * Resolve an agent-supplied alias (`Telegram/Familia`) to its chat.
     * Matching is case-insensitive; the platform prefix is required so
     * same-named chats on different platforms never collide.
     */
    resolve(alias: string): ResolveResult;
    /** Safe listing for the agent — aliases only, never raw platform ids. */
    list(): Array<Omit<AliasEntry, 'chatId'>>;
    private _persist;
}
//# sourceMappingURL=aliases.d.ts.map