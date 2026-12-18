/**
 * Agent detection table for the assistant-setup wizard.
 *
 * Each entry describes a known agent CLI: how to find it in PATH, how to
 * launch it non-interactively with an initial prompt, and which files hint
 * at an existing login/session so the wizard can flag "looks logged in".
 */
export interface AgentSpec {
    /** CLI binary name looked up in PATH. */
    bin: string;
    /** Human-readable name. */
    name: string;
    /** Install page shown when no agent is found at all. */
    installUrl: string;
    /**
     * Build the argv to run the agent non-interactively with `prompt`.
     * Return null when the agent has no known non-interactive mode — the
     * wizard then launches it interactively and prints the prompt for the
     * user to paste.
     */
    nonInteractiveArgs: (prompt: string) => string[] | null;
    /** Paths (relative to home) whose presence suggests a logged-in session. */
    loginHints: string[];
    /** acp-connector `agentCmd` value to write into generated config. */
    agentCmd: string;
}
export declare const KNOWN_AGENTS: AgentSpec[];
export interface DetectedAgent {
    spec: AgentSpec;
    /** Absolute path resolved from PATH lookup. */
    path: string;
    /** Best-effort: a login/session file exists under home. */
    looksLoggedIn: boolean;
}
export type WhichFn = (bin: string) => string | null;
export type ExistsFn = (path: string) => boolean;
/**
 * Default PATH lookup: `which` on POSIX, `where` on Windows.
 * Returns the first resolved path or null. Injectable for tests.
 */
export declare function defaultWhich(platform?: NodeJS.Platform): WhichFn;
/**
 * Parse `which`/`where` stdout into the first resolved path.
 * `where` may print several matches; empty output → null.
 */
export declare function parseWhichOutput(output: string): string | null;
/**
 * Scan PATH for every known agent. `exists` checks login-hint paths and is
 * injectable for tests.
 */
export declare function detectAgents(which: WhichFn, exists?: ExistsFn, home?: string): DetectedAgent[];
//# sourceMappingURL=agents.d.ts.map