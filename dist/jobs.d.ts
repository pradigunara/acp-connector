import type { StateStore } from './state.js';
import type { Keyboard } from './transport/types.js';
/**
 * Unified scheduled-work model. One job = a prompt + a trigger:
 *
 *   once   — fires a single time at `at` (ISO), then is deleted
 *   cron   — fires on a 5-field cron `expr`, recurring
 *   manual — never fires on its own; `/jobs run` or the agent triggers it
 *            (this is what "routines" became — agent-authorable skills
 *            the operator fires with a short command)
 *
 * Replaces the old reminders + cron + routines trio. Persisted in
 * state.json via StateStore; timers are in-process.
 */
export type JobManaged = 'operator' | 'agent';
export type JobTrigger = {
    kind: 'once';
    at: string;
} | {
    kind: 'cron';
    expr: string;
} | {
    kind: 'manual';
};
export interface Job {
    id: string;
    /** Optional human name — enables `/jobs run <name>` and agent updates. */
    name?: string;
    prompt: string;
    trigger: JobTrigger;
    enabled: boolean;
    managed: JobManaged;
    chatId?: number | string;
    /**
     * Owning platform ('telegram', 'discord') — captured when the job is
     * created from a chat. Delivery routes only to that platform's bot;
     * jobs without one (legacy, agent-created) fall back to inference.
     */
    platform?: string;
    createdAt: string;
}
/** Max agent-created jobs (bounds restart-surviving resource use). */
export declare const MAX_AGENT_JOBS = 50;
/** Hard cap on total persisted jobs. */
export declare const MAX_JOBS = 200;
/** Once-jobs past `at` by more than this are discarded on load. */
export declare const JOB_ONCE_TTL_MS: number;
/** How often due-but-undeliverable once jobs are retried. */
export declare const RETRY_INTERVAL_MS: number;
type EnqueueFn = (text: string, chatId: number | string, source: 'job' | 'agent-job', platform?: string) => void;
type SendFn = (chatId: number | string, text: string, keyboard?: Keyboard) => Promise<void>;
export interface JobManagerOptions {
    store: StateStore;
    /** Fallback chat for jobs without an explicit chatId (first allowed id). */
    allowedChatIds: Array<number | string>;
    enqueue: EnqueueFn;
    sendMessage: SendFn;
    /** `config.timezone` — required to resolve naive absolute times. */
    timezone?: string;
    /** True when a prompt can be enqueued right now (agent session up). */
    canDeliver?: () => boolean;
    /** Render interactive button UIs (drill-down menus) instead of text lists. */
    buttons?: boolean;
    /** Injectable clock for tests. */
    now?: () => number;
}
/**
 * Convert a human interval ("30m", "2h", "1d", "1w") into a 5-field cron
 * expression. Returns null when the interval cannot be represented
 * (callers should then ask for a raw cron `expr`).
 *
 * Day intervals > 1 are rejected: cron's day-of-month step (`*\/n`) resets
 * at every month boundary, so "every 3d" would fire on Feb 28 then Mar 1
 * — only daily (1d) is safely representable.
 */
export declare function everyToCron(every: string): string | null;
/**
 * Human rendering of simple cron expressions (operator decision in
 * docs/command-ui-spec.md): `daily 03:00`, `weekdays 09:00`, `Sat 09:00`,
 * `every 30m` · anything more complex falls back to the raw expr.
 * Returns null when the expr has no simple human form.
 */
export declare function cronToHuman(expr: string): string | null;
/**
 * Next fire instant of a 5-field cron expr in system local time (node-cron
 * schedules in local time), or null when the expr is unsupported or has no
 * fire within a year. Minute-resolution brute force, cheap per invocation.
 */
export declare function nextCronFire(expr: string, fromMs: number, timezone?: string): number | null;
/**
 * Platform-specific time renderer. Receives the instant and the plain-text
 * fallback (already computed with formatNextFire); returns what goes into
 * the message. Telegram wires rich-markdown tg-time entities (localized in
 * the user's own locale/timezone); other platforms keep the plain fallback.
 */
export type TimeRenderer = (ms: number, fallback: string) => string;
/**
 * Time renderer for platforms whose rich-markdown engine renders tg-time
 * entities (Telegram — verified live 2026-12-13). The user sees the instant
 * localized in their own locale/timezone; the fallback text shows wherever
 * the entity can't render. Other platforms keep plain text — leaking raw
 * `tg://` markdown into e.g. Discord would be worse than static times.
 */
