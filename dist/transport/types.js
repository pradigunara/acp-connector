/**
 * PlatformTransport — the contract every chat connector implements
 * (Telegram, Discord, loopback, and future ones like Slack).
 *
 * Error model: expected failures (network, rate limits, platform rejections)
 * come back as `Result<T>` — the caller decides retry/propagate/drop.
 * Programmer errors (bugs, broken invariants) still throw.
 */
export const ok = (data) => [null, data];
export const err = (error) => [error, null];
//# sourceMappingURL=types.js.map