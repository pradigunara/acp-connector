/**
 * Polling retry policy for the Telegram supervisor.
 *
 * A dead getUpdates pump used to be terminal — the process stayed alive
 * and /health green while the bot was permanently deaf (a 30s restart race
 * once cost 7h of downtime). The pump runner now classifies the failure
 * and restarts with capped exponential backoff + jitter, forever: a 409
 * is almost always a transient race (restart overlap, cold boot, host
 * migration) and the token frees itself within a minute.
 */
export type PollErrorLane = 'conflict' | 'transient' | 'fatal';
/**
 * Lane for a pump-killing error, classified structurally so tests and
 * library errors both work. Unknowns land in the transient lane — most
 * unrecognized failures are network-shaped, and the 2min ceiling plus the
 * 5-minute health escalation bound the cost of a misclassification.
 */
export declare function classifyPollError(err: unknown): PollErrorLane;
/**
 * Delay before restart attempt `attempt` (1-based) in the given lane,
 * with ±20% jitter so a fleet cold-booting together doesn't retry in
 * lockstep. `random` injectable for deterministic tests.
 */
export declare function pollRetryDelayMs(lane: PollErrorLane, attempt: number, random?: () => number): number;
//# sourceMappingURL=poll-retry.d.ts.map