export declare function platformTimeRenderer(platform?: string): TimeRenderer | undefined;
/** Render the next-fire instant compactly: `today 22:41`, `Sat 09:00` or a date. */
export declare function formatNextFire(ms: number, timezone?: string, nowMs?: number): string;
/** Offset (ms) of `tz` east of UTC at the given instant. */
export declare function tzOffsetMs(tz: string, utcMs: number): number;
/** Interpret a Date's system-local wall-clock fields as wall time in `tz`. */
export declare function zoneWallToUtc(wall: Date, tz: string): number;
/** Resolve the system timezone (used when config has no `timezone`). */
export declare function systemTimezone(): string;
/** True when the input is a pure duration ("30m", "in 45 minutes"). */
export declare function isDurationInput(text: string): boolean;
/**
 * True when the input is an absolute wall time with no explicit zone —
 * i.e. it needs `config.timezone` to resolve correctly.
 */
export declare function needsExplicitTimezone(input: string): boolean;
/**
 * Parse a human/ISO datetime into a UTC instant (ms since epoch).
 * 'in' = relative delay or absolute; both resolve naive wall times in
 * `timezone` — never the host's system zone.
 */
export declare function parseWhenTime(input: string, timezone: string | undefined, now: number): number | null;
/**
 * Format a fire instant for chat/API confirmation, rendered in `timezone`
 * with its GMT offset so the operator can spot a wrong-zone schedule.
 */
export declare function formatFiresAt(iso: string, timezone?: string): string;
export declare class JobManager {
    private jobs;
    private cronTasks;
    private timers;
    private retryTimer;
    private lastList;
    private store;
    private allowedChatIds;
    private enqueue;
    private sendMessage;
    private timezone?;
    private canDeliver;
    private now;
    private readonly buttons;
    /** Optional event hook — the bridge wires webhook fan-out here. */
    onEvent: ((event: string, data: Record<string, unknown>) => void) | null;
    constructor({ store, allowedChatIds, enqueue, sendMessage, timezone, canDeliver, now, buttons, }: JobManagerOptions);
    start(): void;
    stop(): void;
    list(): Job[];
    get(ref: string): Job | undefined;
    /**
     * Create a job. `trigger` is already a validated JobTrigger.
     * @throws on validation failure or cap reached.
     */
    create(input: {
        prompt: string;
        trigger: JobTrigger;
        name?: string;
        managed?: JobManaged;
        chatId?: number | string;
        platform?: string;
        enabled?: boolean;
    }): Job;
    /**
     * Update prompt/trigger/name/enabled. Reschedules when the trigger or
     * enabled state changes.
     */
    update(id: string, patch: {
        prompt?: string;
        trigger?: JobTrigger;
        name?: string;
        enabled?: boolean;
    }): Job | null;
    remove(id: string): boolean;
    /** Pause (false) or resume (true). Returns the new enabled state. */
    toggle(id: string): boolean | null;
    /** Deliver the job's prompt immediately, schedule untouched. */
    run(id: string): boolean;
    /**
     * One-line summary for /status: enabled-job counts by trigger kind
     * plus the soonest upcoming one-shot fire. Null when nothing is
     * scheduled.
     */
    summary(): string | null;
    /**
     * Deliver every once-job whose `at` is past, oldest first. Undeliverable
     * entries stay and are retried — a late action beats a lost one.
     */
    flushDue(): void;
    private _deliver;
    private _schedule;
    private _unschedule;
    private _persist;
    private _load;
    /** Resolve a numeric ref against the cached last /jobs listing. */
    private _resolveJobRef;
    handleCommand(text: string, chatId: number | string, platform?: string): Promise<boolean>;
    private _usage;
    /** Human schedule for a trigger: cron-to-human for simple exprs. */
    private _scheduleLabel;
    /**
     * Render the jobs list. Interactive form (buttons, drill-down) when the
     * deployment supports buttons AND the list fits the ≤ 6 rule — anything
     * larger falls back to the numbered text list (spec: the representation
     * depends exclusively on the number of options shown).
     */
    renderList(opts?: {
        timeRender?: TimeRenderer;
    }): {
        text: string;
        keyboard?: Keyboard;
    };
    /**
     * Render the job detail property sheet: one property per line, each led
     * by its icon. Buttons carry the actions in interactive deployments
     * (two-tap delete: confirmDelete swaps in the confirm row); text mode
     * keeps the full 3-action footer instead.
     */
    renderDetail(job: Job, confirmDelete?: boolean, opts?: {
        timeRender?: TimeRenderer;
    }): {
        text: string;
        keyboard?: Keyboard;
    };
    private _cmdList;
    /**
     * Parse `/jobs add [as <name>] <when> <prompt>`.
     * `<when>` is one of: `manual`, `every <dur>`, a 5-field cron expr,
     * or a natural/relative datetime (longest-prefix chrono match).
     */
    private _parseAdd;
    /** True when chrono consumed the whole candidate (no partial matches). */
    private _chronoCovers;
    private _cmdAdd;
    private _cmdDetail;
    private _cmdAction;
}
export {};
//# sourceMappingURL=jobs.d.ts.map