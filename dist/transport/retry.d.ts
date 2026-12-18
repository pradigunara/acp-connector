import { type Result, type TransportError } from './types.js';
export interface RetryOpts {
    /** Total attempts including the first. Default 3. */
    attempts?: number;
    /** Base delay in ms — doubles each retry with jitter. Default 500. */
    baseDelayMs?: number;
    /** Cap on computed delay. Default 15000. */
    maxDelayMs?: number;
    /** Return rate_limited failures immediately instead of waiting out
     * retryAfterMs — correct for streaming-draft frames, where official
     * guidance is to drop frames on 429 (the next frame supersedes anyway)
     * rather than queue them and deepen the flood. */
    dropOnRateLimited?: boolean;
}
/**
 * Run `fn` (which returns a Result) retrying transient failures with
 * exponential backoff + jitter. `rate_limited` waits at least
 * `retryAfterMs`. `api`/`fatal` return immediately — they're permanent.
 */
export declare function withRetry<T>(fn: () => Promise<Result<T>>, opts?: RetryOpts): Promise<Result<T>>;
/** Wrap a throwing call into a Result using `map` for classification. */
export declare function tryC<T>(fn: () => Promise<T>, map: (e: unknown) => TransportError): Promise<Result<T>>;
//# sourceMappingURL=retry.d.ts.map