/**
 * Native autostart installers for the assistant-setup wizard.
 *
 * The unit/plist/command builders are pure string functions so they can be
 * unit-tested without touching the system. `installDaemon` is the only part
 * that writes files or shells out — it runs ONLY on explicit user opt-in.
 */
export interface DaemonOptions {
    /** Working directory of the installed assistant (the template clone). */
    targetDir: string;
    /** Command the daemon should run (e.g. "devin acp" via acp-connector). */
    command: string;
}
/** systemd --user unit (Linux). */
export declare function buildSystemdUnit(opts: DaemonOptions): string;
/** launchd plist (macOS). Installed under ~/Library/LaunchAgents. */
export declare function buildLaunchdPlist(opts: DaemonOptions): string;
/**
 * Task Scheduler command line (Windows). Returned as a single string so the
 * caller can print it verbatim if schtasks fails.
 */
export declare function buildSchtasksCommand(opts: DaemonOptions): string;
export type ExecFn = (cmd: string) => void;
/**
 * Install autostart via the OS-native mechanism. Injectable `exec`/`write`
 * keep tests off the system. Throws on unsupported platforms or failures;
 * the wizard catches and prints manual instructions.
 */
export declare function installDaemon(platform: NodeJS.Platform, opts: DaemonOptions, exec?: ExecFn, home?: string): {
    mechanism: string;
    detail: string;
};
//# sourceMappingURL=daemon.d.ts.map