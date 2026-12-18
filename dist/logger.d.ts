/**
 * Minimal level-filtered logger. Zero dependencies.
 * Levels: error(0) < warn(1) < info(2) < debug(3).
 * `error` always prints; everything else is filtered by the configured level.
 */
export type LogLevel = 'error' | 'warn' | 'info' | 'debug';
export declare function setLogLevel(level: LogLevel | undefined): void;
/**
 * Human-readable error string that includes the underlying `cause`
 * (e.g. undici's `fetch failed` hides the real reason there).
 */
export declare function errorMessage(err: unknown): string;
export type LogContext = Record<string, string | number | undefined>;
export interface Logger {
    error: (...args: unknown[]) => void;
    warn: (...args: unknown[]) => void;
    info: (...args: unknown[]) => void;
    debug: (...args: unknown[]) => void;
    child: (ctx: LogContext) => Logger;
}
export declare const log: Logger;
//# sourceMappingURL=logger.d.ts.map