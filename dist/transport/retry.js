import { ok } from './types.js';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const retryable = (e) => e.kind === 'network' || e.kind === 'rate_limited';
/**
 * Run `fn` (which returns a Result) retrying transient failures with
 * exponential backoff + jitter. `rate_limited` waits at least
 * `retryAfterMs`. `api`/`fatal` return immediately — they're permanent.
 */
export async function withRetry(fn, opts = {}) {
    const attempts = opts.attempts ?? 3;
    const base = opts.baseDelayMs ?? 500;
    const max = opts.maxDelayMs ?? 15000;
    let last = [{ kind: 'api', message: 'no attempts' }, null];
    for (let i = 0; i < attempts; i++) {
        last = await fn();
        const e = last[0];
        if (!e || !retryable(e) || i === attempts - 1)
            return last;
        if (e.kind === 'rate_limited' && opts.dropOnRateLimited)
            return last;
        const backoff = Math.min(e.retryAfterMs ?? base * 2 ** i, max);
        await sleep(backoff * (0.5 + Math.random() * 0.5));
    }
    return last;
}
/** Wrap a throwing call into a Result using `map` for classification. */
export async function tryC(fn, map) {
    try {
        return ok(await fn());
    }
    catch (e) {
        return [map(e), null];
    }
}
//# sourceMappingURL=retry.js.map