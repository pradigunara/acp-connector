import { aliasDisplayName, platformLabel } from './identity.js';
const norm = (s) => s.trim().toLowerCase();
export class AliasDirectory {
    /** chatId → entry (one entry per chat; re-register updates it). */
    byChat = new Map();
    /** normalized alias → chatIds (multiple chats can share a display name). */
    byAlias = new Map();
    store;
    constructor(store) {
        this.store = store ?? null;
        const raw = this.store?.get('aliases');
        if (Array.isArray(raw)) {
            for (const e of raw) {
                if (e && typeof e.alias === 'string' && typeof e.chatId === 'string') {
                    this._upsert(e);
                }
            }
        }
    }
    /**
     * Register (or refresh) the alias for a chat. `sender` comes from the
     * inbound message; for DMs the sender name doubles as chat name.
     */
    register(platform, chatId, sender) {
        const name = aliasDisplayName(sender);
        if (!name)
            return;
        const entry = {
            alias: `${platformLabel(platform)}/${name}`,
            platform,
            chatId: String(chatId),
            kind: sender.isGroup ? 'group' : 'dm',
            name,
            lastSeen: Date.now(),
        };
        this._upsert(entry);
        this._persist();
    }
    _upsert(entry) {
        const chatKey = `${entry.platform}:${entry.chatId}`;
        const prev = this.byChat.get(chatKey);
        if (prev) {
            const set = this.byAlias.get(norm(prev.alias));
            set?.delete(prev.chatId);
            if (set && set.size === 0)
                this.byAlias.delete(norm(prev.alias));
        }
        this.byChat.set(chatKey, entry);
        const key = norm(entry.alias);
        let set = this.byAlias.get(key);
        if (!set) {
            set = new Set();
            this.byAlias.set(key, set);
        }
        set.add(entry.chatId);
    }
    /**
     * Resolve an agent-supplied alias (`Telegram/Familia`) to its chat.
     * Matching is case-insensitive; the platform prefix is required so
     * same-named chats on different platforms never collide.
     */
    resolve(alias) {
        const trimmed = alias.trim();
        // Accept the bracketed prompt form verbatim: "[Telegram/Familia]".
        const bare = trimmed.replace(/^\[|\]$/g, '').trim();
        const chatIds = this.byAlias.get(norm(bare));
        if (!chatIds || chatIds.size === 0) {
            return { ok: false, error: `unknown alias "${bare}" — check list_aliases` };
        }
        if (chatIds.size > 1) {
            return {
                ok: false,
                error: `alias "${bare}" is ambiguous (${chatIds.size} chats share this name) — use list_aliases`,
            };
        }
        const chatId = [...chatIds][0];
        const entry = [...this.byChat.values()].find((e) => e.chatId === chatId && norm(e.alias) === norm(bare));
        if (!entry)
            return { ok: false, error: `alias "${bare}" not found` };
        return { ok: true, entry };
    }
    /** Safe listing for the agent — aliases only, never raw platform ids. */
    list() {
        return [...this.byChat.values()]
            .sort((a, b) => a.alias.localeCompare(b.alias))
            .map(({ chatId: _chatId, ...rest }) => rest);
    }
    _persist() {
        this.store?.set('aliases', [...this.byChat.values()]);
    }
}
//# sourceMappingURL=aliases.js.map