import type { AvailableCommand, ContentBlock } from '@agentclientprotocol/sdk';
import { type AcpClient } from './acp-client.js';
import type { AliasDirectory } from './aliases.js';
import type { PlatformBot, PromptSource } from './bot.js';
import { type SenderInfo } from './identity.js';
import { type JobManager } from './jobs.js';
import type { MediaHandler } from './media.js';
import type { InboundCallback, Keyboard, TransportHealth } from './transport/types.js';
import type { WebhookEmitter } from './webhooks.js';
/**
 * Namespace for agent commands in platform menus (`acp_compact`), so they
 * never collide with bridge commands. Telegram command names only allow
 * lowercase letters, digits and underscores, which rules out a colon.
 */
export declare const AGENT_COMMAND_PREFIX = "acp_";
/**
 * Resolve user text to an agent command. The command must be advertised by
 * the agent, either bare (`/compact`) or under the bridge namespace
 * (`/acp_compact`); the latter is rewritten to what the agent expects.
 */
export declare function resolveAgentCommand(text: string, commands: AvailableCommand[] | null | undefined): string | null;
export interface BaseBotOpts {
    acp: AcpClient;
    agentCmd: string;
    showThoughts: boolean;
    showTools: boolean;
    showPlan: boolean;
    /** Telegram native streaming drafts in private chats (default true). */
    nativeDrafts?: boolean;
    /** Show Telegram's native Stop button on streaming drafts (default true). */
    nativeStopButton?: boolean;
    streaming: boolean;
    echoInjectedPrompts: boolean;
    mediaHandler: MediaHandler | null;
    onCommand: ((text: string, chatId: number | string) => Promise<boolean>) | null;
    onPrompt: ((text: string, chatId: number | string) => void) | null;
    /**
     * Allow `/commands` (e.g. /a2a, /sessions, /jobs) to be run by prompts with
     * source 'http' (POST /prompt). Default false: prompt text sent over
     * HTTP is agent input, never bridge administration.
     */
    httpCommandsAllowed?: boolean;
    /** Max chars for 👤/🤖 log previews (default 150). */
    logPreviewLength?: number;
    /** Platform label used in identity prefixes and chat aliases ('telegram', 'discord'). */
    platformName?: string;
    /** Chat alias directory — fed on every inbound user message. */
    aliases?: AliasDirectory | null;
    /** `config.timezone` — used by /time and job schedule rendering. */
    timezone?: string;
    /** Optional one-line job summary for /status (JobManager.summary). */
    jobsSummary?: () => string | null;
    /** JobManager — powers the interactive /jobs drill-down callbacks. */
    jobs?: JobManager;
    /** Optional one-line A2A summary for /status (peer counts). */
    networkSummary?: () => string | null;
    /** Optional bridge-aggregated transport summary for /status — without it
     *  the bot falls back to its own transport health. */
    transportsSummary?: () => string | null;
    /** Fired on every inbound user message (allowed chats) — the bridge uses
     *  it to persist lastUserMessageAt across restarts. */
    onUserMessageAt?: (ms: number) => void;
    /** Seed for the in-memory lastUserMessageAt — the persisted bridge-wide
     *  value at boot, so /status and /health survive restarts. */
    lastUserMessageAtMs?: number | null;
    /** Auto-cancel unanswered permission requests after this many ms (0 = never). */
    permissionTimeoutMs?: number;
    /**
     * Ms to wait for the agent to honor session/cancel before restarting
     * the process (default 30_000). The turn not settling means the agent
     * is stuck — the bridge owns the child process and can escalate.
     */
    cancelTimeoutMs?: number;
}
export interface QueueItem {
    /** Target chat; absent for headless/injected prompts with no chat reply surface. */
    channelId?: string | number;
    text: string;
    blocks?: ContentBlock[];
    onComplete?: (response: string, error?: string) => void;
    /** Optional streaming hook — called per text chunk (used by A2A SSE). */
    onChunk?: (chunk: string) => void;
    /** Original user message id — used to react/clear a queued indicator. */
    messageId?: string | number;
    /** True if a queued reaction was added to messageId while waiting. */
    queuedReaction?: boolean;
    /** Sender/chat identity — prefixes the prompt so the agent knows who is talking. */
    sender?: SenderInfo;
    /** Injected-prompt origin (job/http/a2a); undefined for user messages. */
    source?: PromptSource;
}
export interface PermissionResponse {
    outcome: {
        outcome: 'selected' | 'cancelled';
        optionId?: string;
    };
}
export interface PermissionPending {
    resolve: (response: PermissionResponse) => void;
    /** Id of the message carrying the permission buttons — stale buttons from
     * older prompts must not resolve the current pending request. */
    messageId?: number | string;
    /** Auto-cancel timer — armed when the buttons are shown. */
    timer?: NodeJS.Timeout;
}
export declare abstract class BaseBot implements PlatformBot {
    protected acp: AcpClient;
    protected agentCmd: string;
    protected showThoughts: boolean;
    protected showTools: boolean;
    protected showPlan: boolean;
    protected nativeDrafts: boolean;
    protected nativeStopButton: boolean;
    protected streaming: boolean;
    protected echoInjectedPrompts: boolean;
    protected mediaHandler: MediaHandler | null;
    /** When true, prompts from POST /prompt (source 'http') may run bridge commands. */
    httpCommandsAllowed: boolean;
    onCommand: ((text: string, chatId: number | string) => Promise<boolean>) | null;
    protected onPrompt: ((text: string, chatId: number | string) => void) | null;
    protected queue: QueueItem[];
    protected busy: boolean;
    /** True while the queue loop owns (or is waiting to acquire) the turn. */
    private _queueActive;
    protected currentMessageId: number | string | null;
    protected streamBuffer: string;
    protected streamTimer: NodeJS.Timeout | null;
    protected streamDirty: boolean;
    protected currentChannelId: string | number | null;
    protected permissionPending: PermissionPending | null;
    protected toolCalls: Map<string, {
        title?: string;
        status?: string;
        kind?: string;
    }>;
    protected planText: string;
    protected typingTimer: NodeJS.Timeout | null;
    /** Model reasoning accumulated separately — ephemeral draft material,
     * never part of the persisted final message. */
    protected thoughtBuffer: string;
    /** Native-draft turn state: active while a Telegram draft carries the
     * streaming feedback instead of a real (editable) message. */
    protected draftActive: boolean;
    protected draftSeq: number;
    protected draftHeartbeatTimer: NodeJS.Timeout | null;
    /** Chat currently inside a builtin-command dispatch — platforms use it to
     * render operator output ephemeral in groups. Null outside commands. */
    protected _commandChatId: string | number | null;
    protected startedAt: number;
    protected previewLength: number;
    protected platformName: string;
    protected aliases: AliasDirectory | null;
    protected timezone?: string;
    /** Last chat that sent a user message — fallback target for agent file sends. */
    protected lastUserChannelId: string | number | null;
    /** Last /sessions listing — lets /session <n> resolve numbers to ids. */
    private lastSessionList;
    protected jobsSummary?: () => string | null;
    /** JobManager for interactive /jobs callbacks. */
    protected jobs?: JobManager;
    protected networkSummary?: () => string | null;
    protected transportsSummary?: () => string | null;
    /** Outbound event webhooks — null when none are configured. */
    protected webhooks: WebhookEmitter | null;
    /** Auto-cancel window for unanswered permission requests (0 = never). */
    protected permissionTimeoutMs: number;
    /** Ms before an ignored cancellation escalates to an agent restart. */
    protected cancelTimeoutMs: number;
    /** Active cancellation: set by /stop, cleared when the turn settles. */
    protected cancelState: {
        requestedAt: number;
        timer: NodeJS.Timeout;
    } | null;
    protected busySince: number | null;
    protected lastTurnEndAt: number | null;
    /** Last inbound user message (allowed chats), ms epoch — seeded from the
     *  persisted bridge-wide value at boot, advanced on every user message. */
    protected lastUserMessageAtMs: number | null;
    /** Most recent prompt-processing failure — surfaced by /status. */
    private lastError;
    /** Persistence hook fired on every inbound user message. */
    protected onUserMessageAt?: (ms: number) => void;
    /** Transport health for /status — subclasses with a transport override it. */
    transportHealth?(): TransportHealth;
    protected abstract readonly maxLen: number;
    protected constructor({ acp, agentCmd, showThoughts, showTools, showPlan, nativeDrafts, nativeStopButton, streaming, echoInjectedPrompts, mediaHandler, onCommand, onPrompt, httpCommandsAllowed, logPreviewLength, platformName, aliases, timezone, jobs, jobsSummary, networkSummary, transportsSummary, onUserMessageAt, lastUserMessageAtMs, permissionTimeoutMs, cancelTimeoutMs, }: BaseBotOpts);
    abstract start(): Promise<void>;
    abstract stop(): void;
    abstract notifyAgentExit(code: number | null): Promise<void>;
    /**
     * Send a message to a chat, splitting text longer than the platform limit
     * (`maxLen`) into continuation chunks. Chunks prefer paragraph (`\n\n`),
     * then line (`\n`), then word (space) boundaries over hard cuts, and
     * continuations are threaded as replies to the first chunk when the
     * platform supports it.
     */
    sendMessage(chatId: number | string, text: string, keyboard?: import('./transport/types.js').Keyboard): Promise<void>;
    /**
     * Split text into chunks of at most `maxLen` chars, preferring
     * paragraph/line/word boundaries over mid-word hard cuts.
     */
    protected _chunkText(text: string): string[];
    /**
     * Platform primitive: send ONE message (already within `maxLen`).
     * `replyToId` is set for continuation chunks — platforms that support
     * replies should thread them to the first chunk's message id.
     * Returns the sent message id when available.
     */
    protected abstract _sendPlatformMessage(chatId: number | string, text: string, replyToId?: number | string): Promise<{
        messageId?: number | string;
    } | undefined>;
    /**
     * True when the platform renders inline keyboards — drives the ≤ 6
     * interactive representation rule across /settings and /jobs. Platforms
     * override; the base default is the text fallback.
     */
    protected _supportsButtons(): boolean;
    /** Public probe for bridge wiring (JobManager buttons flag). */
    get uiButtons(): boolean;
    /**
     * Send one message with an inline keyboard. Base fallback drops the
     * keyboard and sends plain text — platforms with buttons override.
     */
    protected _sendButtons(channelId: number | string, text: string, _keyboard?: Keyboard): Promise<{
        messageId?: number | string;
    } | undefined>;
    /**
     * Edit a message in place, optionally replacing its keyboard — the
     * drill-down navigation primitive. Base fallback sends a new message.
     */
    protected _editButtons(channelId: number | string, _messageId: number | string, text: string, _keyboard?: Keyboard): Promise<void>;
    /** Toast/ack for a callback tap — platforms override, base is a noop. */
    protected _answerCallback(_callbackId: string, _text?: string): Promise<void>;
    protected abstract _sendNewMessage(text: string): Promise<{
        messageId: number | string;
    }>;
    protected abstract _editMessage(messageId: number | string, text: string): Promise<void>;
    protected abstract _sendOverflowChunk(chunk: string): Promise<void>;
    protected abstract _sendPlain(text: string, chatId?: string | number): Promise<void>;
    /**
     * Platform primitive: send a local file to a chat (document or media
     * with preview depending on platform/type). Used by the acp-tools
     * `send_file` tool — path validation happens in the bridge API.
     */
    protected abstract _sendPlatformFile(chatId: string | number, filePath: string, caption?: string): Promise<void>;
    /**
     * Send a local file to a chat — entry point for the acp-tools
     * `send_file` tool. Implemented per platform via _sendPlatformFile.
     */
    sendFile(chatId: number | string, filePath: string, caption?: string): Promise<void>;
    /** Platform label ('telegram', 'discord') — used for alias routing. */
    get platform(): string;
    /**
     * Chat the agent is currently talking to: the busy prompt's channel,
     * falling back to the last chat that sent a user message. Null when no
     * user chat is known (e.g. only cron/http traffic so far).
     */
    defaultChatTarget(): {
        platform: string;
        chatId: string | number;
    } | null;
    protected abstract _addQueuedReaction(channelId: string | number, messageId: string | number): Promise<void>;
    protected abstract _clearQueuedReaction(channelId: string | number, messageId: string | number): Promise<void>;
    protected abstract _currentChannel(): string | number | null;
    /**
     * Delivery routing + allowlist defense: true when this chatId belongs to
     * this bot. Platforms with an allowlist override it; the default is open
     * (test harnesses, single-platform headless use).
     */
    ownsChat(_chatId: string | number): boolean;
    /** Masked chat id for logs — last 4 chars only, never the full id. */
    protected _maskId(chatId: string | number): string;
    /**
     * Health snapshot for /health aggregation — busy state, queue depth and
     * cancel-pending as observed from inside the queue machine.
     */
    /** Stamp an inbound user message: in-memory for /status + /health, and
     *  the injected hook persists it bridge-wide. Only allowed-chat traffic
     *  reaches this — injected prompts (jobs/http/a2a) are not user messages. */
    protected _noteUserMessage(): void;
    getHealthInfo(): {
        platform: string;
        busy: boolean;
        busySince: string | null;
        queueLen: number;
        lastTurnEndAt: string | null;
        lastUserMessageAt: string | null;
        cancelPending: boolean;
        pollingState?: 'ok' | 'degraded' | 'error';
        lastSuccessfulPollAt?: string | null;
        consecutiveFailures?: number;
        lastError?: string | null;
    };
    protected abstract _handleBuiltinCommand(text: string, channelId: string | number): Promise<boolean>;
    /**
     * Handle bridge commands. Noun-first grammar:
     *   /sessions [new|<n>|<id>|rm <ref>]  — session lifecycle
     *   /settings [<id> [n|value]]         — session settings (absorbs /mode, /model)
     *   /queue [rm <n>|clear]              — pending prompt queue
     *   /time                              — host/settings/UTC clocks
     *   /status                            — agent state summary
     * Returns true if the command was handled, false otherwise.
     */
    protected _handleSessionCommand(text: string, channelId: string | number): Promise<boolean>;
    private _handleSessionsCommand;
    private _handleNewSession;
    /** Cached /sessions list stays valid for index lookups for this long. */
    private static readonly SESSION_LIST_TTL_MS;
    private _handleListSessions;
    /** Compact age label for a session's updatedAt ("2h ago", "3d ago", date). */
    private _formatSessionAge;
    /**
     * Resolve a /session argument: a bare number indexes into the cached
     * /sessions listing; anything else is treated as a literal session id
     * (full or unique prefix handled by the agent).
     */
    private _resolveSessionArg;
    private _handleSwitchSession;
    private _handleDeleteSession;
    /**
     * Resolve a queued item's completion callback and clear its queued
     * reaction when it is removed without ever being processed. Idempotent
     * callbacks are safe; throwing callbacks must not break queue cleanup.
     */
    private _discardQueuedItem;
    /** Drop every queued item, resolving their callbacks with `reason`. */
    private _clearQueued;
    private _handleQueueCommand;
    /**
     * /time — the three clocks that matter for scheduling: the bridge
     * host's system zone, the operator's configured timezone, and UTC.
     * The agent has no clock of its own — this is the authoritative
     * reference the operator (and the agent, via job confirmations)
     * can check against.
     */
    private _handleTimeCommand;
    /**
     * Session label for /status: the raw id plus the session title when
     * the agent's session list exposes one. Title lookup is best-effort —
     * unsupported agents and busy agents degrade to the bare id.
     */
    private _sessionStatusLabel;
    private _handleStatusCommand;
    /** Compact duration: 10s, 5m, 3h 42m — for busy/uptime/cancel ages. */
    private _fmtDuration;
    /**
     * Session modes surfaced as a synthetic config option so /settings is the
     * single settings surface — agents that expose `mode` via
     * session/set_mode (not configOptions) still get a numbered picker.
     * Returns null when modes exist but a real `mode` configOption already
     * covers them (the real option wins).
     */
    private _modeAsConfigOption;
    /**
     * Handle the /settings command: generic session config options per ACP
     * `session/set_config_option`. `/settings mode` falls back to session
     * modes (set_mode) when the agent doesn't expose mode as a config
     * option — /model is just /settings model.
     *   /settings                — list all options with current values
     *   /settings <id>           — list the option's selectable values
     *   /settings <id> <value>   — set the option value (number picks from list)
     */
    private _handleConfigCommand;
    /** Cached picker lists per option id — `/settings <id> <n>` resolves against them. */
    private lastConfigList;
    private static readonly CONFIG_LIST_TTL_MS;
    private _cacheConfigList;
    /** `/settings <id>` in footer-ready form, backticked when it has underscores. */
    private _configCmd;
    /**
     * Config menu render. Interactive drill-down (one button per option,
     * labels carry the current value) when the platform supports buttons
     * and the menu fits the ≤ 6 rule; otherwise the text fallback.
     */
    private _renderConfigMenu;
    /**
     * Send a config picker, interactive when the shown rows fit the ≤ 6
     * rule (one button per row, ✓ trailing on the current value, ◀ Back
     * to the menu). Anything larger renders the numbered text list.
     */
    private _sendConfigPicker;
    /** Interactive picker as a [text, keyboard] pair — shared by send and edit paths. */
    private _pickerButtonArgs;
    /**
     * Interactive-layer callback router. `ui:` namespaced actions:
     *   ui:cb           config back to menu
     *   ui:cm:<id>      config drill into option
     *   ui:cs:<id>:<n>  config set by index into the cached list
     *   ui:jb           jobs back to list
     *   ui:jo:<id>      job open detail
     *   ui:jr:<id>      job run now
     *   ui:jt:<id>      job toggle pause/resume
     *   ui:jd:<id>      job delete (first tap — confirm)
     *   ui:jc:<id>      job delete confirm
     * Returns false for anything outside the namespace. Caller (platform
     * bot) handles operator authorization before delegating.
     */
    protected _handleUiCallback(cb: InboundCallback): Promise<boolean>;
    private _configUiCallback;
    private _jobsUiCallback;
    private _renderConfigPicker;
    private _setConfigValue;
    private _configSelectOptions;
    private _configRows;
    /** Display name of the option's current value (`SWE-2.1`, not the raw id). */
    private _configDisplayValue;
    /**
     * Static bridge-command lines shared by the /help output of every
     * platform. Agent-advertised commands are appended separately.
     */
    protected _bridgeCommandHelpLines(): string[];
    /**
     * Shared /stop implementation. Cancellation is a state machine, not a
     * fire-and-forget notification:
     *   1. resolve pending permissions — they block the agent on OUR rpc
     *   2. send session/cancel and tell the user it's requested, not done
     *   3. the turn settling (any stopReason) confirms with "⏹ Stopped."
     *   4. cancelTimeoutMs without a settlement escalates to an agent
     *      restart — the bridge owns the child process and a turn that
     *      ignores cancellation would otherwise hang the queue forever.
     */
    protected _handleStopCommand(channelId: string | number): Promise<boolean>;
    private _armCancelEscalation;
    /**
     * The agent ignored session/cancel — restart the process. Killing the
     * process group closes stdout, the SDK rejects the pending prompt and
     * the turn unwinds through the error path, which the cancel state then
     * reports as the requested stop rather than a failure.
     */
    protected _escalateCancel(channelId: string | number): Promise<void>;
    /**
     * Cancel any pending permission request: resolves the agent's
     * session/request_permission RPC as cancelled. Without this, a turn
     * waiting on a button nobody clicks never ends — and since the agent
     * is blocked on OUR response, session/cancel alone can't unblock it.
     * Returns true when there was a pending request.
     */
    protected _cancelPendingPermission(): boolean;
    /**
     * Arm the permission auto-cancel timer for the pending request. On
     * expiry the request resolves as cancelled — unblocking the agent even
     * when nobody is watching the chat — and the chat is notified. The
     * identity check keeps stale timers from cancelling newer requests.
     */
    protected _armPermissionTimeout(chatId: string | number): void;
    setMediaHandler(handler: MediaHandler): void;
    setWebhooks(emitter: WebhookEmitter | null): void;
    /** Emit a webhook event with the bot's routing context attached. */
    protected _emit(event: string, data?: Record<string, unknown>, chatId?: string | number, source?: string): void;
    setCommandHandler(fn: ((text: string, chatId: number | string) => Promise<boolean>) | null): void;
    hasActivePrompt(): boolean;
    protected _sanitize(text: string, maxLen?: number): string;
    enqueuePrompt(text: string, chatId?: number | string, blocks?: ContentBlock[], onComplete?: (response: string, error?: string) => void, source?: PromptSource, onChunk?: (chunk: string) => void): Promise<void>;
    /**
     * Enqueue a user-sent message. If the bot is busy, reacts to the user's
     * message with a queued indicator (👀 on Telegram, ⏳ on Discord) to signal
     * it's queued; the reaction is cleared when the item starts processing.
     */
    protected _enqueueUserMessage(channelId: string | number, messageId: string | number, text: string, blocks?: ContentBlock[], sender?: SenderInfo): void;
    /**
     * Agent slash commands (`/compact`, `/rename <title>`) are advertised via
     * `available_commands_update` and invoked by sending `/name args` as the
     * prompt text — the agent parses it itself. Any decoration (identity
     * prefix, reply context) breaks that parse, so advertised commands are
     * forwarded verbatim.
     */
    private _agentCommand;
    protected _processQueue(): Promise<void>;
    private _runTurn;
    /**
     * Typing indicator loop. Telegram's sendChatAction expires after ~5s and
     * Discord's sendTyping after ~10s — re-send every 4s while busy.
     */
    protected _startTypingLoop(): void;
    protected _stopTypingLoop(): void;
    /**
     * Typing feedback for the gap between message receipt and queue processing
     * (media download, voice transcription) where the busy-loop is not running
     * yet. Sends immediately, repeats every 4s; the returned disposer stops it —
     * callers must invoke it once the item is enqueued (the main loop takes over)
     * or processing fails.
     */
    protected _startTransientTyping(channelId: string | number): () => void;
    /** Typing action for the currently processing channel. */
    protected _sendTypingIndicator(): void;
    /** Platform-specific typing action for an explicit channel. No-op default. */
    protected _sendTypingTo(_channelId: string | number): void;
    /** Delete a bot message in the current channel. No-op default. */
    protected _deleteMessage(_messageId: string | number): Promise<void>;
    /**
     * Hook for platforms that mirror the agent's command list in their own UI
     * (Telegram's setMyCommands). No-op default.
     */
    protected _onAgentCommands(_commands: AvailableCommand[]): void;
    protected _handleUpdate(update: any, onChunk?: (chunk: string) => void): void;
    /**
     * Rich-block draft composition: the thinking section uses Telegram's
     * native collapsible thinking block, tools and plan collapse into
     * details blocks, and the response body rides the markdown field —
     * parsed by the rich engine, so agent formatting survives streaming.
     * Returns null when there is nothing to show yet (the empty draft is
     * already rendering the native Thinking… placeholder).
     */
    protected _composeRichDraft(): {
        blocks?: unknown[];
        markdown?: string;
    } | null;
    /** Whether the platform carries rich-block drafts. */
    protected _supportsRichDrafts(): boolean;
    /** Send/update the rich draft — platforms without support never get here. */
    protected _sendRichDraftToPlatform(_draftId: number, _rich: {
        blocks?: unknown[];
        markdown?: string;
    }, _opts?: {
        canStop?: boolean;
    }): Promise<void>;
    /**
     * Compose the live turn display: ephemeral process sections (thinking,
     * tools, plan) followed by the response content accumulated so far.
     * Thinking collapses once real content flows — it already served its
     * purpose and would only push the answer down. This text is what the
     * native draft (or fallback stream message) shows; the final persisted
     * message is always `streamBuffer` alone.
     */
    protected _composeDisplay(): string;
    /** Whether the platform carries native streaming drafts (Telegram private). */
    protected _supportsDrafts(): boolean;
    /** Send/update the native draft. Platforms without drafts never get here
     * (gated by _supportsDrafts); implementation throws on failure. */
    protected _sendDraftToPlatform(_draftId: number, _text: string, _opts?: {
        canStop?: boolean;
    }): Promise<void>;
    protected _scheduleStreamFlush(): void;
    protected _flushStream(): Promise<void>;
    /**
     * Finalize the persisted output once the turn ends. Draft turns persist
     * ONLY the clean response — thinking/tools/plan were ephemeral and die
     * with the draft. Classic streamed turns re-edit the mixed preview into
     * the clean final text, so process noise never lingers in chat history.
     */
    protected _finalizeTurnMessage(): Promise<void>;
    /** Heartbeat keeping the native draft alive through long silent tool
     * stretches — Telegram discards drafts ~30s after the last update. */
    private lastDraftFailureLogAt;
    /** Heartbeat failures are expected occasionally (flaky network); log them
     * throttled so a dead draft is diagnosable without spamming the log. */
    protected _logDraftFailure(where: string, err: unknown): void;
    protected _startDraftHeartbeat(): void;
    protected _stopDraftHeartbeat(): void;
    /** Consecutive frames dropped for partial widget markup — resets on any
     * successful frame; past the cap the markup is probably never completing
     * and degrading is kinder than a frozen bubble. */
    private markupDropStreak;
    /** Last time a streaming-draft frame was successfully sent — gates the
     * typing loop so typing never competes with frames for the shared budget. */
    protected lastDraftFrameAt: number;
    private lastTypingRearmAt;
    /** Re-send typing immediately if the last one is stale — used after
     * outbound message activity that clears the indicator. */
    protected _rearmTyping(): void;
    /**
     * The persisted end-of-turn message. Platforms with rich-message support
     * override this to render through the rich engine (headings, tables,
     * proper markdown); the default is the classic streamed-message send.
     */
    protected _sendFinalMessage(text: string): Promise<void>;
    protected _flushOverflow(): Promise<void>;
    protected _formatPermission(params: any): string;
}
//# sourceMappingURL=base-bot.d.ts.map