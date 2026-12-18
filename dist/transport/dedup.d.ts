/**
 * Repetition collapse for transport error logging. A hung turn keeps the
 * typing loop firing every 4s; when the network is down each failure used
 * to log a fresh warn — ~900 identical lines/hour burying real errors.
 * Identical errors inside the window are counted, and the next visible
 * line carries the suppressed tally.
 */
export declare class ErrorDedup {
    private readonly windowMs;
    private lastKey;
    private lastLoggedAt;
    private suppressed;
    constructor(windowMs?: number);
    /**
     * Returns the text to log for this error, or null when it repeats the
     * previous one inside the window and should be silently counted.
     */
    track(kind: string, message: string, now?: number): string | null;
}
//# sourceMappingURL=dedup.d.ts.map