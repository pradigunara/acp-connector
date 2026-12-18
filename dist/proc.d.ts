import { type ChildProcess } from 'node:child_process';
/**
 * Process management for the agent subprocess.
 *
 * The agent is spawned `detached` so it becomes the leader of its own
 * process group — anything it forks (tools, browsers, daemons that don't
 * setsid themselves) shares the group and dies with it. `proc.kill()`
 * alone would only reach the shell wrapper (`shell: true`), orphaning
 * the real agent and its whole tree.
 */
/** Grace period between SIGTERM and the SIGKILL escalation. */
export declare const TERMINATE_GRACE_MS = 5000;
/**
 * Editor-host marker variables stripped from the agent environment.
 * They only exist when a parent shell was launched from an editor
 * (Windsurf/VSCode/Devin Desktop) and are always a lie for the agent:
 * the bridge spawned it, no editor did. Leaking them is actively
 * harmful — process supervisors (pm2) freeze the whole environment
 * into their dump file, so a stale `WINDSURF_EXT_HOST_PID` makes
 * editor-aware CLIs watchdog a long-dead PID and exit on startup.
 * `ELECTRON_RUN_AS_NODE` is equally poisonous: it makes any Electron
 * binary behave as plain Node.
 *
 * `AI_AGENT` is deliberately NOT scrubbed: it carries no watchdog PID
 * and agent CLIs legitimately use it to detect they are being driven
 * programmatically — stripping it regressed cancellation and session
 * resume in the real-agent matrix (opencode/dsh).
 */
export declare const EDITOR_HOST_VARS: readonly ['WINDSURF_EXT_HOST_PID', 'VSCODE_PID', 'ELECTRON_RUN_AS_NODE'];
/** Copy of `base` with editor-host markers removed. */
export declare function agentEnv(base?: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
/**
 * Spawn the agent command in its own process group.
 * On posix, `detached: true` makes the child a group leader; group
 * signalling then reaches the shell, the agent and its children.
 * On Windows there are no process groups — `detached` only detaches
 * the console and is known to break piped stdio with `shell: true`,
 * so it is disabled and tree termination uses `taskkill /T` instead.
 */
export declare function spawnAgent(agentCmd: string, cwd: string): ChildProcess;
/**
 * Terminate the agent process tree: SIGTERM the process group, wait up
 * to `graceMs` for the group to empty, then SIGKILL the group. Never
 * throws — a missing or already-dead process is success. Resolves once
 * the process group is empty (or the final SIGKILL wait expires).
 */
export declare function terminateProc(proc: ChildProcess, graceMs?: number): Promise<void>;
//# sourceMappingURL=proc.d.ts.map